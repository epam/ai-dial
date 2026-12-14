# Instructions

## Table of contents

- [Versions](#versions)
- [Before upgrade](#before-upgrade)
  - [General notes](#general-notes)
  - [Release-specific notes](#release-specific-notes)
    - [ai-dial-admin-deployment-manager-backend](#ai-dial-admin-deployment-manager-backend-0240)
    - [ai-dial-admin-evaluation-framework-backend](#ai-dial-admin-evaluation-framework-backend-070)
    - [ai-dial-admin-frontend](#ai-dial-admin-frontend-0240)
    - [ai-dial-analytics](#ai-dial-analytics-0240)
    - [ai-dial-analytics-enrichment-runner](#ai-dial-analytics-enrichment-runner-0240)
    - [ai-dial-analytics-mcp](#ai-dial-analytics-mcp-0240)
    - [ai-dial-chat](#ai-dial-chat-140)
    - [ai-dial-quickapps-backend](#ai-dial-quickapps-backend-0151)
    - [ai-dial-quickapps-frontend](#ai-dial-quickapps-frontend-050)
    - [ai-dial-admin-backend](#ai-dial-admin-backend-0240)
    - [ai-dial-chat-themes](#ai-dial-chat-themes-0230)
    - [ai-dial-core](#ai-dial-core-0510-rc7)
    - [ai-dial-adapter-openai](#ai-dial-adapter-openai-0470)
    - [ai-dial-adapter-vertexai](#ai-dial-adapter-vertexai-0430)
    - [ai-dial-openapi-to-mcp](#ai-dial-openapi-to-mcp-030)
    - [ai-dial-scheduler](#ai-dial-scheduler-040-rc0)
    - [ai-dial-model-provider](#ai-dial-model-provider-020-rc0)

## Versions

1. Helm chart versions:
   - dial: `8.3.0`
   - dial-core: `6.0.2`
   - dial-extension: `3.2.1`
   - dial-admin: `0.22.0`
   - dial-quickapp `0.2.0`
2. Main components versions:
   - ai-dial-adapter-bedrock: `0.47.0`
   - ai-dial-adapter-openai: `0.47.0`
   - ai-dial-adapter-vertexai: `0.43.0`
   - ai-dial-adapter-dial: `0.22.0`
   - ai-dial-chat-themes: `0.23.0`
   - ai-dial-chat: `1.4.0`
   - ai-dial-core: `0.51.0`
   - ai-dial-analytics-realtime: `0.31.0`
   - ai-dial-analytics: `0.24.1`
   - ai-dial-analytics-enrichment-runner: `0.24.1`
   - ai-dial-analytics-mcp: `0.24.2`
   - ai-dial-model-provider: `0.2.0`
   - ai-dial-rag: `0.44.0`
   - ai-dial-log-parser: `0.3.0`
   - ai-dial-code-interpreter: `0.2.0`
   - ai-dial-app-controller: `0.5.1`
   - ai-dial-app-builder-python: `0.1.0`
   - ai-dial-quickapps-backend: `0.15.1`
   - ai-dial-quickapps-frontend: `0.5.0`
   - ai-dial-admin-backend: `0.24.0`
   - ai-dial-admin-frontend: `0.24.1`
   - ai-dial-admin-deployment-manager-backend: `0.24.1`
   - ai-dial-admin-evaluation-framework-backend: `0.7.0`
   - ai-dial-admin-evaluation-metrics: `0.5.0`
   - ai-dial-openapi-to-mcp: `0.3.0`
   - ai-dial-scheduler: `0.4.0`

## Before upgrade

### General notes

- Please review the [Config changes](#config-changes) chapter carefully for each component that is used in your DIAL installation. Changes in components' configuration may be required.
- Please check if any image tag overrides (`image.tag`) are present and remove them if they are not required anymore.
- Please check and add `image.repository` to change the image location for `redis`, `postgresql`, `keycloak` and `keycloakConfigCli` components to start using alternative Docker registries (e.g. Amazon ECR Public Gallery) if required.

> Environment variable tables below use the same columns: **Required** is `Yes` (the service does not start without the variable) or `No`, and **Default** is the value applied when the variable is not set — `unset` means the variable has no default value.

### Release-specific notes

#### ai-dial-admin-deployment-manager-backend `0.24.1`

This release moves the container runtime to Java 25. Please review the [0.24.1 infra changelog entry](https://github.com/epam/ai-dial-admin-deployment-manager-backend/blob/0.24.1/docs/INFRA-CHANGELOG.md#0240) before proceeding.

---

#### ai-dial-admin-evaluation-framework-backend `0.7.0`

### New environment variables

Required follows `docs/configuration.md`; packaged defaults satisfy `Yes`.

| Variable | Required | Default | Description |
|---|---|---|---|
| `METRIC_PROVIDERS_DEFAULTS_CONNECT_TIMEOUT_MS` | No | `5000` | Connection timeout in milliseconds for providers without their own timeout; minimum `0`. Startup fails if the bound property is missing. |
| `METRIC_PROVIDERS_DEFAULTS_READ_TIMEOUT_MS` | No | `30000` | Read timeout in milliseconds for providers without their own timeout; minimum `0`. Startup fails if the bound property is missing. |
| `METRIC_PROVIDERS_DIAL_CONNECT_TIMEOUT_MS` | No | `5000` | HTTP connection timeout in milliseconds for the stock `dial` provider; minimum `0`. |
| `METRIC_PROVIDERS_DIAL_READ_TIMEOUT_MS` | No | `150000` | HTTP read timeout in milliseconds for the stock `dial` provider; minimum `0`. |
| `METRIC_PROVIDERS_EXTRA_CONNECT_TIMEOUT_MS` | No | `5000` | HTTP connection timeout in milliseconds for the stock `extra` provider; minimum `0`. |
| `METRIC_PROVIDERS_EXTRA_READ_TIMEOUT_MS` | No | `150000` | HTTP read timeout in milliseconds for the stock `extra` provider; minimum `0`. |
| `ANALYTICS_RUN_PASS_COUNTS_RECONCILIATION_ENABLED` | No | `true` | Whether the reconciliation job runs; `false` makes every scheduled pass a no-op. |
| `ANALYTICS_RUN_PASS_COUNTS_RECONCILIATION_INITIAL_DELAY_MS` | No | `60000` | Delay in milliseconds between startup and the first reconciliation pass; minimum `0`. |
| `ANALYTICS_RUN_PASS_COUNTS_RECONCILIATION_INTERVAL_MS` | No | `3600000` | Delay in milliseconds between the end of one pass and the next; minimum `1`. |
| `ANALYTICS_RUN_PASS_COUNTS_RECONCILIATION_BATCH_SIZE` | No | `500` | Number of completed runs per batch, with one meta read page and one analytics transaction; minimum `1`. |
| `ANALYTICS_RUN_PASS_COUNTS_RECONCILIATION_MIN_COMPUTATION_AGE_MS` | No | `600000` | Minimum computation age in milliseconds before recording pass counts; younger computations wait for a later pass. Minimum `0`. |

### Removed environment variables

| Variable | Reason |
|---|---|
| `METRIC_PROVIDERS_SYNC_FIXED_DELAY_MS` | Removed an unused scheduling setting; use `METRIC_PROVIDERS_SYNC_CRON` for recurring sync (#301). |
| `BLOB_STORAGE_MAX_FILE_SIZE_BYTES` | Removed unused blob-storage configuration; file storage remains in DIAL Core (#301). |
| `BLOB_STORAGE_MAX_FILES_PER_SUITE` | Removed unused blob-storage configuration; file storage remains in DIAL Core (#301). |

### Behavioral changes

> [!NOTE]
> These take effect automatically on upgrade unless noted otherwise.

- **Concurrency limit** — `test-suite-run.execution.max-concurrency-level` defaults to `5` instead of `50`; higher concurrency requests return HTTP 400 unless the property is overridden #305 (#306)
- **Dashboard history** — missing pass counts are reconciled one minute after startup, then hourly; history may be incomplete until a pass finishes, and computations younger than 10 minutes are deferred #315 (#316, #321)
- **Tracing** — `eval.testcase.execute` and `eval.testcase.metrics` are separate short root traces linked to `eval.run`; dashboards must not assume one parent-child waterfall (#290, #300, #302)
- **Metric-provider defaults** — provider entries without explicit timeouts inherit `metric-providers.defaults`; deployments replacing the packaged YAML must define both default timeouts (#301)

### Database migrations

> [!NOTE]
> Flyway applies this automatically on startup; the service account needs DDL privileges on both schemas. This migration is additive.

- **analytics** — `V1.23__CreateRunPassCountsTable.sql` — adds append-only per-run/per-computation pass counts and lookup indexes #315 (#316)

### API / contract changes

> [!NOTE]
> Existing export timestamp formats and default run-validation limits change; full REST reference is available in Swagger UI (`/swagger-ui.html`).

- **Export timestamps** — `createdAt`/`computedAt` in eval-summary CSV exports and `GET /api/v1/analytics/eval-summaries/export/preview` change from epoch milliseconds to millisecond-precision ISO UTC strings such as `2026-05-25T10:22:12.226Z`; ordinary JSON APIs remain epoch milliseconds #23 (#322, #326)
- **Run validation** — without a concurrency-limit override, requests with `runConfig.execution.concurrencyLevel` between `6` and `50` now return HTTP 400 #305 (#306)

### New environment variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `SCHEDULER_EVAL_BASE_URL` | Conditional | - | Base URL of this backend reachable from the scheduler, which calls `{base}/api/v1/test-suites/{suiteId}/runs`; schedule create/edit returns HTTP 400 while it is blank. |
| `SCHEDULER_APP_ID` | No | `public/dial_scheduler__1.0.0` | DIAL application id of the scheduler; must not be blank. |
| `SCHEDULER_SERVICE_ID` | No | `dial-native` | Scheduler `service_id` that selects the credential the scheduler uses when calling EF; must not be blank. |
| `SCHEDULER_TIMEOUT_SECONDS` | No | `120` | Timeout in seconds the scheduler applies to each run-trigger call; minimum `1`. |
| `SCHEDULER_FIRE_DETAIL_TIMEOUT_MS` | No | `10000` | Deadline in milliseconds for linking one page of fire history to EF runs; unresolved fires are returned without a run link. Minimum `1`. |

### Behavioral changes

> [!NOTE]
> These take effect automatically on upgrade unless noted otherwise.

- **Suite deletion** — deleting a suite first deletes its schedules in the DIAL Core scheduler; best effort and never blocks the deletion, so a schedule it cannot remove keeps firing into HTTP 404 until its owner deletes it #32 (#336)

### DIAL Configuration changes

> [!IMPORTANT]
> Scheduled runs are opt-in: they need the DIAL Core scheduler application and `SCHEDULER_EVAL_BASE_URL`. Without them, schedule endpoints fail and nothing else changes.
>
> **Setup** (#336):
>
> **Deploy** the DIAL Core scheduler application, reachable with EF callers' credentials — EF calls it as `public/dial_scheduler__1.0.0` unless `SCHEDULER_APP_ID` overrides it.

### Database migrations

> [!NOTE]
> Flyway applies these automatically on startup; the service account needs DDL privileges on both schemas. Both migrations are additive.

- **meta** — `V1.39__CreateTestSuiteSchedulesTable.sql` — creates the `test_suite_schedules` link table (schedule id → suite id) #32 (#336)
- **meta** — `V1.40__AddScheduleTagging.sql` — adds nullable `test_suite_runs.schedule_id` and `test_suite_schedules.schedule_ref` with partial indexes #32 (#336)

### API / contract changes

> [!NOTE]
> All changes are additive; full REST reference is available in Swagger UI (`/swagger-ui.html`).

- **Schedules** — new `POST`/`GET /api/v1/test-suites/{testSuiteId}/schedules`, `GET`/`PUT`/`DELETE /api/v1/schedules/{scheduleId}`, `POST /api/v1/schedules/{scheduleId}/pause` and `/resume`, and `GET /api/v1/schedules/{scheduleId}/runs` (fire history with the EF run id and live status) #32 (#336)
- **Runs** — run responses gain `scheduleId` (omitted for manual runs); `POST /api/v1/test-suites/{testSuiteId}/runs` accepts a scheduler-set `scheduleRef` query parameter; Query DSL `test_suite_runs` adds `schedule_id` #32 (#336)

---

#### ai-dial-admin-frontend `0.24.1`

This release removes one optional variable; a deployment that still sets it is unaffected.

| Variable | Required | Default | Description |
|---|---|---|---|
| `ORG_UNITS_GROUP_CLAIM` | — | — | Removed; org-unit role holders take their claim name per assignment, and assignments on the old claim keep working as `<claim>=<value>` |

> [!IMPORTANT]
> To use automatic registration, run DIAL Core with [epam/ai-dial-core#2311](https://github.com/epam/ai-dial-core/pull/2311) and configure `toolsets.security.allowedRedirectUris` before creating the service: include `<admin origin>/external-service-signin`, plus Chat's callback if users sign in from Chat. An empty list makes registration fail; a missing admin callback breaks panel sign-in and requires deleting and re-adding the service after correcting the list. Existing manually registered clients are unaffected. See the [deployment prerequisites](https://github.com/epam/ai-dial-admin-frontend/blob/0.23.4/docs/INFRA-CHANGELOG.md#0230).

> [!IMPORTANT]
> Coordinate Analytics service and enrichment-runner upgrades before enabling the new capabilities. Table access uses the replacement role-keyed API, saved charts require the updated schema, and Run with model requires both services on contract `7`; mismatched Analytics and runner versions stall enrichment work. Dynamic Client Registration also requires DIAL Core support and an allowed sign-in callback.

No `0.24.0` upgrade guide is present at this tag. Review the [infrastructure changelog](https://github.com/epam/ai-dial-admin-frontend/blob/0.24.0-rc.0/docs/INFRA-CHANGELOG.md#0240) and the requirements below before upgrading.

| Variable | Required | Default | Description |
|---|---|---|---|
| `GRAFANA_TRACES_URL` | No | Unset | Grafana root URL for application and deployment try-out trace links; separate from `GRAFANA_LINK` |
| `GRAFANA_TEMPO_DATASOURCE_UID` | No | `tempo` | Tempo datasource used by trace links |
| `GRAFANA_ORG_ID` | No | `1` | Positive Grafana organization ID used by trace links |
| `AUTH_KEYCLOAK1_CLIENT_ID` | No | Unset | Client ID for the second provider; enable it together with its secret and host |
| `AUTH_KEYCLOAK1_SECRET` | No | Unset | Client secret for the second provider |
| `AUTH_KEYCLOAK1_HOST` | No | Unset | Issuer URL for the second provider |
| `AUTH_KEYCLOAK1_NAME` | No | `SSO` | Sign-in button label for the second provider |
| `AUTH_KEYCLOAK1_SCOPE` | No | `openid email profile offline_access` | OAuth scopes requested by the second provider |
| `AUTH_KEYCLOAK1_ADMIN_ROLE_NAMES` | No | `ADMIN_ROLE_NAMES`, otherwise `admin` | Admin-role names used by the second provider |
| `AUTH_KEYCLOAK1_DIAL_ROLES_FIELD` | No | `DIAL_ROLES_FIELD`, otherwise `dial_roles` | JWT roles-field path used by the second provider |
| `ORG_UNITS_GROUP_CLAIM` | — | — | Removed; existing assignments remain valid and the variable is ignored |

* [Preview] Deploy an Analytics service with the [role-keyed table access API](https://github.com/epam/ai-dial-analytics/pull/70) alongside this frontend; the old grants and row-policy endpoints are no longer used. Saved chart configuration must accept `y_field` arrays and `chart.legend`. Input token budgets and selective access export/import require Analytics `0.24` support.
* [Preview] The Sessions source requires `/v1/settings/sessions-source`: add `SETTINGS_READ` to role mappings that list raw privileges; saving needs `SETTINGS_WRITE`. Without a stored setting, the default `sessions` binding remains in use, and the Sessions menu is hidden if that table is absent.
* [Preview] Sessions ratings now come from enrichments carrying `rate_pos_count`, `rate_zero_count`, and `rate_neg_count`: provide one on the Sessions base table and another on `dial_usage_log`, grained by `response_id`, for span/trace feedback. Keep `comment_sample` sensitive and the counts non-sensitive; without these enrichments ratings are hidden.
* [Preview] Run with model needs [enrichment runner #16](https://github.com/epam/ai-dial-analytics-enrichment-runner/pull/16) and [Analytics service #97](https://github.com/epam/ai-dial-analytics/pull/97) deployed together on contract `7`. Configure ingress/proxy timeouts for multi-minute requests to the admin panel and `DIAL_ANALYTICS_RUNNER_API_URL`; timed-out model calls can still be billed against the pipeline's daily budget.
* Dynamic Client Registration needs [DIAL Core #2311](https://github.com/epam/ai-dial-core/pull/2311). Configure `toolsets.security.allowedRedirectUris` before creating a registered service: include `<admin origin>/external-service-signin`, plus Chat's callback if applicable. An empty list makes registration fail; a missing admin callback breaks panel sign-in and requires deleting and re-adding the service after fixing the list. Existing manually registered clients are unaffected.
* Auto-router custom editors need [DIAL Core #2303](https://github.com/epam/ai-dial-core/pull/2303); router alias targets need [#2286](https://github.com/epam/ai-dial-core/pull/2286), and stored alias default headers need [#2309](https://github.com/epam/ai-dial-core/pull/2309) on every Core pod. Older versions reject these fields; entities not using them are unaffected.
* HTTP telemetry from `@opentelemetry/instrumentation-http` now uses stable semantic conventions only; update external queries or dashboards that depend on legacy HTTP attributes. `OTEL_SEMCONV_STABILITY_OPT_IN` no longer selects legacy or duplicate HTTP output.

This release adds an optional security flag and retires two variables that never had an effect. Next.js now buffers request bodies up to 67 MiB per request so boundary-size asset imports reach the 66 MiB server-action limit — allow for the memory cost of concurrent large imports when sizing the admin service. See the [infrastructure changelog](https://github.com/epam/ai-dial-admin-frontend/blob/0.24.0-rc.2/docs/INFRA-CHANGELOG.md#0240) for details.

| Variable | Required | Default | Description |
|---|---|---|---|
| `CSP_MODE` | No | report-only | Set to `enforce` to send the policy as `Content-Security-Policy`; under `enforce`, application or router editor URLs on plain `http:` origins no longer load in the `Parameters` tab iframe |
| `ALLOWED_IFRAME_ORIGINS` | — | — | Removed — no longer read, since it fed a policy that was never sent; remove it from deployment values |
| `ALLOWED_IMAGE_ORIGINS` | — | — | Removed — no longer read, since it fed a policy that was never sent; remove it from deployment values |

> [!IMPORTANT]
> `POLICIES_ENABLED` is no longer read: the [Preview] Policy Assignments page now appears in the Governance menu on every instance, and the Policies page is removed. To keep it hidden, add `PlatformPolicyAssignments` to `DISABLE_MENU_ITEMS`. See the [infrastructure changelog](https://github.com/epam/ai-dial-admin-frontend/blob/0.24.0-rc.3/docs/INFRA-CHANGELOG.md#0240) for details.

| Variable | Required | Default | Description |
|---|---|---|---|
| `EVAL_SCHEDULER_ENABLED` [Preview] | No | `false` | Shows the `Schedule` tab on the test suite page; requires `DIAL_EVAL_API_URL`, and the evaluation backend has no scheduler toggle of its own |
| `POLICIES_ENABLED` | — | — | Removed — no longer read; Policy Assignments is always shown, so remove it from deployment values and use `DISABLE_MENU_ITEMS` to hide the page |

No environment variables change in this release.

* [Preview] The `Analytics secured` switch needs [DIAL Core #2430](https://github.com/epam/ai-dial-core/pull/2430) on every Core pod before anyone turns it on, and saving it on an alias also needs [#2453](https://github.com/epam/ai-dial-core/pull/2453). An older Core cannot read a stored application or toolset that carries the flag, and the console does not check the Core version; resources whose switch is never touched are unaffected.

> [!IMPORTANT]
> `POLICIES_ENABLED` is no longer read: the [Preview] Policy Assignments and Inference Packages pages appear in the Governance menu on every instance, and the Policies page is removed. To keep them hidden, add `PlatformPolicyAssignments` and `PlatformInferencePackages` to `DISABLE_MENU_ITEMS`. Several [Preview] Analytics features and the new DIAL Core fields need matching backend versions before they are used — see the requirements below.

No `0.24.0` upgrade guide is present at this tag. Review the [infrastructure changelog](https://github.com/epam/ai-dial-admin-frontend/blob/0.24.0/docs/INFRA-CHANGELOG.md#0240) and the requirements below before upgrading.

| Variable | Required | Default | Description |
|---|---|---|---|
| `CSP_MODE` | No | report-only | Set to `enforce` to send the policy as `Content-Security-Policy`; any other value keeps it report-only |
| `GRAFANA_TRACES_URL` | No | Unset | Grafana root URL for application and deployment try-out trace links; separate from `GRAFANA_LINK` |
| `GRAFANA_TEMPO_DATASOURCE_UID` | No | `tempo` | Tempo datasource used by trace links |
| `GRAFANA_ORG_ID` | No | `1` | Positive Grafana organization ID used by trace links |
| `AUTH_KEYCLOAK1_CLIENT_ID` | No | Unset | Client ID for the second provider; enable it together with its secret and host |
| `AUTH_KEYCLOAK1_SECRET` | No | Unset | Client secret for the second provider |
| `AUTH_KEYCLOAK1_HOST` | No | Unset | Issuer URL for the second provider |
| `AUTH_KEYCLOAK1_NAME` | No | `SSO` | Sign-in button label for the second provider |
| `AUTH_KEYCLOAK1_SCOPE` | No | `openid email profile offline_access` | OAuth scopes requested by the second provider |
| `AUTH_KEYCLOAK1_ADMIN_ROLE_NAMES` | No | `ADMIN_ROLE_NAMES`, otherwise `admin` | Admin-role names used by the second provider |
| `AUTH_KEYCLOAK1_DIAL_ROLES_FIELD` | No | `DIAL_ROLES_FIELD`, otherwise `dial_roles` | JWT roles-field path used by the second provider |
| `EVAL_SCHEDULER_ENABLED` [Preview] | No | `false` | Shows the `Schedule` tab on the test suite page; requires `DIAL_EVAL_API_URL`, and the evaluation backend has no scheduler toggle of its own |
| `POLICIES_ENABLED` | — | — | Removed — Policy Assignments is always shown; use `DISABLE_MENU_ITEMS` to hide it |
| `ALLOWED_IFRAME_ORIGINS` | — | — | Removed — fed a policy that was never sent, so it had no effect; remove it from deployment values |
| `ALLOWED_IMAGE_ORIGINS` | — | — | Removed — fed a policy that was never sent, so it had no effect; remove it from deployment values |

* Next.js 16 buffers request bodies up to 67 MiB per request so boundary-size asset imports reach the 66 MiB server-action limit — allow for the memory cost of concurrent large imports when sizing the admin service
* Under `CSP_MODE=enforce`, application or router editor URLs on plain `http:` origins no longer load in the `Parameters` tab iframe; `https:` origins are unaffected
* Auto-router custom editors need [DIAL Core #2303](https://github.com/epam/ai-dial-core/pull/2303); router alias targets need [#2286](https://github.com/epam/ai-dial-core/pull/2286), and stored alias default headers need [#2309](https://github.com/epam/ai-dial-core/pull/2309) on every Core pod. Older versions reject these fields; entities not using them are unaffected
* [Preview] The `Analytics secured` switch needs [DIAL Core #2430](https://github.com/epam/ai-dial-core/pull/2430) on every Core pod before anyone turns it on, and saving it on an alias also needs [#2453](https://github.com/epam/ai-dial-core/pull/2453). An older Core cannot read a stored application or toolset that carries the flag, and the console does not check the Core version; resources whose switch is never touched are unaffected
* [Preview] Saved chart configuration in the Analytics service must accept `y_field` arrays and `chart.legend`; input token budgets and selective access export/import require Analytics `0.24` support
* [Preview] The Sessions source requires `/v1/settings/sessions-source`: add `SETTINGS_READ` to role mappings that list raw privileges; saving needs `SETTINGS_WRITE`. Without a stored setting, the default `sessions` binding remains in use, and the Sessions menu is hidden if that table is absent
* [Preview] Sessions ratings now come from enrichments carrying `rate_pos_count`, `rate_zero_count`, and `rate_neg_count`: provide one on the Sessions base table and another on `dial_usage_log`, grained by `response_id`, for span/trace feedback. Keep `comment_sample` sensitive and the counts non-sensitive; without these enrichments ratings are hidden
* [Preview] Run with model needs [enrichment runner #16](https://github.com/epam/ai-dial-analytics-enrichment-runner/pull/16) and [Analytics service #97](https://github.com/epam/ai-dial-analytics/pull/97) deployed together on contract `7` — a mismatched pair stalls all enrichment work. Configure ingress/proxy timeouts for multi-minute requests to the admin panel and `DIAL_ANALYTICS_RUNNER_API_URL`; timed-out model calls can still be billed against the pipeline's daily budget

---

#### ai-dial-analytics `0.24.1`

This release includes **critical changes**. Please review the [upgrade guide](https://github.com/epam/ai-dial-analytics/blob/0.24.1/docs/release-0.24-upgrade.md) before proceeding.

> [!IMPORTANT]
> The 0.24 guide starts from **0.23.3**. DIAL 1.50 shipped 0.23.0, so first apply §8 (0.23.1) and §9 (0.23.3) of the [0.23 upgrade notes](https://github.com/epam/ai-dial-analytics/blob/0.24.1/docs/release-0.23-upgrade.md): `SYNC_SENSITIVE_COLUMNS_ENABLED` is replaced by `SYNC_SENSITIVE_COLUMNS` (startup fails while the old variable is set), and table access becomes role-keyed (#70, #83, #85, #94).

Upgrade together with Enrichment Runner 0.24 and ai-dial-admin-frontend 0.24: the ADAS ↔ Enrichment Runner contract version rises from `4` to `7`, and neither build works with the other's previous release (#68, #75, #97).

##### Breaking changes

| Previous configuration | Required action |
|---|---|
| ClickHouse database with the `Atomic` engine, or no ClickHouse Keeper | ADAS now needs Keeper and a `Replicated` database, even on a single server. Convert the database by hand (guide Appendix A) (#49) |
| ADAS deployed with a rolling update | The first start converts every ADAS table to its replicated form; API and ingest are down while it runs. Set `strategy.type: Recreate` or scale to 0 first (#49) |
| `CLICKHOUSE_HOST` points at a Service over all ClickHouse pods | Point it at the primary ClickHouse pod only; ADAS refuses to start once a second replica answers (#49) |
| ClickHouse writer user with an explicit grants list | Add `SYSTEM SYNC REPLICA` and `SYSTEM SYNC DATABASE REPLICA` (startup fails without them), plus `SELECT ON system.clusters` and `SYSTEM MERGES` on `<db>.*` (#49, #71) |
| Startup or liveness probe on `/actuator/health` | Use `/actuator/health/liveness` for startup and liveness, and `/actuator/health/readiness` for readiness (#49) |
| Importing a 0.24 catalog export into a 0.23 environment | The export format is now version 4; upgrade the target environment first (#82, #98) |

##### New environment variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `CLICKHOUSE_ROUTING_QUERIES` | No | `replicas` | Where user queries run: `replicas` or `primary` (#49) |
| `CLICKHOUSE_ROUTING_PIPELINES` | No | `replicas` | Where pipeline runs run: `replicas` or `primary` (#49) |
| `CLICKHOUSE_REPLICAS_DISCOVERY_INTERVAL` | No | `30s` | How often the replica set is re-read from `system.clusters` (#49) |
| `CLICKHOUSE_REPLICAS_SYNC_TIMEOUT` | No | `30s` | Bound of one replica sync (#49) |
| `CLICKHOUSE_DDL_TASK_TIMEOUT` | No | `30s` | How long a DDL waits for the other replicas (#49) |

> [!NOTE]
> No new Flyway migrations. The first start converts every ClickHouse table to `Replicated…MergeTree` by hardlink, with no extra disk needed; with `CLICKHOUSE_MIGRATIONS_ENABLED=false`, enable migrations for that first start. Add the recommended ClickHouse server settings (guide step A5) only after the upgrade.

---

#### ai-dial-analytics-enrichment-runner `0.24.1`

This release includes changes that need operator action. Please review the [upgrade guide](https://github.com/epam/ai-dial-analytics-enrichment-runner/blob/0.24.1/docs/release-0.24-upgrade.md) before proceeding.

Upgrade together with ADAS 0.24 (contract `4` → `7`): scale the runner to 0, deploy ADAS 0.24, then deploy runner 0.24 and scale it back. A rolling update is not enough (#12, #13, #16).

| Variable | Required | Default | Description |
|---|---|---|---|
| `DIAL_ROUTE_READ_TIMEOUT_MS` | No | `180000` | Read timeout for DIAL application-route calls (`preset: dial_app_route`); `DIAL_READ_TIMEOUT_MS` still applies to chat calls (#12) |

* `GROUP_INPUT_TOKEN_BUDGET` now applies only to group pipelines without their own `advanced.input_token_budget` (#13)
* The new dry-run endpoint `POST /v1/pipelines/{name}/try` calls the model synchronously, so the ingress read timeout must allow for the model call (#16)

---

#### ai-dial-analytics-mcp `0.24.2`

> [!IMPORTANT]
> **New component.** An MCP server (`adas-mcp`) that exposes the ADAS REST API as `adas_*` MCP tools over streamable HTTP; read-only by default. It backs the AI Query Helper in the Admin analytics UI. See the [README](https://github.com/epam/ai-dial-analytics-mcp/blob/0.24.2/README.md) and the [deployment guide](https://github.com/epam/ai-dial-analytics-mcp/blob/0.24.2/docs/deployment-guide.md).

- **Image:** `epam/ai-dial-analytics-mcp`; MCP endpoint `/mcp` on port `5000`, Prometheus metrics on `9464` when enabled; runs as non-root `app` (uid `10001`)
- **Dependencies:** ai-dial-analytics `0.24`. Register it in DIAL Core as a toolset (e.g. `adas-mcp`) with `transport: HTTP`, `forwardPerRequestKey: true` and `authSettings.authenticationType: none`, so ADAS calls run as the calling user. The ingress must pass the `Api-Key` header through and must not buffer responses.

| Variable | Required | Default | Description |
|---|---|---|---|
| `ADAS_BASE_URL` | Yes | unset | ADAS backend URL |
| `ADAS_CAPABILITIES` | No | `limited` | `limited` exposes only read-only tools; `full` adds write-capable tools. Keep `limited` for a shared instance |
| `ADAS_ENABLE_EXECUTE_SQL` | No | `false` | Registers `adas_execute_sql` |
| `ADAS_API_KEY` | No | unset | Fallback admin key, used only when a request carries no JWT or `Api-Key`; not needed behind DIAL |
| `ADAS_HTTP_TIMEOUT` | No | `30` | Timeout for ADAS calls, in seconds |
| `FASTMCP_HOST` / `FASTMCP_PORT` | No | `0.0.0.0` / `5000` | Bind host and port |

---

#### ai-dial-chat `1.4.0`

### New environment variables

| Variable | Default | Description |
| --- | --- | --- |
| `ONBOARDING_HINTS` | `[]` | JSON array `[{ "id", "target", "title", "description"? }]` feeding the onboarding tour, exposed as `config.onboardingHints`; `target` is one of the anchors in `docs/onboarding-anchors.md`. Entries with an invalid or duplicate id, an unknown target or a blank title are dropped with a warning, and a malformed value means no tour — boot never fails. A new or renamed id is shown again. |
| `THEMES_PUBLIC_URL` | unset | Public URL of the themes host, as absolute deployment `icon_url` values name it (e.g. `https://themes.example.com`). Exposed without a trailing slash as `config.themesBaseUrl`, so the chat loads those icons through `/api/themes/icon`; unset leaves the field out and absolute icon URLs load as listed. `THEMES_CONFIG_URL` is never sent to the client. |

### Behavioral changes

> [!NOTE]
> Everything below takes effect on upgrade without any configuration change.

- **Hidden models leave the model routes** — with `HIDDEN_ENTITY_TAGS` set, `GET /api/v1/models` and `GET /api/v1/model-catalog` omit tagged models and their `/{modelName}` routes answer `404`; `/api/v1/deployments` still lists them with `isHidden: true`. (#9882)
- **Hashed assets are cached as immutable** — files under `/assets/`, including the overlay sandbox's, are served `Cache-Control: public, max-age=31536000, immutable`; HTML stays `no-store`. (#9877)

### New environment variables

| Variable | Default | Description |
| --- | --- | --- |
| `SPENDING_LIMITS_MODE` | `off` | DIAL Core's `spendingLimits.mode`, which DIAL Core does not report — set it to the value DIAL Core runs: `off`, `shadow` or `enforce`; any other value fails boot. Exposed as `config.spendingLimitsMode`. `off` leaves the Usage page, usage banner and usage dial as before. The chat treats `shadow`/`enforce` as `off` while the usage response carries no `costObject` (DIAL Core with spending limits off, or one that does not report it yet). |

Deltas below are relative to **1.3.7**, the last published stable release.

### New environment variables

| Variable | Default | Description |
| --- | --- | --- |
| `MANAGED_CONFIG_MODE` | `off` | `off` reads nothing and behaves as before; `shadow` reads, verifies and compares Config Studio snapshots without changing any response; `active` applies the keys in `MANAGED_CONFIG_ACTIVE_KEYS`. Setting `off` is the rollback. |
| `MANAGED_CONFIG_INSTANCES` | unset | Required unless the mode is `off`. Comma-separated `appId=instanceId` pairs naming the Config Studio instance each served identifier reads, e.g. `ai-dial-chat=chat-dev`; each `appId` must be listed in `CLIENT_CONFIG_APP_IDS`; at most 16. |
| `MANAGED_CONFIG_API_KEY` | unset | Required unless the mode is `off`. Server-only DIAL Core key for `GET /v1/deployments/<instance>/route/v1/published`; give it a dedicated role listed in the instance's `userRoles` and `readerRoles`. |
| `MANAGED_CONFIG_MAX_STALENESS_SECONDS` | none | Required unless the mode is `off`. How long a verified snapshot stays usable; past it, managed values fall back to the environment or the registry default and managed features are `false`. From 3 × `MANAGED_CONFIG_REFRESH_INTERVAL_SECONDS` to `86400`. |
| `MANAGED_CONFIG_REFRESH_INTERVAL_SECONDS` | `60` | Seconds between snapshot reads of each instance (15–3600); failures back off up to five intervals. |
| `MANAGED_CONFIG_CLIENT_REFRESH_SECONDS` | `120` | How often a visible tab refreshes client config in `active` mode (30–900). |
| `MANAGED_CONFIG_ACTIVE_KEYS` | none | Comma-separated managed keys applied in `active` mode; a key the current schema does not manage fails startup, and the four `ui.celebrationDelivery.*` keys are listed together. An explicit environment variable still wins over a managed value. |
| `MANAGED_CONFIG_ENVIRONMENT` | unset | When set, a snapshot recorded for a different environment is rejected. |
| `ANALYTICS_URL` | unset | DIAL Analytics (ADAS) base URL for `GET /api/v1/user/usage/history`, which forwards the caller's own token. Unset answers `not_configured`; an empty value fails startup. Needs ADAS `0.24` or later running `SECURITY_MODE=oidc` with a row policy on `dial_usage_log`. |
| `ANALYTICS_TIMEOUT_MS` | `10000` | Timeout of each DIAL Analytics call (minimum `1000`); calls are not retried. |
| `CONTENT_SOURCES_CONFIG` | unset (no sources) | Server-only JSON registry of GitHub/GitLab Markdown sources served through `/api/v1/content-sources/:sourceId`; unset answers 404 for every id, and an invalid value fails startup. |
| `CONTENT_SOURCES_CREDENTIALS` | unset | Secret JSON map `{"<credentialId>":"<token>"}` referenced by the sources; never logged or sent to the browser. |
| `CONTENT_SOURCES_CACHE_TTL_MS` | `1800000` | Freshness of cached listings, documents, assets and dates; a stale entry is served when its refresh fails. |
| `CONTENT_SOURCES_TIMEOUT_MS` | `10000` | Deadline of each upstream request, and the longest it waits for a slot before answering 503. |
| `CONTENT_SOURCES_UPSTREAM_CONCURRENCY` | `8` | Concurrent upstream calls per source `baseUrl` + `credentialId` (1–64); fresh cache hits never take a slot. |
| `CONTENT_SOURCES_UPSTREAM_QUEUE_SIZE` | `64` | Upstream calls that may wait for a slot (0–1024); a full queue answers 429. |
| `CONTENT_SOURCES_PRINCIPAL_MISS_CONCURRENCY` | `8` | Concurrent requests per user that start upstream work (1–64); more answer 429. |
| `PROJECT_CONTEXT_MAX_FILES` | `100` | Maximum context files of a project after create or edit, retained files included; exposed as `config.projectContextMaxFiles`, and more returns `400 too-many-files`. |
| `PROJECT_ARCHIVE_READ_MAX_BYTES` | `67108864` | Maximum ZIP bytes read per project snapshot. `PROJECT_CONTEXT_TOTAL_MAX_BYTES` may now go up to this value minus 1 MiB instead of the fixed `66060288`; keep DIAL Core's `complexResource.types.projects` quotas in step. |
| `TEXT_REFINEMENT_APPLICATION_NAME_PROMPT` | built-in | Replaces the instruction for refining an application name. |

### Deprecated environment variables

> [!CAUTION]
> Still works, but will be removed in future versions.

| Variable | Replacement | Description |
| --- | --- | --- |
| `chat-ui` in `CLIENT_CONFIG_APP_IDS` | `ai-dial-chat` | Chat's application identifier is now `ai-dial-chat`. `chat-ui` is accepted as its alias here, in `MANAGED_CONFIG_INSTANCES` and in `?appId=`; both spellings return `"appId": "ai-dial-chat"`, and mapping both in `MANAGED_CONFIG_INSTANCES` fails startup as a duplicate. |

### Removed environment variables

| Variable | Reason |
| --- | --- |
| `PUBLICATION_FILTER_SOURCES` | Publication access rules are removed, with `config.publicationFilterSources`; a deployment that still sets the variable has it ignored. (#9975) |

### New feature flags

No feature entry is added to the config registry. The `show-mobile-header-full-logo` and `always-show-citation-card` values are added to `ENABLED_UI_FEATURES`. (#9921, #9936)

### Behavioral changes

> [!NOTE]
> Everything below takes effect on upgrade without any configuration change.

- **Publication access rules are gone** — the panels no longer show them, publication requests omit `rules` so DIAL Core keeps a folder's stored rules, `GET /api/v1/publish/rules` no longer exists and a publish body with `rules` gets 400. (#9975)
- **No folder creation under Organization** — the Publish and Save panels no longer offer Create new folder, Add child or Add sibling under the Organization root, whatever `ORG_UNITS_ENABLED` says. (`f0b8bdf67`)
- **`ORG_UNITS_ENABLED` covers more** — with it on, Save and Publish disable folders the user lacks unit rights for and write straight into a unit folder through the new `POST /api/v1/catalog/:entityType/:entityId/copy-to-org-unit` when the user may, and every public-folder list, the File Manager's Organization tab included, shows only the org-unit tree. (#9887, #9954, #9987)
- **The skill editor follows the configured limits** — `SKILL_UPLOAD_MAX_FILES`, `SKILL_FILE_UPLOAD_MAX_BYTES` and `SKILL_UPLOAD_MAX_TOTAL_BYTES` reach the browser as `config.skillUploadMaxFiles`, `skillFileUploadMaxBytes` and `skillUploadMaxTotalBytes`, replacing the fixed 100 files, 1 MiB and 16 MiB. (#9988, #9999)
- **Onboarding hints default to the home page** — an `ONBOARDING_HINTS` entry without `pages` shows only on home (new chat and conversations); a hint aimed at another page needs e.g. `"pages": ["catalog"]`. (#9933)
- **Scheduled tasks carry a time zone** — create and update send local wall time with an IANA `timezone` instead of a browser-converted UTC time, so DIAL Scheduler must evaluate `timezone`; tasks saved earlier open as `UTC` with unchanged run times. (#9873)
- **Publish validates the version** — a publish request whose version holds characters other than letters, digits and `_ . + -` gets 400, and a taken publish path answers `409` with `code: target-exists`. (#9856, #9917)
- **Responses are compressed** — JSON API responses of 1 KB and more are sent with Brotli, gzip or deflate as `Accept-Encoding` allows, and the frontend's assets are served from precompressed `.br`/`.gz` copies with `Vary: Accept-Encoding`. (#10006, #10007)
- **The app shell allows its inline head scripts by hash** — `script-src` lists `'sha256-…'` sources for the inlined theme-paint and boot-prefetch scripts in both the enforced and the report-only policy; no `'unsafe-inline'` is added. (#9974, #9982)
- **An empty `PORT` or `API_PREFIX` fails startup** — `PORT=`, `API_PREFIX=` or a malformed prefix now fail validation instead of falling back to `5000` or `api`; unset variables keep their defaults. (#9944)

---

#### ai-dial-quickapps-backend `0.15.1`

### Behavioral changes

> [!NOTE]
> These apply on upgrade to apps with `orchestrator.tool_discovery.enabled: true`; apps without tool discovery are unaffected.
>
> - **`service_model` is required.** A `tool_discovery` block with `enabled: true` and no `service_model` now fails config validation, so every request to that app fails until it is added. The deployment must support structured output (`response_format` with a JSON schema); if it rejects the routing call, tool search finds nothing and shows a warning in its stage (#713).
> - **Tool search returns fewer, scored results.** Even with the default `plain` strategy, `internal_tool_search` now returns at most 10 tools, drops picks scored below `0.5`, and gives the model tool names only (`["name", ...]`) instead of `{name, description}` objects (#713).
> - **Discovered tools persist across turns.** Their names are kept in `custom_content.state["discovered_tools"]` (hidden from the model). A call to a deferred tool that has not been discovered is rejected, so conversations started before the upgrade may see one such rejection before the model re-runs the search (#755).

### Behavioral changes

> [!NOTE]
> These apply on upgrade with no config change (#763):
>
> - **Feature-disabled parameters are dropped for deployment tools too.** The orchestrator already dropped an unlisted `reasoning_effort`; it now also drops a disabled `temperature`, and deployment tools apply both rules. A `deployment-tool` that sets `temperature` or `reasoning_effort` makes one extra (cached) DIAL Core metadata call per target to read its features; if that call fails, parameters are sent unchanged.
> - **No more *Deployment parameters* warning in the *Initialization issues* stage.** An unsupported `reasoning_effort` on the orchestrator is now only logged, like every other dropped parameter.

### New environment variables

| Variable | Default | Description | Required |
|----------|---------|-------------|----------|
| `BACKGROUND_HOOKS_MAX_CONCURRENT` | `50` | Maximum `execution: background` hooks running at once in one process (`> 0`). A hook over the limit is rejected, logged at ERROR and shown as a failed stage. | No |
| `BACKGROUND_HOOKS_WARN_THRESHOLD` | `40` | Running background hooks above which each newly started hook is logged with a warning (`≥ 0`, less than `BACKGROUND_HOOKS_MAX_CONCURRENT`). | No |
| `BACKGROUND_HOOKS_RESPONSE_HOLD_SECONDS` | `3.0` | At most how long the response stays open so background calls can reach DIAL Core before the response closes (`≥ 0`). Fast hooks end the wait early. | No |
| `BACKGROUND_HOOKS_SHUTDOWN_GRACE_SECONDS` | `30.0` | How long shutdown waits for running background hooks before cancelling them (`≥ 0`). Keep it below the pod's termination grace period. | No |
| `DEFAULT_INITIALIZATION_ISSUES_LEVEL` | `warning` | Deployment-wide lowest level shown in the *Initialization issues* stage (`warning`, `error`, `critical`; case-insensitive). Apps override it with `features.initialization_issues.level`. | No |
| `PROJECT_INSTRUCTIONS_MAX_CHARS` | `32000` | Maximum length, in characters, of the `PROJECT.md` body added to a project chat's system prompt (`> 0`); longer bodies are truncated with a note. Applies only with preview features enabled. | No |

### Behavioral changes

> [!NOTE]
> These changes apply on upgrade. Project workspace support requires `ENABLE_PREVIEW_FEATURES=true` and a valid `x-project-id` request header.
>
> - **Tool-call result offload is on without preview.** Non-excluded responses at or above 40,000 bytes are offloaded by default, even when `features` is omitted or `null`. Offload needs the `read_lines` and `search` file tools; without either it is disabled with an initialization issue. Set `TOOL_CALL_RESULT_OFFLOAD__ENABLED_BY_DEFAULT=false` for the deployment default, or `features.tool_call_result_offload.enabled: false` per app (#772).
> - **Configured system prompts now take effect.** An unavailable or empty orchestrator `dial` prompt fails the request; an unavailable tool-level prompt is reported and the tool runs without it. Deployment tools now send their `custom` prompts too. A nested QuickApp receiving a system prompt rejects it with `400` unless its operator sets `ALLOW_OVERRIDE_SYSTEM_MESSAGE=true` (#731).
> - **Cosmetic skill validation warnings disappear.** Name/description/compatibility limits and repaired YAML no longer produce warnings in chats or `/skills/validate`; structural errors still reject a skill. The default initialization display threshold remains `warning` (#747).
> - **File-path and permission handling changes apply to all chats.** `projects/` paths are reserved for DIAL project resources rather than home-relative files; project URLs cannot be accessed without a matching project context. File-tool `403` responses use permission-error fallback instead of invalid-parameter retry guidance; existing permissions are unchanged (#726, #727).

### DIAL Configuration changes

> [!IMPORTANT]
> [Preview] **Only deployments opting into project chats need project-specific DIAL Core configuration.** Project support requires `ENABLE_PREVIEW_FEATURES=true` and a valid `x-project-id` header; ordinary chats need no project-specific setup. The [Core resource-dependency epic](https://github.com/epam/ai-dial-core/issues/1930) is still open, and the QuickApps example contains unconfirmed `kind` placeholders, not ready-to-apply configuration.
>
> **Project setup once Core support is available** (#726):
>
> 1. **Add** `resourceDependencies` to the QuickApps application's definition in DIAL Core, using Core's released record format for project read/write access.
> 2. **Approve** the declaration as an administrator before using project chats. The phase-1 target covers the user's own projects; shared projects are not covered.
>
> Use `required: false` to avoid requiring project consent for ordinary chats. Marking the dependencies `required: true` can cause Core to reject ordinary chats when consent is missing. Routing a project URL does not make downstream deployments or the code interpreter able to read it; MCP project-file grants remain unverified (#726, #727).

### Schema deprecations

> [!CAUTION]
> The legacy offload block remains accepted, but will be removed in a future version. It is honored only when the replacement is not explicitly set; using the legacy block logs a warning (#772).

| Legacy key | Replacement | Affected config model |
|------------|-------------|-----------------------|
| `features.dial_files.tool_call_result_offload` | `features.tool_call_result_offload` | `DialFilesConfig` → `Features` |

### Behavioral changes

> [!NOTE]
> - **Representation tooling is on by default.** This applies on upgrade with no config change. Apps that omit `features.representation_tooling` now give the model the `internal_representation_add_attachment` tool. Set `features.representation_tooling.add_attachment: false`, or the section to `null`, to keep the previous behavior (#789).

---

#### ai-dial-quickapps-frontend `0.5.0`

### Behavioral changes

> [!NOTE]
> After redeploying, the editor uses a higher fallback maximum for attachments.

- **Attachment maximum** — default to 10 instead of 1 when enabling attachments with no maximum or loading an app with attachment types and no valid maximum; existing valid maximums are preserved (Issue #353, #354) (#355)

---

#### ai-dial-admin-backend `0.24.0`

> [!CAUTION]
> This release includes high-priority changes. Please review the [full upgrade guide](https://github.com/epam/ai-dial-admin-backend/blob/0.24.0/docs/admin-backend-decommission.md) before proceeding.

##### Breaking changes

**AIDIAL Admin Panel Backend is being decommissioned; 0.24.0 is the final release**

`0.24.0` will be the last release of AIDIAL Admin Panel Backend. Please review the [decommissioning runbook](https://github.com/epam/ai-dial-admin-backend/blob/0.24.0/docs/admin-backend-decommission.md) to migrate to DIAL Core-managed configuration.

| Previous configuration | Required action |
|---|---|
| Running ai-dial-admin-backend as the configuration management component | Follow the decommissioning runbook to migrate configuration management to DIAL Core before/after upgrading to 0.24.0, since no further releases of this component will be made |

---

#### ai-dial-chat-themes `0.23.0`

##### Breaking changes

**Base image switched from nginx to nginx-unprivileged**

The container's base image was changed to nginx/nginx-unprivileged (non-root nginx image), which typically changes default listening port and runtime user/permissions compared to the standard nginx image. Operators relying on port 80 or root-level nginx config may need to adjust Helm values, security context, or port mappings. (#184)

| Previous configuration | Required action |
|---|---|
| Deployment configured for standard nginx image (root user, port 80) | Update deployment/Helm values and ingress/service port mappings to match nginx-unprivileged's non-root user and non-privileged port, and verify any volume mount permissions |

**Base image changed to nginx-unprivileged (duplicate entries confirming the switch)**

Multiple changelog entries confirm the base image was changed/upgraded to nginx/nginx-unprivileged, reinforcing the operator-facing impact of running as a non-root nginx process.

| Previous configuration | Required action |
|---|---|
| Running standard nginx-based image | Validate container security context, file permissions, and port configuration against nginx-unprivileged requirements |

---

#### ai-dial-core `0.51.0`

##### Breaking changes

**Built-in org unit roles lose visibility of units below their assigned unit**

The built-in roles no longer show the units below the one they are assigned at; a role from orgUnitRoles that grants read org-units/** shows them (#2306).

| Previous configuration | Required action |
|---|---|
| Built-in role could see org units below its assigned unit | Grant a custom orgUnitRoles role with read org-units/** if visibility of child units is still required |

**API keys now act through their org-unit roles**

API keys act through their org-unit roles, matched by a roles subject, as people do (#2319).

| Previous configuration | Required action |
|---|---|
| API keys had no org-unit role-based permission scoping | Review API key 'roles' subject assignments, since API keys now inherit org-unit role permissions/restrictions |

**Unit approvers can now approve or reject their own publication requests**

Unit approvers can approve or reject their own publication requests into their unit (#2267).

| Previous configuration | Required action |
|---|---|
| Approvers could not act on their own publication requests | Review approval policies if self-approval of publication requests is undesirable |

**Only DIAL admins can modify application interceptors; unit editors/admins can only save them unchanged**

Unit editors and admins can save an application with its interceptors unchanged; only DIAL admins add, remove or reorder them (#2271).

| Previous configuration | Required action |
|---|---|
| Unit editors could modify an application's interceptors | Route interceptor add/remove/reorder requests to a DIAL admin; non-admin editors can only resave unchanged |

**Dynamic client registration for external services requires toolsets.security.allowedRedirectUris to include the admin panel's sign-in URL**

Dynamic client registration for external services needs the static setting toolsets.security.allowedRedirectUris, the same list toolsets use. Without it, saving a service that Core should register is refused with 400: Dynamic client registration requires toolsets.security.allowedRedirectUris to be configured. The admin panel's Register automatically option for external services ships in the panel's next release (epam/ai-dial-admin-frontend#5616).

| Previous configuration | Required action |
|---|---|
| toolsets.security.allowedRedirectUris lacks the admin panel's /external-service-signin entry | Add <admin panel origin>/external-service-signin to toolsets.security.allowedRedirectUris, keeping existing entries such as /toolset-signin |

**Redirect URIs added to allowedRedirectUris after a client is registered are not recognized by already-registered external services**

Core registers every URI in the list with the authorization server when it creates the client. A URI added later is not known to clients registered before. To use it, delete and re-create those services, since discovery_url can't be changed on a client Core registered.

| Previous configuration | Required action |
|---|---|
| New redirect URI added to the list after an external service's client was already registered | Delete and re-create the external service so the new redirect URI is registered with the authorization server |

**Rolling back to 0.50.6 after using discovery_url/PKCE fields breaks startup and affected applications**

Rolling back to 0.50.6 is not clean once the new fields are used. On data written by 0.50.7, 0.50.6 answers 400 for an application whose external service stores discovery_url, and can't call it (its other services included). It also drops a platform application's service that stores a PKCE verifier. A config file containing discovery_url stops 0.50.6 from starting. Applications without the new fields are not affected.

| Previous configuration | Required action |
|---|---|
| Deployment upgraded past 0.50.7 and discovery_url/PKCE fields are in use | Do not roll back to 0.50.6 while these fields are in use; if rollback is unavoidable, remove discovery_url-containing config and affected application/service entities first |

**Redisson client upgraded to 4.8.0**

upgrade Redisson to 4.8.0 for dead Redis connections #2292 (#2293)

| Previous configuration | Required action |
|---|---|
| Running on previous Redisson version | Verify Redis client connection pool/timeout behavior and Redis compatibility after the Redisson 4.8.0 upgrade |

**JVM runtime upgraded to Java 25**

java 25 (#2278)

| Previous configuration | Required action |
|---|---|
| Deployment runs on a previous Java version | Update container/runtime images and JVM options to Java 25; verify plugin and extension compatibility |

**Plugin API library artifact renamed**

rename the plugin API library to com.epam.aidial:aidial-core-plugin-api (#2290)

| Previous configuration | Required action |
|---|---|
| Plugins reference the old plugin API library coordinates | Update plugin build dependencies to com.epam.aidial:aidial-core-plugin-api |

**No-budget refusals now return 400 on Responses API and 402 on Messages API**

answer no-budget with a 400 on Responses and a 402 on Messages (#2360)

| Previous configuration | Required action |
|---|---|
| Clients/alerts expect the prior no-budget status code | Update client and alerting logic to handle 400 (Responses API) and 402 (Messages API) for no-budget refusals |

**no_budget spending refusals now coded as HTTP 403**

spending limits M2: coded spending refusals (no_budget → 403) #2363 (#2374)

| Previous configuration | Required action |
|---|---|
| no_budget refusals used a different status code | Update clients/alerts to expect 403 for no_budget refusals |

**Enforced budgets no longer block JWT user application calls on role cost limit**

enforced budgets no longer refuse a JWT user's application call on the role cost limit #2375 (#2376)

| Previous configuration | Required action |
|---|---|
| JWT user application calls could be refused due to role cost limit | Review budget enforcement expectations; previously blocked calls will now succeed |

**API keys become budget subjects under spending limits**

Spending limits M2: API keys as budget subjects #2369 (#2416)

| Previous configuration | Required action |
|---|---|
| API keys were not subject to spend budgets | Review budget assignments for API keys, which may now be throttled or blocked by spend limits |

**Alias targets are now granted READ in perRequestSharedResources**

grant an alias's target as READ in perRequestSharedResources (#2291)

| Previous configuration | Required action |
|---|---|
| Alias target resources were not automatically shared | Review resource sharing implications for aliases, since targets now gain READ access via perRequestSharedResources |

**Explicit resource dependencies now inherit the initiator's full rights**

an explicit resource dependency reaches the initiator's full rights (#2445)

| Previous configuration | Required action |
|---|---|
| Resource dependencies had a different/limited rights scope | Review resource dependency configurations, which now inherit the initiator's full permission set |

**User-authored applications may now declare resource dependencies by default**

user-authored applications may declare resource dependencies by default (#2394)

| Previous configuration | Required action |
|---|---|
| Resource dependency declaration was not a default capability for user-authored applications | Review the default permission allowing user-authored applications to declare resource dependencies; restrict if undesired |

**Cost limit enforcement skipped for MCP proxy requests**

skip cost limit on MCP proxy requests #2396 (#2397)

| Previous configuration | Required action |
|---|---|
| Cost limit was enforced on MCP proxy requests | Be aware MCP proxy requests now bypass cost limit enforcement; adjust budget monitoring accordingly |

**Interceptors now run only on the APIs they declare, including the Anthropic Messages API**

run interceptors on the Anthropic Messages API and only on the APIs they declare (#2431)

| Previous configuration | Required action |
|---|---|
| Interceptors ran without being restricted to declared APIs | Review interceptor configuration to declare target APIs; verify behavior on the Anthropic Messages API |

**/health now returns 500 when a Redis node fails to answer PING**

/health returns 500 when a Redis node does not answer PING (#2451)

| Previous configuration | Required action |
|---|---|
| /health did not reflect Redis PING failures | Update health-check/liveness probe handling and alerting to expect 500 when a Redis node is unresponsive |

##### Configuration changes

| Setting | Change | Description |
|---|---|---|
| `toolsets.security.allowedRedirectUris` | added (static) | Now also required to list the admin panel's external-service sign-in URL for dynamic client registration of external services; existing toolset entries must be kept. |
| `plugin directories (include/exclude)` | added (static) | New include/exclude settings for plugin directories. |
| `plugins config entity` | added (static) | New config entity for plugins, embedded origin plugins and in-process calls. |
| `router deployment type` | added (static) | New deployment type 'router' with decision mode. |
| `analytics.securedSubject` | added (dynamic) | New dynamic setting controlling secured subject reporting in analytics. |
| `project` | renamed (other) | Spending limits concept 'project' renamed to 'cost object'. Replaced by `cost object`. |

##### Behavioral changes

- **A person with a role in a unit now also sees the units above it** — A person with a role in a unit also sees the units above it, as a path down to that unit, without being given a role there (#2289).
- **Analytics log now includes budget information** — analytics log budget (#2308)
- **No-budget 429 responses now signal clients not to retry** — tell clients not to retry the no-budget 429 (#2349)
- **X-DIAL-DEPLOYMENT-ID header now passed upstream for all deployments** — pass X-DIAL-DEPLOYMENT-ID upstream for all deployments #2243 (#2247)
- **Spend headers now relayed through an alias pass** — relay spend headers through an alias pass (#2318)
- **Packed OpenAPI specification now served anonymously** — serve the packed OpenAPI specification anonymously at /openapi.… (#2332)
- **Reasoning items from another upstream are now dropped instead of rejecting the request** — drop reasoning items from another upstream instead of rejecting the request #2352 (#2353)
- **Writes that would keep an undecryptable secret are refused with 400** — An application, toolset or other entity whose stored secret can no longer be decrypted can be updated and repaired (#2281). A write that would keep the unreadable secret is refused with 400, which names the field to send again.
- **Applications can now declare resource dependencies requiring admin approval** — applications declare resource dependencies, approved by an admin and resolved into the per-request key (#1940)
- **Analytics now includes rows for Core's error answers and broken streams** — analytics rows for Core's error answers and broken streams (#2320)
- **New request and span attributes added to OTLP log records** — request and span attributes on OTLP log records (#2410)
- **Analytics row now includes a root deployment field** — root deployment in the analytics row (#2419)
- **Analytics row now includes an upstream id field** — upstream id in the analytics row (#2408)
- **Conversation logging can now be disabled for sensitive deployments** — allow disabling conversation logging for sensitive deployments (#2430)
- **Anthropic cache writes now priced per TTL bucket** — price Anthropic cache writes per TTL bucket #2183 (#2444)
- **OAuth access tokens now refreshed before they expire instead of after** — refresh an OAuth access token before it expires, not after #2160 (#2406)
- **Early size rejection now logged with Anthropic wording on its routes** — log the early size rejection and use the Anthropic wording on its routes (#2413)
- **Services saved before this version keep signing in without PKCE until resaved** — Services saved on 0.50.6 with code_challenge_method keep signing in without PKCE, as before: 0.50.6 stored the method but no PKCE pair. Saving the service again unchanged doesn't add one. To turn PKCE on, set code_challenge_method again (clear it, then set S256).

---

#### ai-dial-adapter-openai `0.47.0`

##### Behavioral changes

- **Default aiohttp transport now honors HTTP_PROXY/HTTPS_PROXY/NO_PROXY** — Previously these standard proxy environment variables were not respected by the default aiohttp transport; now outbound requests from the adapter will route through any configured proxy. Operators who have these variables set in the environment for unrelated reasons should verify this does not unintentionally redirect adapter traffic through a proxy.

---

#### ai-dial-adapter-vertexai `0.43.0`

##### Behavioral changes

- **Proxy environment variables now honored by default HTTP transport** — HTTP_PROXY/HTTPS_PROXY/NO_PROXY are now respected with the default aiohttp transport, which may change outbound network routing for deployments relying on these variables (#615)

---

#### ai-dial-openapi-to-mcp `0.3.0`

##### Behavioral changes

- **New health, readiness and observability endpoints added** — add /health, /ready endpoints and OpenTelemetry metrics/traces/logs (#14)
- **Null or empty OpenAPI spec now treated as no-spec and returns default tools instead of previous behavior** — treat null or empty OpenAPI spec as no-spec, return default tools (#15)

---

#### ai-dial-scheduler `0.4.0`

##### Behavioral changes

- **Default URL now applied for chat_completion and responses schedules** — A default url is now used for chat_completion and responses schedules when none is explicitly configured, which changes behavior for schedules that previously had no default target (#30)
- **Scheduler now sends User-Agent and X-CONVERSATION-ID headers** — Scheduler requests now include a specific User-Agent and an X-CONVERSATION-ID header for DIAL session tracking; downstream services or logging/monitoring that parse these headers should account for the new values (#28)

---

#### ai-dial-model-provider `0.2.0-rc.0`

Picks up the ai-dial-adapter-openai `0.47.0-rc.0` and ai-dial-adapter-vertexai `0.43.0-rc.0` changes above: proxy environment variables are now honored (add internal upstreams to `NO_PROXY` if `HTTP_PROXY` / `HTTPS_PROXY` are set), and Vertex AI multimodal embeddings take region and project from the per-deployment upstream config (#33, #40).

---
