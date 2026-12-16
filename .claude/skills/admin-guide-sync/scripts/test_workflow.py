#!/usr/bin/env python3
"""Offline tests for the Admin-local workflow; no network or Git writes."""

import contextlib
import importlib.util
import io
import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

# Isolated Python deliberately omits the script directory from sys.path.
sys.path.insert(0, str(Path(__file__).resolve().parent))
import assemble_pr
import changelog
import detect
import gather
import resolve_version


class ReleaseDiscoveryTests(unittest.TestCase):
    def test_actual_150_discovers_all_main_components(self):
        versions = resolve_version.discover_versions(resolve_version.REPO_ROOT / "docs/releases", "1.50")
        self.assertEqual(versions["ai-dial-analytics"], "0.23.0")
        self.assertEqual(versions["ai-dial-analytics-enrichment-runner"], "0.23.0")
        self.assertEqual(versions["ai-dial-model-provider"], "0.1.0")
        self.assertEqual(versions["ai-dial-core"], "0.50.1")
        self.assertNotIn("dial-admin", versions)  # Helm chart is not a main component.

    def test_unknown_component_is_preserved(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            release_dir = root / "1.51"
            release_dir.mkdir()
            (release_dir / "upgrade-to-1.51.md").write_text(
                "## Versions\n\n1. Helm chart versions:\n   - dial: `8.0`\n"
                "2. Main components versions:\n   - ai-dial-core: `0.51.0`\n"
                "   - ai-dial-new-service: `0.1.0`\n\n## Before upgrade\n", encoding="utf-8")
            versions = resolve_version.discover_versions(root, "1.51")
            self.assertEqual(versions["ai-dial-new-service"], "0.1.0")
            tracked, missing = resolve_version.resolve_versions(root, "1.51", ["ai-dial-core", "missing"])
            self.assertEqual(tracked, {"ai-dial-core": "0.51.0"})
            self.assertEqual(missing, ["missing"])

    def test_malformed_component_row_fails_instead_of_skipping(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            release_dir = root / "1.51"
            release_dir.mkdir()
            (release_dir / "upgrade-to-1.51.md").write_text(
                "## Versions\n2. Main components versions:\n - broken entry\n", encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "Unrecognized component"):
                resolve_version.discover_versions(root, "1.51")

    def test_semver_orders_prereleases_before_final(self):
        self.assertLess(resolve_version.version_tuple("0.23.0-rc.1"),
                        resolve_version.version_tuple("0.23.0"))
        self.assertIsNone(resolve_version.version_tuple("not-a-version"))

    @unittest.skipUnless(shutil.which("ruby"), "Ruby not installed")
    def test_real_manifest_inventory_and_mappings_via_ruby(self):
        ruby = ('require "json"; STDOUT.set_encoding("UTF-8"); '
                'print JSON.generate(Psych.safe_load(File.read(ARGV[0], encoding: "UTF-8"), [], [], false))')
        process = subprocess.run(["ruby", "--disable-gems", "-rpsych", "-e", ruby,
                                  str(resolve_version.MANIFEST)], capture_output=True,
                                 text=True, encoding="utf-8", check=False, timeout=30)
        self.assertEqual(process.returncode, 0, process.stderr)
        manifest = json.loads(process.stdout)
        pages = manifest["pages"]
        self.assertEqual(len(pages), 39)
        self.assertTrue(all(page.get("mapping_status") == "unverified" for page in pages))
        self.assertTrue(all(page.get("sources") for page in pages))
        inventory = detect.check_inventory(pages, resolve_version.REPO_ROOT / manifest["guide_root"])
        self.assertEqual(inventory["unindexed"], [])
        self.assertEqual(inventory["missing"], [])
        self.assertEqual(inventory["duplicates"], [])
        repos = {repo["key"]: repo for repo in manifest["repos"]}
        self.assertEqual(len(repos), len(manifest["repos"]))
        self.assertFalse({key for page in pages for key in page["sources"]} - set(repos))
        detect.validate_sources(manifest["repos"], pages)
        by_path = {page["file"]: page for page in pages}
        samples = [
            ("1.ai-gateway/1.models.md", "ai-dial-admin-frontend",
             "apps/ai-dial-admin/src/components/Assets/Platform/Models/Properties.tsx"),
            ("2.artifacts/1.skills.md", "ai-dial-core",
             "storage/src/main/java/com/epam/aidial/core/storage/service/ResourceService.java"),
            ("4.evaluation/1.test-suites.md", "ai-dial-admin-evaluation-framework-backend",
             "evaluation-runner-core/src/main/java/com/epam/aidial/evaluation/runner/dto/RunConfigDto.java"),
            ("4.evaluation/1.test-suites.md", "ai-dial-admin-evaluation-metrics",
             "aidial_admin_evaluation_metrics/metrics/simple/exact_match.py"),
            ("5.analytics/5.pipelines.md", "ai-dial-analytics",
             "src/main/java/com/epam/aidial/analytics/web/controller/pipeline/PipelineController.java"),
            ("1.ai-gateway/5.translators.md", "ai-dial-model-provider",
             "aidial_model_provider/bedrock/app.py"),
        ]
        for page_path, key, source_path in samples:
            with self.subTest(page=page_path, repo=key):
                self.assertTrue(detect.match_page(by_path[page_path], key, source_path, repos[key].get("signals", {})))
        # Exercise real-manifest CLI data without pretending Ruby validates PyYAML integration.
        output = io.StringIO()
        with mock.patch.object(resolve_version, "load_manifest", return_value=manifest), contextlib.redirect_stdout(output):
            self.assertEqual(resolve_version.main(["--release", "1.50", "--json"]), 0)
        self.assertIn("ai-dial-chat", json.loads(output.getvalue())["untracked_components"])
        output = io.StringIO()
        with mock.patch.object(detect, "load_manifest", return_value=manifest), \
                mock.patch.object(detect, "git", side_effect=AssertionError("Unverified baselines must not run Git")), \
                contextlib.redirect_stdout(output):
            self.assertEqual(detect.main(["--release", "1.50", "--json"]), 1)
        scan = json.loads(output.getvalue())
        self.assertEqual(len(scan["unverified_pages"]), 39)
        self.assertFalse(scan["complete"])
        output = io.StringIO()
        with mock.patch("sys.stdin", io.StringIO(json.dumps(scan))), contextlib.redirect_stdout(output):
            self.assertEqual(gather.main(["--scan", "-"]), 1)
        self.assertFalse(json.loads(output.getvalue())["complete"])

    @unittest.skipUnless(shutil.which("ruby"), "Ruby not installed")
    def test_real_loader_uses_ruby_when_pyyaml_is_missing(self):
        with mock.patch.dict(sys.modules, {"yaml": None}):
            manifest = resolve_version.load_manifest(resolve_version.MANIFEST)
        self.assertEqual(len(manifest["pages"]), 39)
        self.assertEqual(manifest["guide_root"], "docs_v2/6.administering-dial-new")
        self.assertEqual(len(manifest["repos"]), 9)

    def test_loader_reports_when_both_parsers_are_missing(self):
        with mock.patch.dict(sys.modules, {"yaml": None}), \
                mock.patch.object(resolve_version.shutil, "which", return_value=None):
            with self.assertRaisesRegex(RuntimeError, "neither PyYAML nor Ruby"):
                resolve_version.load_manifest(resolve_version.MANIFEST)

    @unittest.skipUnless(shutil.which("ruby"), "Ruby not installed")
    def test_ruby_rejects_invalid_yaml(self):
        with mock.patch.dict(sys.modules, {"yaml": None}):
            with self.assertRaisesRegex(ValueError, "Cannot parse manifest with Ruby Psych"):
                resolve_version.parse_manifest_with_ruby("repos: [")

    @unittest.skipUnless(shutil.which("ruby"), "Ruby not installed")
    def test_real_cli_pipeline_with_ruby_fallback(self):
        output = io.StringIO()
        with mock.patch.dict(sys.modules, {"yaml": None}), contextlib.redirect_stdout(output):
            self.assertEqual(resolve_version.main(["--release", "1.50", "--json"]), 0)
        self.assertIn("ai-dial-chat", json.loads(output.getvalue())["untracked_components"])
        output = io.StringIO()
        with mock.patch.dict(sys.modules, {"yaml": None}), \
                mock.patch.object(detect, "git", side_effect=AssertionError("Unverified baselines must not run Git")), \
                contextlib.redirect_stdout(output):
            self.assertEqual(detect.main(["--release", "1.50", "--json"]), 1)
        scan = json.loads(output.getvalue())
        self.assertEqual(len(scan["unverified_pages"]), 39)
        self.assertFalse(scan["complete"])
        output = io.StringIO()
        with mock.patch("sys.stdin", io.StringIO(json.dumps(scan))), contextlib.redirect_stdout(output):
            self.assertEqual(gather.main(["--scan", "-"]), 1)
        self.assertFalse(json.loads(output.getvalue())["complete"])

    @unittest.skipUnless(importlib.util.find_spec("yaml"), "PyYAML not installed")
    def test_real_manifest_can_be_parsed(self):
        manifest = resolve_version.load_manifest(resolve_version.MANIFEST)
        self.assertEqual(len(manifest["pages"]), 39)
        self.assertTrue(all(page.get("mapping_status") == "unverified" for page in manifest["pages"]))
        self.assertIn("ai-dial-model-provider", {repo["key"] for repo in manifest["repos"]})


class MappingTests(unittest.TestCase):
    def test_git_wrapper_rejects_network_and_disables_lazy_fetch(self):
        with mock.patch.object(detect.subprocess, "run") as run:
            status, _, _ = detect.git(Path("unused"), "fetch", "origin")
            self.assertEqual(status, 2)
            run.assert_not_called()
            run.return_value = subprocess.CompletedProcess([], 0, "ok", "")
            status, _, _ = detect.git(Path("unused"), "rev-parse", "HEAD")
            self.assertEqual(status, 0)
            self.assertIn("--no-lazy-fetch", run.call_args.args[0])
            self.assertEqual(run.call_args.kwargs["stdin"], subprocess.DEVNULL)

    def test_local_git_release_diff_when_available(self):
        repo = resolve_version.REPO_ROOT.parent / "ai-dial-core"
        if not shutil.which("git") or not (repo / ".git").exists():
            self.skipTest("Local DIAL Core repository unavailable")
        refs = []
        for tag in ("0.49.4", "0.50.1"):
            status, out, _ = detect.git(repo, "rev-parse", "--verify", "--quiet", f"refs/tags/{tag}^{{commit}}")
            if status:
                self.skipTest(f"Local release tag {tag} unavailable")
            refs.append(out.strip())
        status, _, err = detect.git(repo, "diff", "--name-only", "--no-renames", "--no-ext-diff",
                                     "--no-textconv", "-z", *refs, "--",
                                     "server/src/main/java/com/epam/aidial/core/server/controller/UserOrgUnitsController.java")
        self.assertEqual(status, 0, err)

    def test_repository_files_and_multiple_roots(self):
        page = {"sources": {"core": {"repo_paths": ["server/src/Controller.java", "config/src"]}}}
        self.assertTrue(detect.match_page(page, "core", "server/src/Controller.java", {}))
        self.assertTrue(detect.match_page(page, "core", "config/src/model/Model.java", {}))
        self.assertFalse(detect.match_page(page, "core", "config/src-other/Model.java", {}))

    def test_code_glob_specs_labels_and_case(self):
        page = {"sources": {"front": {"code": ["app/*/models/*"], "specs": ["model-*"], "labels": True}}}
        signals = {"code": "src", "specs": "openspec/specs", "labels": "src/locales/en.ts"}
        self.assertTrue(detect.match_page(page, "front", "src/app/[lang]/models/page.tsx", signals))
        self.assertTrue(detect.match_page(page, "front", "openspec/specs/model-config/spec.md", signals))
        self.assertTrue(detect.match_page(page, "front", "src/locales/en.ts", signals))
        self.assertFalse(detect.match_page(page, "front", "src/app/[lang]/Models/page.tsx", signals))

    def test_inventory_finds_new_missing_and_duplicate_pages(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            (root / "0.index.md").write_text("index", encoding="utf-8")
            (root / "1.new.mdx").write_text("new", encoding="utf-8")
            (root / "img").mkdir()
            (root / "img/ignored.md").write_text("asset", encoding="utf-8")
            pages = [{"file": "0.index.md"}, {"file": "0.index.md"}, {"file": "gone.md"}]
            inventory = detect.check_inventory(pages, root)
            self.assertEqual(inventory["unindexed"], ["1.new.mdx"])
            self.assertEqual(inventory["missing"], ["gone.md"])
            self.assertEqual(inventory["duplicates"], ["0.index.md"])
            self.assertFalse(inventory["sidebar_checked"])

    def test_orphaned_or_malformed_sources_are_rejected(self):
        repos = [{"key": "core", "signals": {"code": "server"}}]
        with self.assertRaisesRegex(ValueError, "Unregistered source"):
            detect.validate_sources(repos, [{"file": "x.md", "sources": {"missing": {}}}])
        with self.assertRaisesRegex(ValueError, "Invalid code list"):
            detect.validate_sources(repos, [{"file": "x.md", "sources": {"core": {"code": "not-a-list"}}}])
        with self.assertRaisesRegex(ValueError, "Invalid repo_paths path"):
            detect.validate_sources(repos, [{"file": "x.md", "sources": {"core": {"repo_paths": ["../outside"]}}}])

    def test_invalid_override_is_rejected(self):
        with self.assertRaises(ValueError):
            detect.parse_baselines(["core=../../bad"], {"core"})
        with self.assertRaises(ValueError):
            detect.parse_baselines(["core=0.1.0", "core=0.2.0"], {"core"})


class ScanTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.guide = self.root / "guide"
        self.guide.mkdir()
        (self.guide / "0.index.md").write_text("page", encoding="utf-8")
        self.releases = self.root / "releases"
        release = self.releases / "1.50"
        release.mkdir(parents=True)
        (release / "upgrade-to-1.50.md").write_text(
            "## Versions\n2. Main components versions:\n"
            " - core: `0.50.1`\n - new-service: `0.1.0`\n", encoding="utf-8")
        self.repo_root = self.root / "repos"
        (self.repo_root / "core" / ".git").mkdir(parents=True)
        self.manifest = {
            "repos": [{"key": "core", "baseline": "0.49.0", "baseline_status": "verified",
                       "signals": {"code": "server"}}],
            "pages": [{"file": "0.index.md", "mapping_status": "unverified",
                       "sources": {"core": {"code": ["src/*"], "repo_paths": ["config/src"]}}}],
        }

    def tearDown(self):
        self.temp.cleanup()

    def scan(self, overrides=None):
        return detect.scan(self.manifest, "1.50", self.repo_root, overrides,
                           releases_dir=self.releases, guide_root=self.guide)

    @staticmethod
    def fake_git(repo, *args):
        if args[0] == "rev-parse":
            return (0, ("a" * 40 if "0.49.0" in args[-1] else "b" * 40) + "\n", "")
        if args[0] == "merge-base":
            return (0, "", "")
        if args[0] == "diff":
            if "--no-ext-diff" not in args or "--no-textconv" not in args or "-z" not in args:
                raise AssertionError("Diff must disable external drivers and preserve paths")
            return (0, "server/src/View.java\0config/src/Model.java\0README.md\0", "")
        raise AssertionError(f"Unexpected Git operation: {args}")

    def test_matched_and_unmatched_paths_and_untracked_component(self):
        with mock.patch.object(detect, "git", side_effect=self.fake_git):
            result = self.scan()
        changes = result["worklist"]["0.index.md"]["core"]
        self.assertEqual([entry["path"] for entry in changes], ["server/src/View.java", "config/src/Model.java"])
        self.assertEqual(result["unmatched"], [{"repo": "core", "path": "README.md"}])
        self.assertIn("new-service", result["untracked_components"])
        self.assertFalse(result["complete"])

    def test_automated_scan_success_is_not_guide_review_completion(self):
        self.manifest["pages"][0]["mapping_status"] = "verified"
        def matched_only(repo, *args):
            if args[0] == "diff":
                return 0, "server/src/View.java\0", ""
            return self.fake_git(repo, *args)
        with mock.patch.object(detect, "git", side_effect=matched_only), \
                mock.patch.object(detect, "discover_versions", return_value={"core": "0.50.1"}):
            result = self.scan()
        self.assertTrue(result["automated_scan_complete"])
        self.assertFalse(result["complete"])
        self.assertFalse(result["inventory"]["sidebar_checked"])

    def test_unknown_baseline_does_not_mean_new_and_runs_no_git(self):
        self.manifest["repos"][0]["baseline"] = None
        self.manifest["repos"][0]["baseline_status"] = "unknown"
        with mock.patch.object(detect, "git", side_effect=AssertionError("Unexpected Git call")):
            result = self.scan()
        self.assertEqual(result["repos"]["core"]["status"], "unresolved")
        self.assertIn("does not prove", result["repos"]["core"]["reason"])
        self.assertFalse(result["complete"])

    def test_unverified_baseline_is_not_used_implicitly(self):
        self.manifest["repos"][0]["baseline_status"] = "unverified"
        with mock.patch.object(detect, "git", side_effect=AssertionError("Unexpected Git call")):
            result = self.scan()
        self.assertIn("not been verified", result["repos"]["core"]["reason"])

    def test_explicit_baseline_is_not_claimed_as_verified(self):
        self.manifest["repos"][0]["baseline_status"] = "unverified"
        with mock.patch.object(detect, "git", side_effect=self.fake_git):
            result = self.scan({"core": "0.49.0"})
        self.assertIn("caller-supplied", result["repos"]["core"]["baseline_source"])
        self.assertFalse(result["complete"])

    def test_future_baseline_is_rejected_before_git(self):
        self.manifest["repos"][0]["baseline"] = "0.51.0"
        with mock.patch.object(detect, "git", side_effect=AssertionError("Unexpected Git call")):
            result = self.scan()
        self.assertIn("newer than the target", result["repos"]["core"]["reason"])
        self.assertFalse(result["complete"])

    def test_unproven_ancestry_is_reported_with_diff(self):
        def uncertain(repo, *args):
            if args[0] == "merge-base":
                return 1, "", ""
            return self.fake_git(repo, *args)
        with mock.patch.object(detect, "git", side_effect=uncertain):
            result = self.scan()
        self.assertEqual(result["repos"]["core"]["lineage"], "unverified")
        self.assertIn("cannot be established", result["repos"]["core"]["lineage_reason"])
        self.assertEqual(result["repos"]["core"]["status"], "diffed")
        self.assertFalse(result["complete"])

    def test_diff_error_is_reported_not_success(self):
        def failed(repo, *args):
            if args[0] == "diff":
                return 1, "", "bad diff"
            return self.fake_git(repo, *args)
        with mock.patch.object(detect, "git", side_effect=failed):
            result = self.scan()
        self.assertEqual(result["repos"]["core"]["status"], "unresolved")
        self.assertIn("bad diff", result["repos"]["core"]["reason"])
        self.assertFalse(result["complete"])


class EvidenceTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        (self.root / "core" / ".git").mkdir(parents=True)
        self.scan = {"release": "1.50", "repo_root": str(self.root), "complete": False,
                     "inventory": {}, "unverified_pages": ["0.index.md"],
                     "untracked_components": {"new-service": "0.1.0"},
                     "unmatched": [{"repo": "core", "path": "README.md"}],
                     "limitations": ["manual review"],
                     "repos": {"core": {"baseline_commit": "a" * 40, "target_commit": "b" * 40}},
                     "worklist": {"0.index.md": {"core": [
                         {"path": f"src/file{i}.java", "reasons": ["code:src/*"]} for i in range(30)]}}}

    def tearDown(self):
        self.temp.cleanup()

    def test_all_changed_paths_preserved_without_git(self):
        with mock.patch.object(gather, "git", side_effect=AssertionError("Unexpected Git call")):
            evidence = gather.gather(self.scan)
        self.assertEqual(len(evidence["pages"]["0.index.md"]["core"]), 30)
        self.assertEqual(evidence["unmatched"][0]["path"], "README.md")
        self.assertFalse(evidence["complete"])

    def test_collection_success_is_not_guide_review_completion(self):
        self.scan["automated_scan_complete"] = True
        evidence = gather.gather(self.scan)
        self.assertTrue(evidence["collection_complete"])
        self.assertFalse(evidence["complete"])

    def test_full_diff_is_not_truncated(self):
        full_diff = "\n".join(f"line {i}" for i in range(2000))
        def fake_git(repo, *args):
            self.assertIn("--no-ext-diff", args)
            self.assertIn("--no-textconv", args)
            return 0, full_diff, ""
        self.scan["worklist"]["0.index.md"]["core"] = self.scan["worklist"]["0.index.md"]["core"][:1]
        with mock.patch.object(gather, "git", side_effect=fake_git):
            evidence = gather.gather(self.scan, include_diffs=True)
        self.assertEqual(evidence["pages"]["0.index.md"]["core"][0]["diff"], full_diff)

    def test_failed_diff_is_reported(self):
        self.scan["worklist"]["0.index.md"]["core"] = self.scan["worklist"]["0.index.md"]["core"][:1]
        with mock.patch.object(gather, "git", return_value=(1, "", "failed")):
            evidence = gather.gather(self.scan, include_diffs=True)
        self.assertEqual(evidence["diff_errors"][0]["error"], "failed")
        self.assertFalse(evidence["complete"])

    def test_output_file_never_overwrites(self):
        output = self.root / "existing.json"
        output.write_text("keep", encoding="utf-8")
        with mock.patch("sys.stdin", io.StringIO(json.dumps(self.scan))), contextlib.redirect_stderr(io.StringIO()):
            status = gather.main(["--scan", "-", "--out", str(output)])
        self.assertEqual(status, 2)
        self.assertEqual(output.read_text(encoding="utf-8"), "keep")

    def test_rejects_parent_traversal(self):
        self.scan["worklist"]["0.index.md"]["core"][0]["path"] = "../outside"
        with self.assertRaises(ValueError):
            gather.gather(self.scan)
        self.assertFalse(gather.valid_changed_path("C:/outside"))


class ChangelogTests(unittest.TestCase):
    def test_local_annotated_tag_when_available(self):
        repo = resolve_version.REPO_ROOT.parent / "ai-dial-analytics"
        if not shutil.which("git") or not (repo / ".git").exists():
            self.skipTest("Local Analytics repository unavailable")
        status, _, _ = detect.git(repo, "cat-file", "-t", "refs/tags/0.23.0")
        if status:
            self.skipTest("Local Analytics release tag unavailable")
        result = changelog.annotation(repo, "0.23.0")
        self.assertIn(result["status"], ("available", "empty"), result)

    def test_lightweight_tag_is_not_treated_as_annotation(self):
        with mock.patch.object(changelog, "git", return_value=(0, "commit\n", "")) as command:
            result = changelog.annotation(Path("unused"), "0.1.0")
        self.assertEqual(result["status"], "not_annotated")
        self.assertEqual(command.call_count, 1)

    def test_unknown_baseline_and_missing_patch_context_are_explicit(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            repo_root = root / "repos"
            (repo_root / "core" / ".git").mkdir(parents=True)
            release_dir = root / "releases/1.50"
            release_dir.mkdir(parents=True)
            (release_dir / "upgrade-to-1.50.md").write_text(
                "## Versions\n2. Main components versions:\n - core: `0.50.1`\n", encoding="utf-8")
            manifest = {"repos": [{"key": "core", "baseline": None, "baseline_status": "unknown"}]}
            def fake_git(repo, *args):
                if args == ("tag", "--list"):
                    return 0, "0.50.1\n", ""
                if args[0] == "cat-file":
                    return 0, "tag\n", ""
                if args[0] == "tag":
                    return 0, "release notes\n", ""
                raise AssertionError(f"Unexpected Git operation: {args}")
            with mock.patch.object(changelog, "git", side_effect=fake_git):
                result = changelog.read_changelogs(manifest, "1.50", repo_root, releases_dir=root / "releases")
            entry = result["repositories"]["core"]
            self.assertIn("unknown or unverified", entry["reason"])
            self.assertIn("0.50.0", entry["patch_context"])
            self.assertFalse(result["complete"])


class ReportTests(unittest.TestCase):
    def test_full_paths_and_admin_title_are_preserved(self):
        report = assemble_pr.assemble({"pages": [
            {"file": "1.ai-gateway/0.index.md", "done": ["reviewed"]},
            {"file": "5.analytics/0.index.md", "done": ["reviewed"]},
        ]})
        self.assertIn("DIAL Admin guide update", report)
        self.assertIn("1.ai-gateway/0.index.md", report)
        self.assertIn("5.analytics/0.index.md", report)
        self.assertNotIn("Synced to chat", report)
        self.assertIn("completeness is unverified", report)

    def test_empty_records_do_not_claim_review_completed(self):
        self.assertIn("completeness is unverified", assemble_pr.assemble({"pages": []}))

    def test_report_output_never_overwrites(self):
        with tempfile.TemporaryDirectory() as temp:
            output = Path(temp) / "existing.md"
            output.write_text("keep", encoding="utf-8")
            with mock.patch("sys.stdin", io.StringIO('{"pages": []}')), contextlib.redirect_stderr(io.StringIO()):
                status = assemble_pr.main(["-", "--out", str(output)])
            self.assertEqual(status, 2)
            self.assertEqual(output.read_text(encoding="utf-8"), "keep")


if __name__ == "__main__":
    unittest.main(verbosity=2)
