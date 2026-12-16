// Checks every combination of components, without Docker:  node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { loadWizard } from '../tools/load_wizard.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const W = loadWizard();
const OPTIONAL = W.COMPONENTS.filter((component) => !component.required).map((component) => component.id);

// Folders that Docker creates on the first start, so they need no file in the setup.
const CREATED_AT_START = ['./core-data', './logs', './credentials'];
// A plain copy: arrays made inside the wizard's sandbox compare unequal to ordinary ones.
const plain = (value) => JSON.parse(JSON.stringify(value));

function stateWith(components, extra) {
  const state = W.defaultState();
  state.components = components;
  state.ollama.models = ['qwen2.5:0.5b', 'all-minilm', 'llava'];
  return Object.assign(state, extra || {});
}

function* subsets() {
  for (let mask = 0; mask < 1 << OPTIONAL.length; mask++) {
    yield OPTIONAL.filter((_, index) => mask & (1 << index));
  }
}

function dependencies(service) {
  return Object.keys(service.depends_on || {});
}

function checkSetup(result, label) {
  const services = result.services;
  const names = Object.keys(services);
  const files = new Map(result.files.map((file) => [file.path, file.content]));

  for (const name of names) {
    for (const target of dependencies(services[name])) {
      assert.ok(services[target], `${label}: ${name} depends on missing ${target}`);
    }
  }

  // No cycles: depth-first search.
  const state = {};
  const visit = (name, path) => {
    if (state[name] === 'done') return;
    assert.notEqual(state[name], 'active', `${label}: dependency cycle ${path.concat(name).join(' -> ')}`);
    state[name] = 'active';
    dependencies(services[name]).forEach((target) => visit(target, path.concat(name)));
    state[name] = 'done';
  };
  names.forEach((name) => visit(name, []));

  // `docker compose up --wait` fails when a one-shot service exits that nothing waits for.
  for (const name of names) {
    if (!['no', 'on-failure'].includes(services[name].restart)) continue;
    const waiter = names.find((other) => (services[other].depends_on || {})[name]?.condition === 'service_completed_successfully');
    assert.ok(waiter, `${label}: nothing waits for the one-shot service ${name}`);
  }

  // Every bind mount and build context is in the setup.
  for (const name of names) {
    for (const volume of services[name].volumes || []) {
      const source = volume.split(':')[0];
      if (!source.startsWith('./') || CREATED_AT_START.includes(source)) continue;
      const path = source.slice(2);
      const present = files.has(path) || [...files.keys()].some((file) => file.startsWith(path + '/'));
      assert.ok(present, `${label}: ${name} mounts ${source}, which the setup lacks`);
    }
    if (services[name].build) {
      assert.ok(files.has(services[name].build.slice(2) + '/Dockerfile'), `${label}: ${name} builds from a folder without a Dockerfile`);
    }
  }

  // Every ${VAR} that Compose reads is in .env.
  const env = files.get('.env');
  const compose = files.get('docker-compose.yml');
  const used = new Set([...compose.matchAll(/(?<!\$)\$\{([A-Z0-9_]+)(?::-[^}]*)?\}/g)].map((match) => match[1]));
  for (const name of used) {
    assert.match(env, new RegExp('^(# )?' + name + '=', 'm'), `${label}: ${name} is used in docker-compose.yml but not in .env`);
  }

  // A service of a component that is not chosen is never mentioned.
  const has = result.components.has;
  if (!has('keycloak')) assert.doesNotMatch(compose, /keycloak/, `${label}: mentions Keycloak without it`);
  if (!has('scheduler')) assert.doesNotMatch(compose, /scheduler/i, `${label}: mentions Scheduler without it`);
  if (!has('analytics')) assert.doesNotMatch(compose, /analytics:5000|ANALYTICS_USAGE/, `${label}: mentions Analytics without it`);
  if (!has('model-provider')) assert.doesNotMatch(compose, /model-provider/, `${label}: mentions Model Provider without it`);

  // Each published port is used once.
  const published = names.flatMap((name) => (services[name].ports || []).map((port) => port.split(':').slice(0, -1).join(':')));
  assert.equal(new Set(published).size, published.length, `${label}: a port is published twice`);

  // Images without an ARM build run through emulation.
  for (const name of W.AMD64_ONLY) {
    if (services[name]) assert.equal(services[name].platform, 'linux/amd64', `${label}: ${name} lacks platform`);
  }

  JSON.parse(files.get('core/config.json'));
}

test('every combination of components makes a consistent setup', () => {
  let count = 0;
  for (const components of subsets()) {
    const result = W.generate(stateWith(components));
    checkSetup(result, components.join('+') || 'core only');
    count++;
  }
  assert.equal(count, 1 << OPTIONAL.length);
});

test('every combination also works with Ollama on this computer', () => {
  for (const components of subsets()) {
    if (!components.includes('ollama')) continue;
    const result = W.generate(stateWith(components, { ollama: { mode: 'host', models: ['qwen2.5:0.5b', 'all-minilm'], extra: [] } }));
    checkSetup(result, 'host ollama ' + components.join('+'));
    assert.ok(!result.services.ollama, 'no Ollama container in host mode');
  }
});

test('components add what they need', () => {
  const result = W.resolve(['analytics']);
  assert.deepEqual([...result.running].sort(), ['admin', 'analytics', 'core', 'keycloak']);
  assert.deepEqual([...result.neededBy.admin], ['analytics']);
  const quickApps = W.resolve(['quick-apps']);
  for (const id of ['chat', 'keycloak', 'model-provider', 'core']) assert.ok(quickApps.has(id), id);
  assert.ok(W.resolve(['ollama']).has('model-provider'));
});

test('without Keycloak, Core takes API keys only', () => {
  const result = W.generate(stateWith(['model-provider', 'ollama']));
  const env = result.services.core.environment;
  assert.equal(env['aidial.identityProviders.api-keys-only.issuerPattern'], '^$');
  assert.ok(!result.services.keycloak);
  assert.ok(result.urls.every(([label]) => !/Chat|Admin|Keycloak/.test(label)));
});

test('without Model Provider and Scheduler, Core reads config.json itself', () => {
  const result = W.generate(stateWith(['keycloak', 'mcp-gateway']));
  assert.ok(!result.services['core-config-apply']);
  assert.match(result.services.core.environment['aidial.config.files'], /config\.json/);
  assert.ok(!result.files.some((file) => file.path.startsWith('core/config-apply/')));
});

test('provider keys are added to .env after the download, and Compose requires them', () => {
  const state = stateWith(['model-provider']);
  state.providers.anthropic.enabled = true;
  state.providers.openai.enabled = true;
  const result = W.generate(state);
  const config = JSON.parse(result.files.find((file) => file.path === 'core/config.json').content);
  assert.equal(config.models['claude-sonnet-5-5'].upstreams[0].key, '${ANTHROPIC_UPSTREAM_KEY}');
  assert.deepEqual(Object.keys(config.models['claude-sonnet-5-5'].interfaces).sort(), ['anthropicMessages', 'openaiChatCompletions']);
  assert.equal(config.models['gpt-6-luna'].upstreams[0].key, '${OPENAI_UPSTREAM_KEY}');
  const env = result.files.find((file) => file.path === '.env').content;
  // The keys come first in .env, empty, each with a comment that says where to get it.
  assert.match(env, /^# --- Provider keys and credentials -+\n(#.*\n)+# OpenAI API key\. Create a key at platform\.openai\.com, under API keys\.\nOPENAI_UPSTREAM_KEY=\n# Anthropic API key\. Create a key at console\.anthropic\.com\.\nANTHROPIC_UPSTREAM_KEY=\n/m);
  assert.ok(env.indexOf('ANTHROPIC_UPSTREAM_KEY=') < env.indexOf('DIAL_CORE_PORT='));
  // While a key is empty, Compose refuses to start, and says which key to add.
  assert.equal(result.services['core-config-apply'].environment.ANTHROPIC_UPSTREAM_KEY, '${ANTHROPIC_UPSTREAM_KEY:?add your Anthropic API key to .env}');
  assert.deepEqual(plain(result.keys.map((item) => item.env)), ['OPENAI_UPSTREAM_KEY', 'ANTHROPIC_UPSTREAM_KEY']);
  // An empty key is not a problem in the page: it is what the user adds after the download.
  assert.ok(!result.problems.some((problem) => /key/i.test(problem.text)), JSON.stringify(result.problems));
  // The names are the setup's own: Compose prefers the shell's variables, and tools export
  // ANTHROPIC_API_KEY and the like, so none of those may reach the setup.
  const compose = result.files.find((file) => file.path === 'docker-compose.yml').content;
  assert.doesNotMatch(compose + env, /\$\{(OPENAI|ANTHROPIC|GEMINI|FIREWORKS)_API_KEY|\$\{AWS_|\$\{GCP_/);
});

test('a provider that is on but registers no model needs no key', () => {
  const state = stateWith(['model-provider']);
  state.providers.anthropic.enabled = true;
  state.providers.anthropic.models = [];
  const result = W.generate(state);
  assert.equal(result.keys.length, 0);
  assert.doesNotMatch(result.files.find((file) => file.path === '.env').content, /ANTHROPIC_UPSTREAM_KEY/);
});

test('no secret ever reaches the setup or the saved state', () => {
  const state = stateWith(['model-provider']);
  state.providers.openai.enabled = true;
  // A key and a key file in a state from elsewhere, such as an old saved one.
  state.providers.openai.values.OPENAI_UPSTREAM_KEY = 'sk-secret';
  state.providers.openai.values.OPENAI_API_KEY = 'sk-secret';
  state.providers.vertex.enabled = true;
  state.providers.vertex.values.VERTEXAI_PROJECT_ID = 'my-project';
  state.credentials = { name: 'key.json', content: '{"private_key": "secret"}' };
  const saved = JSON.stringify(W.publicState(state));
  assert.doesNotMatch(saved, /sk-secret|private_key/);
  assert.match(saved, /my-project/);
  const result = W.generate(state);
  for (const file of result.files) assert.doesNotMatch(file.content, /sk-secret|private_key/, file.path);
  assert.ok(!result.files.some((file) => file.path.startsWith('credentials/')));
  // The choices stay in the browser: the setup has no copy of them.
  assert.ok(!result.files.some((file) => file.path === 'dial-wizard.json'));
  // The key file is what the user saves after the download.
  assert.deepEqual(plain(result.keys.map((item) => item.file || item.env)), ['OPENAI_UPSTREAM_KEY', 'credentials/google.json']);
});

test('the same model ID from two providers gets two deployment IDs', () => {
  const state = stateWith(['model-provider']);
  state.providers.gemini.enabled = true;
  state.providers.vertex.enabled = true;
  state.providers.gemini.models = [{ id: 'gemini-4-hydrogen', type: 'chat' }];
  state.providers.vertex.models = [{ id: 'gemini-4-hydrogen', type: 'chat' }];
  const ids = W.generate(state).models.map((model) => model.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.includes('gemini-4-hydrogen') && ids.includes('gemini-4-hydrogen-vertex'));
});

test('validation catches what would break a setup', () => {
  const noModels = stateWith(['essay-assistant']);
  noModels.ollama.models = [];
  noModels.components = ['essay-assistant'];
  const result = W.generate(noModels);
  assert.ok(result.problems.some((problem) => problem.level === 'error' && /Essay Assistant needs a chat model/.test(problem.text)));
  const ports = stateWith(['chat']);
  ports.ports = { DIAL_ADMIN_FRONTEND_PORT: 8055 };
  ports.components = ['chat', 'admin'];
  assert.ok(W.generate(ports).problems.some((problem) => problem.level === 'error' && /same port/.test(problem.text)));
  const badName = stateWith([]);
  badName.project = 'My DIAL';
  assert.ok(W.generate(badName).problems.some((problem) => problem.level === 'error' && /project name/.test(problem.text)));
});

// --- Keycloak users -----------------------------------------------------------------------------

const realmOf = (result) => JSON.parse(result.files.find((file) => file.path === 'keycloak/realm-config.json').content);
const fileOf = (result, path) => result.files.find((file) => file.path === path).content;

test('the default users and the roles to choose from are the ones realm-config.json has', () => {
  const realm = JSON.parse(readFileSync(join(ROOT, 'templates/keycloak/realm-config.json'), 'utf8'));
  assert.deepEqual(Array.from(W.DEFAULT_USERS, (user) => user.name), realm.users.map((user) => user.username));
  const defined = new Set([].concat(...Object.values(realm.roles.client).map((roles) => roles.map((role) => role.name))));
  assert.deepEqual(Array.from(W.USER_ROLES, (role) => role.id).sort(), [...defined].sort());
  const roles = Object.fromEntries(Array.from(W.defaultUsers(), (user) => [user.name, Array.from(user.roles)]));
  assert.deepEqual(roles, { dial: ['admin'], user: ['user'], 'dial-admin': ['admin', 'ConfigAdmin'] });
});

test('without added users, realm-config.json is the template as it is', () => {
  const template = readFileSync(join(ROOT, 'templates/keycloak/realm-config.json'), 'utf8');
  assert.equal(fileOf(W.generate(stateWith(['chat'])), 'keycloak/realm-config.json'), template);
});

test('an added user gets each role in every interface that defines it, and its password from .env', () => {
  const state = stateWith(['chat', 'admin']);
  state.users = [
    { name: 'alice', password: `p'w "x" $y`, roles: ['user', 'ConfigAdmin'] },
    { name: 'bob.smith', password: 'secret', roles: ['admin'] },
  ];
  const result = W.generate(state);
  assert.deepEqual(Array.from(result.problems, (problem) => problem.text).filter((text) => /user/i.test(text)), []);
  const realm = realmOf(result);
  const alice = realm.users.find((user) => user.username === 'alice');
  assert.deepEqual(alice.clientRoles, { 'dial-chat': ['user'], 'dial-admin-console': ['ConfigAdmin'], 'dial-quickapps': ['ConfigAdmin', 'user'] });
  assert.deepEqual(alice.credentials, [{ type: 'password', value: '${DIAL_USER_ALICE_PASSWORD}' }]);
  assert.deepEqual(alice.realmRoles, ['offline_access']);
  const bob = realm.users.find((user) => user.username === 'bob.smith');
  assert.deepEqual(bob.clientRoles, { 'dial-chat': ['admin'], 'dial-admin-console': ['admin'], 'dial-quickapps': ['admin'] });
  assert.equal(bob.credentials[0].value, '${DIAL_USER_BOB_SMITH_PASSWORD}');
  // The default users stay first, unchanged.
  const template = JSON.parse(readFileSync(join(ROOT, 'templates/keycloak/realm-config.json'), 'utf8'));
  assert.deepEqual(realm.users.slice(0, 3), template.users);
  // The password is in .env only, quoted, and Keycloak gets it from there.
  const env = fileOf(result, '.env');
  assert.match(env, /^DIAL_USER_ALICE_PASSWORD="p'w \\"x\\" \\\$y"$/m);
  assert.match(env, /^DIAL_USER_BOB_SMITH_PASSWORD=secret$/m);
  assert.equal(result.services.keycloak.environment.DIAL_USER_ALICE_PASSWORD, '${DIAL_USER_ALICE_PASSWORD}');
  // The setup's README lists them with their roles.
  const readme = fileOf(result, 'README.md');
  assert.match(readme, /^\| `alice` \| `p'w "x" \$y` \| user, ConfigAdmin \| /m);
  assert.match(readme, /^\| `dial-admin` \| `dial` \| admin, ConfigAdmin \| Use Chat, and manage DIAL in Admin \|$/m);
});

test('added users are checked, and each problem is said once', () => {
  const texts = (users) => {
    const state = stateWith(['chat']);
    state.users = users;
    return Array.from(W.generate(state).problems.filter((problem) => problem.level === 'error'), (problem) => problem.text);
  };
  const ok = { password: 'pw', roles: ['user'] };
  assert.deepEqual(texts([{ ...ok, name: '' }, { ...ok, name: ' ' }]), ['An added user has no name. Enter one under Users and ports, or remove the user.']);
  assert.ok(texts([{ ...ok, name: 'Alice' }])[0].startsWith('The user name "Alice" must have 3 or more characters'));
  assert.ok(texts([{ ...ok, name: 'al' }])[0].startsWith('The user name "al" must have'));
  assert.deepEqual(texts([{ ...ok, name: 'dial-admin' }]), ['"dial-admin" is a default user already. Choose another name under Users and ports.']);
  assert.deepEqual(texts([{ ...ok, name: 'alice' }, { ...ok, name: 'alice' }, { ...ok, name: 'alice' }]), ['Two added users are named "alice". Rename one under Users and ports.']);
  assert.deepEqual(texts([{ ...ok, name: 'a.b.c' }, { ...ok, name: 'a-b-c' }]), ['The users "a.b.c" and "a-b-c" would share the .env variable DIAL_USER_A_B_C_PASSWORD. Rename one under Users and ports.']);
  assert.deepEqual(texts([{ name: 'alice', password: '', roles: [] }]), [
    'The user "alice" has no password. Enter one under Users and ports.',
    'The user "alice" has no role. Choose one under Users and ports.',
  ]);
});

test('added users need Keycloak, and are kept with the choices', () => {
  const state = stateWith(['model-provider']);
  state.users = [{ name: '', password: '', roles: [] }];
  const result = W.generate(state);
  assert.ok(!result.files.some((file) => file.path.startsWith('keycloak/')));
  assert.ok(!result.problems.some((problem) => /user/.test(problem.text)));
  // Unknown roles are dropped; the order follows the catalog.
  const loaded = W.normalizeState({ users: [{ name: 'alice', password: 'pw', roles: ['ConfigAdmin', 'root', 'user'] }] });
  assert.deepEqual(JSON.parse(JSON.stringify(loaded.users)), [{ name: 'alice', password: 'pw', roles: ['user', 'ConfigAdmin'] }]);
  assert.deepEqual(JSON.parse(JSON.stringify(W.publicState(loaded).users)), [{ name: 'alice', password: 'pw', roles: ['user', 'ConfigAdmin'] }]);
});

test('the ZIP holds every file, unchanged', () => {
  const result = W.generate(stateWith(['chat', 'admin', 'agent-sample']));
  const bytes = W.zip.build(result.files.map((file) => ({ path: 'dial/' + file.path, content: file.content })));
  const listing = execFileSync('python3', ['-I', '-c', `
import io, json, sys, zipfile
archive = zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read()))
assert archive.testzip() is None
print(json.dumps({info.filename: archive.read(info).decode() for info in archive.infolist()}))
`], { input: Buffer.from(bytes) });
  const unpacked = JSON.parse(listing);
  assert.equal(Object.keys(unpacked).length, result.files.length);
  for (const file of result.files) assert.equal(unpacked['dial/' + file.path], file.content, file.path);
});

test('the importer fills ${NAME} from the environment', () => {
  const script = readFileSync(join(ROOT, 'templates/core/config-apply/apply-config.sh'), 'utf8');
  const library = script.match(/JQ_LIB='([\s\S]*?)'\n/)[1];
  const output = execFileSync('jq', ['-c', library + ' expand_env'], {
    input: JSON.stringify({ a: '${TEST_KEY}', b: ['x ${UNSET_NAME_42} y'], c: '$plain', d: 7 }),
    env: { ...process.env, TEST_KEY: 'sk-"1"\\2' },
  }).toString();
  assert.deepEqual(JSON.parse(output), { a: 'sk-"1"\\2', b: ['x ${UNSET_NAME_42} y'], c: '$plain', d: 7 });
});

test('app/templates.js is up to date', () => {
  execFileSync('python3', [join(ROOT, 'tools/bundle_templates.py'), '--check'], { stdio: 'pipe' });
});

test('host.docker.internal is mapped only for Docker Engine on Linux', () => {
  const state = stateWith(['model-provider', 'ollama', 'admin'], { ollama: { mode: 'host', models: ['qwen2.5:0.5b'], extra: [] } });
  const names = ['core', 'model-provider', 'ollama-init', 'admin-frontend'];
  for (const [os, docker] of [['mac', 'engine'], ['windows', 'engine'], ['linux', 'desktop']]) {
    const services = W.generate(Object.assign(state, { os: os, docker: docker })).services;
    for (const name of names) assert.equal(services[name].extra_hosts, undefined, `${name} on ${os} with ${docker}`);
  }
  const linux = W.generate(Object.assign(state, { os: 'linux', docker: 'engine' })).services;
  for (const name of names) {
    assert.deepEqual([...linux[name].extra_hosts], ['host.docker.internal:host-gateway'], name + ' on Docker Engine');
  }
});

test('the system is detected from the browser', () => {
  const cases = [
    ['macOS', '', 'mac'],
    ['MacIntel', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15', 'mac'],
    ['Windows', '', 'windows'],
    ['Win32', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Gecko/20100101 Firefox/140.0', 'windows'],
    ['Linux', '', 'linux'],
    ['Linux x86_64', 'Mozilla/5.0 (X11; Linux x86_64) Gecko/20100101 Firefox/140.0', 'linux'],
    ['Chrome OS', '', 'linux'],
    ['Android', 'Mozilla/5.0 (Linux; Android 15; Pixel 9)', null],
    ['iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', null],
    ['', '', null],
  ];
  for (const [platform, agent, expected] of cases) assert.equal(W.detectSystem(platform, agent), expected, platform + ' ' + agent);
  assert.equal(W.defaultState('windows').os, 'windows');
  assert.equal(W.defaultState(null).os, 'linux');
  // Setups saved before the system choice.
  assert.deepEqual([W.normalizeState({ docker: 'linux' }).os, W.normalizeState({ docker: 'linux' }).docker], ['linux', 'engine']);
  assert.equal(W.normalizeState({ os: 'mac', docker: 'linux' }).os, 'mac');
  assert.equal(W.normalizeState({ os: 'beos' }).os, 'linux');
});

test('the README gives commands for the chosen system', () => {
  const readme = (os, docker, extra) => {
    const state = stateWith(['model-provider', 'ollama', 'chat', 'admin'], Object.assign({ os: os, docker: docker || 'engine' }, extra || {}));
    state.providers.anthropic.enabled = true;
    return W.generate(state).files.find((file) => file.path === 'README.md').content;
  };
  const windows = readme('windows');
  assert.match(windows, /```powershell\nInvoke-RestMethod http:\/\/localhost:8059\/openai\/models/);
  assert.match(windows, /^\$env:ANTHROPIC_BASE_URL = "http:\/\/localhost:8059\/anthropic"$/m);
  assert.match(windows, /^Remove-Item -Recurse -Force core-data, logs$/m);
  assert.match(windows, /^  Remove-Item core-data\\core-config-apply\.json$/m);
  assert.match(windows, /\.wslconfig/);
  assert.match(windows, /drivers\\etc\\hosts/);
  assert.doesNotMatch(windows, /^(export|unset|curl|rm) /m);
  assert.doesNotMatch(windows, /Rosetta/);

  const mac = readme('mac');
  assert.match(mac, /^export ANTHROPIC_API_KEY="dial_api_key"$/m);
  assert.match(mac, /^rm -rf core-data logs$/m);
  assert.match(mac, /Rosetta/);
  assert.match(mac, /`\/etc\/hosts`/);
  assert.doesNotMatch(mac, /Invoke-RestMethod|\$env:|sudo/);

  // Docker Engine writes core-data/ as root.
  const engine = readme('linux', 'engine', { ollama: { mode: 'host', models: ['qwen2.5:0.5b'], extra: [] } });
  assert.match(engine, /^sudo rm -rf core-data logs$/m);
  assert.match(engine, /OLLAMA_HOST=0\.0\.0\.0/);
  assert.match(engine, /docker\.sock/);
  const desktop = readme('linux', 'desktop', { ollama: { mode: 'host', models: ['qwen2.5:0.5b'], extra: [] } });
  assert.match(desktop, /^rm -rf core-data logs$/m);
  assert.doesNotMatch(desktop, /OLLAMA_HOST|sudo|Rosetta/);

  // The Quick Apps editor signs in only inside Chat: no link to its own address, which says
  // "Log-in isn't available".
  const quick = W.generate(stateWith(['model-provider', 'ollama', 'quick-apps']));
  const editor = quick.urls.find(([label]) => label === 'Quick Apps editor');
  assert.deepEqual(Array.from(editor), ['Quick Apps editor', null, 'In Chat: Catalog, Create, Quick App 2.0']);
  const quickReadme = quick.files.find((file) => file.path === 'README.md').content;
  assert.match(quickReadme, /^\| Quick Apps editor \| In Chat: Catalog, Create, Quick App 2\.0 \|$/m);
  assert.doesNotMatch(quickReadme, /<http:\/\/localhost:8057>/);

  // Scheduled tasks need a one-time consent and an offline sign-in; the README says how, only with
  // Scheduler.
  const scheduler = (os) => readme(os, 'engine', { components: ['model-provider', 'ollama', 'chat', 'scheduler'] });
  assert.match(scheduler('mac'), /^   curl --fail -X POST http:\/\/localhost:8059\/v1\/applications\/public\/dial_scheduler\/external-services\/dial-native\/consent \\\n {5}-H "api-key: dial_admin_api_key"$/m);
  assert.match(scheduler('windows'), /^   Invoke-RestMethod http:\/\/localhost:8059\/v1\/applications\/public\/dial_scheduler\/external-services\/dial-native\/consent -Method Post `$/m);
  assert.match(scheduler('mac'), /click \*\*Log in\*\* in the \*\*Log in required\*\* notice/);
  assert.doesNotMatch(mac, /Scheduled tasks|dial_scheduler/);

  for (const os of ['mac', 'windows', 'linux']) {
    const text = readme(os);
    assert.doesNotMatch(text, /undefined|NaN|downloads about/, os);
    const keyed = stateWith(['model-provider', 'keycloak'], { os: os });
    keyed.providers.openai.enabled = true;
    const keyedFiles = W.generate(keyed).files;
    const env = keyedFiles.find((file) => file.path === '.env').content;
    assert.match(env, os === 'windows' ? /Get-Random/ : /openssl rand -hex 32/, os);
    // The README says to add the key before the first start; chmod does not exist on Windows.
    const keyedReadme = keyedFiles.find((file) => file.path === 'README.md').content;
    assert.match(keyedReadme, /^2\. Add your keys\. The wizard never asks for them:\n\n {3}- `OPENAI_UPSTREAM_KEY` in `\.env`, at its top: your OpenAI API key\.$/m, os);
    assert.match(keyedReadme, /^3\. In (Terminal|PowerShell|a terminal), in this folder, run:/m, os);
    if (os === 'windows') assert.doesNotMatch(keyedReadme, /chmod/);
    else assert.match(keyedReadme, /`chmod 600 \.env`/, os);
  }
});

test('the README says how to check each provider model, and how the importer works', () => {
  const state = stateWith(['model-provider', 'ollama'], { os: 'mac' });
  state.providers.anthropic.enabled = true;
  state.providers.openai.enabled = true;
  state.providers.openai.models = [{ id: 'gpt-6-luna', type: 'chat' }, { id: 'text-embedding-3-small', type: 'embedding' }];
  const readme = W.generate(state).files.find((file) => file.path === 'README.md').content;
  const check = readme.slice(readme.indexOf('## Check your models'), readme.indexOf('## How the models get into Core'));
  assert.match(check, /curl http:\/\/localhost:8059\/openai\/deployments\/claude-sonnet-5-5\/chat\/completions/);
  assert.match(check, /curl http:\/\/localhost:8059\/openai\/deployments\/text-embedding-3-small\/embeddings/);
  // Ollama's models need no key: the README's API example covers them.
  assert.doesNotMatch(check, /ollama-/);
  assert.match(readme, /`core-config-apply` is a one-shot service: the shell script `core\/config-apply\/apply-config\.sh`/);
  assert.match(readme, /Only the\nmodels whose key changed in `\.env` are applied again/);
  assert.match(readme, /\| `required variable … is missing a value` \|/);
  assert.match(readme, /- \*\*Provider keys\*\*: change them in `\.env`, then run `docker compose up --wait`\./);
  // Without provider models, there is nothing to check, and no key to add.
  const local = W.generate(stateWith(['model-provider', 'ollama'])).files.find((file) => file.path === 'README.md').content;
  assert.doesNotMatch(local, /## Check your models|Add your keys|missing a value/);
});

test('memory counts about 2 GB for Core and Model Provider, and no downloads', () => {
  const state = stateWith(['model-provider'], { ollama: { mode: 'docker', models: [], extra: [] } });
  const result = W.generate(state);
  assert.deepEqual(Object.keys(result.estimate).sort(), ['dockerMemoryGb', 'memoryGb']);
  assert.ok(result.estimate.memoryGb >= 2 && result.estimate.memoryGb < 2.2, String(result.estimate.memoryGb));
  assert.equal(result.estimate.dockerMemoryGb, 4);
  // Ollama's models count when they run in Docker only.
  const docker = W.generate(stateWith(['model-provider', 'ollama'])).estimate.memoryGb;
  const host = W.generate(stateWith(['model-provider', 'ollama'], { ollama: { mode: 'host', models: ['qwen2.5:0.5b', 'all-minilm', 'llava'], extra: [] } })).estimate.memoryGb;
  assert.ok(docker - host > 5, `${docker} ${host}`);
});

function configOf(state) {
  return JSON.parse(W.generate(state).files.find((file) => file.path === 'core/config.json').content);
}

test('models follow Core interfaces routing, as in the models sample', () => {
  const state = stateWith(['model-provider', 'ollama', 'chat']);
  for (const id of ['openai', 'anthropic', 'gemini', 'fireworks', 'bedrock', 'vertex', 'openai-compatible']) state.providers[id].enabled = true;
  state.providers.vertex.models.push({ id: 'claude-sonnet-5-5@default', type: 'chat' });
  state.providers.openai.models.push({ id: 'text-embedding-3-small', type: 'embedding' });
  state.providers['openai-compatible'].values.url = 'http://host.docker.internal:1234/v1';
  state.providers['openai-compatible'].models = [{ id: 'local', type: 'chat' }];
  const config = configOf(state);

  // One translator, used by every chat model that serves no Anthropic Messages API itself.
  assert.deepEqual(Object.keys(config.translators), ['anthropicMessagesToOpenaiChatCompletions']);
  assert.equal(config.translators.anthropicMessagesToOpenaiChatCompletions.baseUrl, 'http://model-provider:5000/compat/openai/openaiChatCompletions');
  for (const [id, model] of Object.entries(config.models)) {
    assert.ok(model.baseUrl.startsWith('http://model-provider:5000/compat/'), id + ' baseUrl');
    assert.equal(model.endpoint, undefined, id + ' uses interfaces, not endpoint');
    if (model.type !== 'chat') continue;
    const messages = model.interfaces.anthropicMessages;
    if (/claude|accounts\/fireworks/.test(model.overrideName)) assert.deepEqual({ ...messages }, { mode: 'passthrough' }, id);
    else assert.equal(messages.translator, 'anthropicMessagesToOpenaiChatCompletions', id);
  }

  // Upstreams name the provider's root, and Core appends each API's path. OpenAI's Chat
  // Completions go to the Responses API, which Model Provider converts them to.
  assert.deepEqual(JSON.parse(JSON.stringify(config.models['gpt-6-luna'].upstreams)), [{
    id: 'openai', baseUrl: 'https://api.openai.com', key: '${OPENAI_UPSTREAM_KEY}',
    interfaces: { openaiChatCompletions: { endpoint: 'https://api.openai.com/v1/responses' }, openaiResponses: {} },
  }]);
  assert.deepEqual(Object.keys(config.models['gpt-6-luna'].interfaces), ['openaiChatCompletions', 'openaiResponses', 'anthropicMessages']);
  assert.deepEqual(JSON.parse(JSON.stringify(config.models['text-embedding-3-small'].upstreams)), [{ id: 'openai', baseUrl: 'https://api.openai.com', key: '${OPENAI_UPSTREAM_KEY}', interfaces: { openaiEmbeddings: {} } }]);
  assert.equal(config.models['ollama-qwen2.5'].upstreams[0].baseUrl, 'http://ollama:11434');
  assert.equal(config.models['text-embedding-3-small'].embeddingDimensions, 1536);
  assert.equal(config.models.local.upstreams[0].baseUrl, 'http://host.docker.internal:1234');

  // Gemini API keys go through the Vertex AI adapter, which serves Gemini 4 as the newest Gemini
  // it knows; Bedrock and Vertex AI keep their own names.
  assert.equal(config.models['gemini-4-hydrogen'].baseUrl, 'http://model-provider:5000/compat/vertexai');
  assert.deepEqual(JSON.parse(JSON.stringify(config.models['gemini-4-hydrogen'].upstreams[0])), { id: 'gemini', key: '${GEMINI_UPSTREAM_KEY}', extraData: { compatible_model_id: 'gemini-3.8-flash' } });
  assert.equal(config.models['anthropic.claude-sonnet-5-5'].overrideName, 'us.anthropic.claude-sonnet-5-5');
  assert.equal(config.models['anthropic.claude-sonnet-5-5'].upstreams, undefined);
  assert.equal(config.models['claude-sonnet-5-5-vertex'].overrideName, 'claude-sonnet-5-5@default');
  assert.equal(config.models['claude-sonnet-5-5'].defaults.max_tokens, 4096);

  // Icons from Themes, which runs with Chat.
  assert.equal(config.models['claude-sonnet-5-5'].iconUrl, 'http://localhost:8063/anthropic.svg');
  assert.equal(config.models['ollama-qwen2.5'].iconUrl, undefined);
});

test('models have no icons when Themes does not run, and no translator without chat models', () => {
  const state = stateWith(['model-provider']);
  state.providers.openai.enabled = true;
  assert.equal(configOf(state).models['gpt-6-luna'].iconUrl, undefined);
  const embeddings = stateWith(['model-provider', 'ollama'], { ollama: { mode: 'docker', models: ['all-minilm'], extra: [] } });
  assert.equal(configOf(embeddings).translators, undefined);
});

test('an empty optional key becomes a placeholder the adapter accepts', () => {
  const state = stateWith(['model-provider']);
  state.providers['openai-compatible'].enabled = true;
  state.providers['openai-compatible'].values.url = 'http://server:8000/v1';
  state.providers['openai-compatible'].models = [{ id: 'm', type: 'chat' }];
  const result = W.generate(state);
  assert.match(result.files.find((file) => file.path === '.env').content, /^OPENAI_COMPATIBLE_UPSTREAM_KEY=none$/m);
  assert.equal(result.services['core-config-apply'].environment.OPENAI_COMPATIBLE_UPSTREAM_KEY, '${OPENAI_COMPATIBLE_UPSTREAM_KEY:-none}');
  // Optional: nothing to add after the download.
  assert.equal(result.keys.length, 0);
});

test('a model added by ID can say that it calls tools and reads pictures', () => {
  const state = stateWith(['model-provider']);
  const server = state.providers['openai-compatible'];
  server.enabled = true;
  server.values.url = 'http://server:8000/v1';
  // A server's models claim neither, unless the user says so.
  server.models = [{ id: 'plain', type: 'chat' }, { id: 'smart', type: 'chat', tools: true, vision: true }];
  state.providers.anthropic.enabled = true;
  state.providers.anthropic.models = [{ id: 'claude-next', type: 'chat', vision: false }];
  const result = W.generate(state);
  const byId = Object.fromEntries(result.models.map((model) => [model.id, model]));
  assert.deepEqual([byId.plain.tools, byId.plain.vision], [false, false]);
  assert.deepEqual([byId.smart.tools, byId.smart.vision], [true, true]);
  assert.equal(byId.smart.entry.features.toolsSupported, true);
  assert.deepEqual(plain(byId.smart.entry.inputAttachmentTypes), ['image/png', 'image/jpeg']);
  // A provider's own default holds until the user says otherwise: Claude calls tools.
  assert.deepEqual([byId['claude-next'].tools, byId['claude-next'].vision], [true, false]);
  // The choice is kept in the saved state.
  const saved = W.publicState(state);
  assert.deepEqual(JSON.parse(JSON.stringify(saved.providers['openai-compatible'].models[1])), { id: 'smart', type: 'chat', tools: true, vision: true });
});

// ------------------------------------------------------------------------------------------------
// Features, and the providers that need more than a root URL
// ------------------------------------------------------------------------------------------------

const FEATURE_NAMES = new Set(['systemPromptSupported', 'toolsSupported', 'seedSupported', 'urlAttachmentsSupported',
  'folderAttachmentsSupported', 'accessibleByPerRequestKey', 'contentPartsSupported', 'maxTokensSupported',
  'maxCompletionTokensSupported', 'customTemperatureSupported', 'cacheSupported', 'autoCachingSupported',
  'parallelToolCallsSupported', 'assistantAttachmentsInRequestSupported', 'reasoningEfforts']);

test('every model lists only the Core features that are true for it', () => {
  const state = everyModelState();
  state.providers.vertex.values.VERTEXAI_PROJECT_ID = 'p';
  const config = configOf(state);
  for (const [id, model] of Object.entries(config.models)) {
    if (/-with-interceptor$/.test(id)) continue;
    assert.ok(model.features, id + ' has features');
    for (const [name, value] of Object.entries(model.features)) {
      assert.ok(FEATURE_NAMES.has(name), id + ': ' + name + ' is a Core feature, in camel case');
      if (name === 'reasoningEfforts') assert.ok(Array.isArray(value) && value.length, id + ': efforts listed');
      else assert.equal(value, true, id + ': ' + name);
    }
    if (model.type === 'embedding') assert.deepEqual(model.features, { accessibleByPerRequestKey: true }, id);
    else assert.ok(model.features.systemPromptSupported && model.features.accessibleByPerRequestKey && model.features.maxTokensSupported, id);
  }
  const features = (id) => JSON.parse(JSON.stringify(config.models[id].features));
  // GPT-6 through the Responses API: no seed, no custom temperature.
  assert.deepEqual(features('gpt-6.1-terra'), {
    systemPromptSupported: true, toolsSupported: true, urlAttachmentsSupported: true, accessibleByPerRequestKey: true,
    contentPartsSupported: true, maxTokensSupported: true, maxCompletionTokensSupported: true, autoCachingSupported: true,
    parallelToolCallsSupported: true, reasoningEfforts: ['none', 'low', 'medium', 'high', 'xhigh', 'max'],
  });
  assert.deepEqual(features('gpt-6.1-sol').reasoningEfforts, ['low', 'medium', 'high', 'xhigh', 'max']);
  // Claude: cache breakpoints everywhere, automatic caching on the Anthropic API, no temperature.
  assert.deepEqual(features('claude-sonnet-5-5'), {
    systemPromptSupported: true, toolsSupported: true, urlAttachmentsSupported: true, accessibleByPerRequestKey: true,
    contentPartsSupported: true, maxTokensSupported: true, cacheSupported: true, autoCachingSupported: true,
    reasoningEfforts: ['low', 'medium', 'high', 'xhigh', 'max'],
  });
  assert.equal(features('anthropic.claude-sonnet-5-5').autoCachingSupported, undefined);
  assert.equal(features('anthropic.claude-sonnet-5-5').cacheSupported, true);
  assert.equal(features('claude-sonnet-5-5-vertex').cacheSupported, true);
  // Gemini: seed and temperature, implicit caching.
  assert.deepEqual(features('gemini-4-carbon'), {
    systemPromptSupported: true, toolsSupported: true, seedSupported: true, urlAttachmentsSupported: true,
    accessibleByPerRequestKey: true, contentPartsSupported: true, maxTokensSupported: true, customTemperatureSupported: true,
    autoCachingSupported: true, reasoningEfforts: ['low', 'medium', 'high'],
  });
  // Fireworks: everything Chat Completions offers; pictures only where the model reads them.
  assert.equal(features('glm-5.3').urlAttachmentsSupported, undefined);
  assert.equal(features('glm-5.3-flash').urlAttachmentsSupported, true);
  assert.equal(features('glm-5.3').parallelToolCallsSupported, true);
  assert.equal(features('glm-5.3').maxCompletionTokensSupported, true);
  // Without tools, no parallel tool calls; a server the wizard does not know claims only the basics.
  assert.equal(features('ollama-llava-vision').toolsSupported, undefined);
  assert.deepEqual(features('qwen3-8b'), { systemPromptSupported: true, accessibleByPerRequestKey: true, maxTokensSupported: true });
  assert.deepEqual(features('amazon.nova-pro-v1-0'), {
    systemPromptSupported: true, toolsSupported: true, accessibleByPerRequestKey: true, contentPartsSupported: true,
    maxTokensSupported: true, customTemperatureSupported: true,
  });
  // Descriptions come from the catalog.
  assert.match(config.models['gpt-6-luna'].description, /most efficient model/);
  assert.match(config.models['gemini-embedding-2'].description, /multimodal embedding model/);
});

test('Fireworks AI serves all three APIs itself, without a translator', () => {
  const state = stateWith(['model-provider']);
  state.providers.fireworks.enabled = true;
  state.providers.fireworks.models = W.PROVIDERS.find((provider) => provider.id === 'fireworks').models.map((model) => ({ id: model.id, type: model.type }));
  state.providers.fireworks.models.push({ id: 'accounts/fireworks/models/qwen3-embedding-8b', type: 'embedding' });
  const result = W.generate(state);
  const config = JSON.parse(result.files.find((file) => file.path === 'core/config.json').content);
  // Fireworks writes a version's dot as "p", and its account path is not part of the name.
  assert.deepEqual(Object.keys(config.models).sort(), ['deepseek-v4.1-flash-1017', 'glm-5.3', 'glm-5.3-flash', 'qwen3-embedding-8b']);
  assert.equal(config.translators, undefined);
  const glm = config.models['glm-5.3'];
  assert.equal(glm.overrideName, 'accounts/fireworks/models/glm-5p3');
  assert.equal(glm.baseUrl, 'http://model-provider:5000/compat/openai');
  assert.deepEqual(JSON.parse(JSON.stringify(glm.interfaces)), {
    openaiChatCompletions: { mode: 'passthrough' }, openaiResponses: { mode: 'passthrough' }, anthropicMessages: { mode: 'passthrough' },
  });
  assert.deepEqual(JSON.parse(JSON.stringify(glm.upstreams)), [{
    id: 'fireworks', baseUrl: 'https://api.fireworks.ai/inference', key: '${FIREWORKS_UPSTREAM_KEY}',
    interfaces: { openaiChatCompletions: {}, openaiResponses: {}, anthropicMessages: {} },
  }]);
  assert.deepEqual(glm.features.reasoningEfforts, ['low', 'medium', 'high']);
  assert.deepEqual(config.models['glm-5.3-flash'].inputAttachmentTypes, ['image/png', 'image/jpeg']);
  assert.equal(glm.inputAttachmentTypes, undefined);
  assert.equal(glm.iconUrl, undefined);
  assert.deepEqual(Object.keys(config.models['qwen3-embedding-8b'].upstreams[0].interfaces), ['openaiEmbeddings']);
  // The key reaches the importer from .env, where the user adds it.
  assert.equal(result.services['core-config-apply'].environment.FIREWORKS_UPSTREAM_KEY, '${FIREWORKS_UPSTREAM_KEY:?add your Fireworks AI API key to .env}');
  assert.match(result.files.find((file) => file.path === '.env').content, /^FIREWORKS_UPSTREAM_KEY=$/m);
});

test('Gemini 4 is served as the newest Gemini that Model Provider knows', () => {
  assert.equal(W.geminiReference('gemini-4-neon'), 'gemini-3.8-flash');
  assert.equal(W.geminiReference('gemini-12-pro'), 'gemini-3.8-flash');
  assert.equal(W.geminiReference('gemini-3.8-flash'), null);
  assert.equal(W.geminiReference('gemini-embedding-2'), null);
  const state = stateWith(['model-provider']);
  state.providers.vertex.enabled = true;
  state.providers.vertex.models = W.PROVIDERS.find((provider) => provider.id === 'vertex').models.map((model) => ({ id: model.id, type: model.type }));
  state.providers.vertex.models.push({ id: 'gemini-3.5-flash', type: 'chat' });
  const config = configOf(state);
  // Vertex AI's credentials stay in Model Provider: the upstream only names the reference model.
  assert.deepEqual(JSON.parse(JSON.stringify(config.models['gemini-4-neon'].upstreams)), [{ id: 'vertex', extraData: { compatible_model_id: 'gemini-3.8-flash' } }]);
  assert.equal(config.models['gemini-3.5-flash'].upstreams, undefined);
  assert.equal(config.models['claude-sonnet-5-5'].upstreams, undefined);
  assert.equal(config.models['gemini-embedding-2'].upstreams, undefined);
  assert.equal(config.models['gemini-embedding-2'].embeddingDimensions, 3072);
});

test('Azure AI Foundry is a kind of OpenAI-compatible server', () => {
  const state = stateWith(['model-provider']);
  const settings = state.providers['openai-compatible'];
  settings.enabled = true;
  settings.values.kind = 'azure';
  settings.values.url = 'https://my-resource.services.ai.azure.com/openai/v1/';
  const foundry = W.withKind(W.PROVIDERS.find((provider) => provider.id === 'openai-compatible'), settings);
  assert.equal(foundry.title, 'Azure AI Foundry');
  settings.models = foundry.models.map((model) => ({ id: model.id, type: model.type })).concat([{ id: 'grok-4.7', type: 'chat' }]);
  state.providers.openai.enabled = true;
  state.providers.openai.models = [{ id: 'gpt-6-luna', type: 'chat' }];
  const result = W.generate(state);
  const config = JSON.parse(result.files.find((file) => file.path === 'core/config.json').content);
  // The same model on OpenAI and on Foundry gets two deployment IDs.
  assert.ok(config.models['gpt-6-luna'] && config.models['gpt-6-luna-azure']);
  const root = 'https://my-resource.services.ai.azure.com/openai';
  // GPT models answer Chat Completions through the Responses API, and read pictures.
  const gpt = config.models['gpt-6.1-terra'];
  assert.equal(gpt.overrideName, 'gpt-6.1-terra');
  assert.equal(gpt.provider, 'Microsoft Azure');
  assert.deepEqual(JSON.parse(JSON.stringify(gpt.upstreams)), [{
    id: 'azure', baseUrl: root, key: '${OPENAI_COMPATIBLE_UPSTREAM_KEY}',
    interfaces: { openaiChatCompletions: { endpoint: root + '/v1/responses' }, openaiResponses: {} },
  }]);
  assert.deepEqual(gpt.inputAttachmentTypes, ['image/png', 'image/jpeg']);
  assert.equal(gpt.features.toolsSupported, true);
  assert.deepEqual(gpt.features.reasoningEfforts, ['none', 'low', 'medium', 'high', 'xhigh', 'max']);
  // Other models through Chat Completions, with tools; one added by ID too.
  for (const id of ['DeepSeek-V4-Pro', 'grok-4.7']) {
    assert.deepEqual(JSON.parse(JSON.stringify(config.models[id].upstreams[0].interfaces)), { openaiChatCompletions: {} }, id);
    assert.deepEqual(JSON.parse(JSON.stringify(config.models[id].features)), {
      systemPromptSupported: true, toolsSupported: true, accessibleByPerRequestKey: true, contentPartsSupported: true, maxTokensSupported: true,
    }, id);
  }
  assert.deepEqual(JSON.parse(JSON.stringify(config.models['text-embedding-3-small'].upstreams[0].interfaces)), { openaiEmbeddings: {} });
  assert.ok(result.models.some((model) => model.id === 'gpt-6.1-terra' && model.providerTitle === 'Azure AI Foundry'));
  // Its key is required: no placeholder hides it, and Compose asks for it by Foundry's name.
  assert.ok(result.keys.some((item) => item.env === 'OPENAI_COMPATIBLE_UPSTREAM_KEY' && item.label === 'Azure AI Foundry API key'));
  assert.equal(result.services['core-config-apply'].environment.OPENAI_COMPATIBLE_UPSTREAM_KEY, '${OPENAI_COMPATIBLE_UPSTREAM_KEY:?add your Azure AI Foundry API key to .env}');
  // A URL without /openai/v1 is a warning.
  settings.values.url = 'https://my-resource.services.ai.azure.com';
  assert.ok(W.generate(state).problems.some((problem) => /ends in \/openai\/v1/.test(problem.text)));
  // The kind is kept in saved state; an unknown one falls back to the first.
  const saved = W.normalizeState(JSON.parse(JSON.stringify(W.publicState(state))));
  assert.equal(saved.providers['openai-compatible'].values.kind, 'azure');
  saved.providers['openai-compatible'].values.kind = 'mainframe';
  assert.equal(W.normalizeState(saved).providers['openai-compatible'].values.kind, 'server');
  assert.equal(W.defaultState('mac').providers['openai-compatible'].values.kind, 'server');
});

// ------------------------------------------------------------------------------------------------
// Model types: the user never chooses chat or embeddings
// ------------------------------------------------------------------------------------------------

test('the type of a model is told by its ID', () => {
  const types = {
    // The models the wizard lists, and those of models.json.
    'gpt-5.4-mini': 'chat', 'gpt-6-astra': 'chat', 'gpt-6.1-terra': 'chat', 'text-embedding-3-small': 'embedding',
    'claude-sonnet-5-5': 'chat', 'us.anthropic.claude-haiku-5-5': 'chat', 'gemini-3.5-flash': 'chat', 'gemini-4-neon': 'chat',
    'gemini-embedding-2': 'embedding', 'DeepSeek-V4-Pro': 'chat', 'accounts/fireworks/models/deepseek-v4p1-flash-1017': 'chat',
    'accounts/fireworks/models/glm-5p3': 'chat', 'qwen2.5:0.5b': 'chat', 'all-minilm': 'embedding', 'llava': 'chat',
    // Others tell by name.
    'text-embedding-3-large': 'embedding', 'text-embedding-ada-002': 'embedding', 'amazon.titan-embed-text-v2:0': 'embedding',
    'cohere.embed-multilingual-v3': 'embedding', 'nomic-embed-text': 'embedding', 'mxbai-embed-large:latest': 'embedding',
    'bge-m3': 'embedding', 'BAAI/bge-large-en-v1.5': 'embedding', 'multilingual-e5-large': 'embedding', 'gte-large': 'embedding',
    'all-MiniLM-L6-v2': 'embedding', 'voyage-3-large': 'embedding', 'accounts/fireworks/models/qwen3-embedding-8b': 'embedding',
    'gpt-4o': 'chat', 'o3-mini': 'chat', 'llama3.1:8b': 'chat', 'mistral:7b': 'chat', 'deepseek-r1:7b': 'chat',
    'gemma3n:e2b': 'chat', 'qwen3-8b': 'chat', 'claude-haiku-5-5': 'chat', 'anthropic.claude-sonnet-5-5': 'chat',
    // Nothing to tell by: chat.
    'my-model': 'chat', '': 'chat',
  };
  for (const [id, type] of Object.entries(types)) assert.equal(W.inferModelType(id), type, id || '(empty)');
  // Every model the wizard lists, in every kind of provider, is known with its own type.
  for (const provider of W.PROVIDERS) {
    for (const model of provider.models.concat(...(provider.kinds || []).map((kind) => kind.models || []))) {
      assert.equal(W.inferModelType(model.id), model.type, provider.id + ' ' + model.id);
    }
  }
  for (const model of W.OLLAMA_MODELS) assert.equal(W.inferModelType(model.tag), model.type, model.tag);
});

test('each problem is said once, names only what runs, and says where to fix it', () => {
  // Array.from: the wizard runs in its own VM realm, and deepEqual compares prototypes.
  const texts = (state) => Array.from(W.generate(state).problems, (problem) => problem.text);
  // Ollama on with no model: one warning, not also "No models yet".
  let state = stateWith(['model-provider', 'ollama']);
  state.ollama.models = [];
  assert.deepEqual(texts(state), ['Local models (Ollama) is on, but none of its models is chosen. Choose one under Models, or turn Ollama off.']);
  state.components = ['model-provider'];
  assert.deepEqual(texts(state), ['No models yet: choose Ollama models, or turn on a provider, under Models.']);
  // The tools warning names the components that are on, and nothing else.
  for (const [components, named] of [[['agent-sample'], 'AI Agent Sample needs'], [['quick-apps'], 'Quick Apps needs'], [['quick-apps', 'agent-sample'], 'Quick Apps and AI Agent Sample need']]) {
    state = stateWith(['model-provider'].concat(components));
    state.ollama.models = [];
    state.providers['openai-compatible'].enabled = true;
    state.providers['openai-compatible'].values.url = 'http://server:8000/v1';
    state.providers['openai-compatible'].models = [{ id: 'm', type: 'chat' }];
    const tools = texts(state).filter((text) => /call tools/.test(text));
    assert.equal(tools.length, 1, components.join('+'));
    assert.ok(tools[0].startsWith(named + ' a model that can call tools'), tools[0]);
  }
  // Lists read "A, B and C".
  state = stateWith(['model-provider', 'quick-apps', 'essay-assistant', 'agent-sample']);
  state.ollama.models = [];
  assert.ok(texts(state).includes('Quick Apps, Essay Assistant and AI Agent Sample need a chat model. Choose one under Models.'), texts(state).join(' | '));
  // A provider on without models has its own warning, so "No models yet" is not said too. Errors
  // come first.
  state = stateWith(['model-provider', 'essay-assistant']);
  state.ollama.models = [];
  state.providers.openai.enabled = true;
  state.providers.openai.models = [];
  const problems = W.generate(state).problems;
  assert.ok(!problems.some((problem) => /No models yet/.test(problem.text)));
  assert.ok(problems.some((problem) => problem.text === 'OpenAI is turned on, but has no models.'));
  assert.equal(problems[0].level, 'error');
  assert.ok(problems.findIndex((problem) => problem.level === 'warning') > problems.findLastIndex((problem) => problem.level === 'error'));
  // A provider is named by its title everywhere.
  state = stateWith(['model-provider']);
  state.providers.vertex.enabled = true;
  assert.ok(texts(state).filter((text) => /Vertex/.test(text)).every((text) => text.startsWith('Google Vertex AI: ')), texts(state).join(' | '));
});

test('Evaluation without an embedding model names the one to choose', () => {
  const state = stateWith(['model-provider', 'evaluation']);
  state.components = ['model-provider', 'evaluation'];
  state.providers.openai.enabled = true;
  const error = () => W.generate(state).problems.find((problem) => /Evaluation needs an embedding/.test(problem.text));
  assert.match(error().text, /Choose text-embedding-3-small under OpenAI\./);
  assert.equal(error().level, 'error');
  state.providers.openai.models.push({ id: 'text-embedding-3-small', type: 'embedding' });
  assert.equal(error(), undefined);
  // With Ollama, its small embedding model comes first.
  state.components.push('ollama');
  state.ollama.models = ['qwen2.5:0.5b'];
  state.providers.openai.models = [{ id: 'gpt-6-luna', type: 'chat' }];
  assert.match(error().text, /Choose all-minilm under Local models \(Ollama\), or text-embedding-3-small under OpenAI\./);
});

test('a model added by ID gets its type from the ID, in every provider', () => {
  const state = stateWith(['model-provider']);
  state.components = ['model-provider'];
  state.ollama.models = [];
  state.providers.openai.enabled = true;
  state.providers['openai-compatible'].enabled = true;
  state.providers['openai-compatible'].values.url = 'http://host.docker.internal:1234/v1';
  // Saved without a type, as a hand-written state file can be: the ID tells.
  state.providers.openai.models = [{ id: 'gpt-5.5' }, { id: 'text-embedding-3-large' }];
  state.providers['openai-compatible'].models = [{ id: 'qwen3-8b' }, { id: 'bge-m3' }, { id: 'nomic-embed-text', type: 'chat' }];
  const result = W.generate(state);
  const byId = Object.fromEntries(result.models.map((model) => [model.id, model]));
  assert.equal(byId['gpt-5.5'].type, 'chat');
  assert.equal(byId['text-embedding-3-large'].type, 'embedding');
  assert.deepEqual(Object.keys(byId['text-embedding-3-large'].entry.interfaces), ['openaiEmbeddings']);
  assert.equal(byId['qwen3-8b'].type, 'chat');
  assert.equal(byId['bge-m3'].type, 'embedding');
  // A saved type is kept.
  assert.equal(byId['nomic-embed-text'].type, 'chat');
  assert.deepEqual(result.defaults.chat && result.defaults.embedding, 'text-embedding-3-large');
});

test('an Ollama tag added by hand is an embedding model when its name says so', () => {
  const state = stateWith(['model-provider', 'ollama']);
  state.ollama.models = ['qwen2.5:0.5b'];
  state.ollama.extra = ['nomic-embed-text', 'mistral:7b'];
  const result = W.generate(state);
  const byId = Object.fromEntries(result.models.map((model) => [model.id, model]));
  assert.equal(byId['ollama-nomic-embed-text'].type, 'embedding');
  assert.deepEqual(Object.keys(byId['ollama-nomic-embed-text'].entry.interfaces), ['openaiEmbeddings']);
  assert.equal(byId['ollama-mistral-7b'].type, 'chat');
  assert.match(byId['ollama-nomic-embed-text'].entry.description, /embedding model/);
  const env = result.files.find((file) => file.path === '.env').content;
  assert.match(env, /^OLLAMA_MODELS='qwen2.5:0.5b nomic-embed-text mistral:7b'$/m);
});

// ------------------------------------------------------------------------------------------------
// The default model: from Ollama or any other provider, for Chat and for the applications
// ------------------------------------------------------------------------------------------------

// Every provider on, with its suggested models and placeholder credentials, and every component
// that uses the default model.
function everyModelState(extra) {
  const state = W.defaultState('mac');
  state.components = ['chat', 'quick-apps', 'essay-assistant', 'agent-sample', 'interceptor-sample', 'evaluation', 'ollama'];
  state.ollama.models = ['qwen2.5:0.5b', 'llama3.2:1b', 'all-minilm', 'llava'];
  for (const provider of W.PROVIDERS) {
    state.providers[provider.id].enabled = true;
    state.providers[provider.id].models = provider.models.map((model) => ({ id: model.id, type: model.type }));
  }
  state.providers['openai-compatible'].values.url = 'http://host.docker.internal:1234/v1';
  state.providers['openai-compatible'].models = [{ id: 'qwen3-8b', type: 'chat' }];
  return Object.assign(state, extra || {});
}

function envOf(result) {
  const text = result.files.find((file) => file.path === '.env').content;
  const values = {};
  const commented = new Set();
  for (const line of text.split('\n')) {
    const match = line.match(/^(# )?([A-Z][A-Z0-9_]*)=(.*)$/);
    if (!match) continue;
    values[match[2]] = match[3].replace(/^'(.*)'$/, '$1');
    if (match[1]) commented.add(match[2]);
  }
  return { values, commented };
}

test('every chat model, from any provider, can be the default for Chat and the applications', () => {
  const all = W.generate(everyModelState());
  const chatModels = all.models.filter((model) => model.type === 'chat');
  const providers = new Set(chatModels.map((model) => model.provider));
  // Ollama and every other provider are among them.
  for (const id of ['ollama', 'openai', 'anthropic', 'gemini', 'fireworks', 'bedrock', 'vertex', 'openai-compatible']) assert.ok(providers.has(id), id);
  for (const model of chatModels) {
    const state = everyModelState();
    state.defaults.chat = model.id;
    const result = W.generate(state);
    const label = 'default ' + model.id;
    assert.equal(result.defaults.chat, model.id, label);
    const { values, commented } = envOf(result);
    assert.equal(values.DEFAULT_DEPLOYMENT, model.id, label);
    assert.ok(!commented.has('DEFAULT_DEPLOYMENT'), label);
    const config = JSON.parse(result.files.find((file) => file.path === 'core/config.json').content);
    assert.ok(config.models[model.id], label + ' is registered in Core');
    assert.equal(config.models[model.id].type, 'chat', label);
    // Chat, Quick Apps and the Essay Assistant read DEFAULT_DEPLOYMENT.
    const services = result.services;
    const ref = '${DEFAULT_DEPLOYMENT:-' + model.id + '}';
    assert.equal(services.chat.environment.DEFAULT_DEPLOYMENT, ref, label);
    // Chat opens a new chat with it only when it is pinned.
    assert.equal(services.chat.environment.DEFAULT_DEPLOYMENT_PINNED, 'true', label);
    assert.equal(services['quickapps-backend'].environment.DEFAULT_ORCHESTRATOR_DEPLOYMENT_ID, ref, label);
    assert.equal(services['quickapps-frontend'].environment.DEFAULT_DEPLOYMENT, ref, label);
    assert.equal(services['essay-assistant-app'].environment.DIAL_MODEL, ref, label);
    // The interceptor wraps the default model, with the chat completions API only.
    const wrapped = config.models[model.id + '-with-interceptor'];
    assert.ok(wrapped, label + ' has an interceptor model');
    assert.deepEqual(wrapped.interceptors, ['pre-post-interceptor']);
    assert.deepEqual(Object.keys(wrapped.interfaces), ['openaiChatCompletions'], label);
    // The AI Agent Sample follows it when it can call tools, and reads pictures; if not, another model does.
    const agent = services['agent-app-sample'].environment;
    if (model.tools) {
      assert.equal(agent.AGENT_MODEL, '${AGENT_MODEL:-' + ref + '}', label);
      assert.ok(commented.has('AGENT_MODEL'), label);
      assert.equal(result.defaults.agent, model.id, label);
    } else {
      assert.notEqual(result.defaults.agent, model.id, label);
      assert.ok(all.models.find((other) => other.id === result.defaults.agent).tools, label);
      assert.equal(agent.AGENT_MODEL, '${AGENT_MODEL:-' + result.defaults.agent + '}', label);
      assert.ok(!commented.has('AGENT_MODEL'), label);
      assert.ok(result.problems.some((problem) => /Quick Apps use the default model/.test(problem.text)), label);
    }
    if (model.vision) {
      assert.equal(result.defaults.vision, model.id, label);
      assert.equal(agent.VISION_MODEL, '${VISION_MODEL:-' + ref + '}', label);
    } else {
      assert.equal(result.defaults.vision, 'ollama-llava-vision', label);
      assert.equal(agent.VISION_MODEL, '${VISION_MODEL:-ollama-llava-vision}', label);
    }
    // Nothing sends a model that Core does not have.
    const known = new Set(Object.keys(config.models));
    for (const id of [values.DEFAULT_DEPLOYMENT, result.defaults.agent, result.defaults.vision, result.defaults.judge]) assert.ok(known.has(id), label + ': ' + id);
  }
});

test('without Ollama, the default model is another provider\'s', () => {
  const state = W.defaultState('linux');
  state.components = ['chat', 'essay-assistant', 'agent-sample'];
  state.providers.anthropic.enabled = true;
  state.providers.openai.enabled = true;
  state.providers.openai.models = [{ id: 'gpt-6-luna', type: 'chat' }];
  const result = W.generate(state);
  assert.ok(!result.services.ollama && !result.services['ollama-init']);
  assert.ok(result.models.every((model) => model.provider !== 'ollama'));
  // The first provider's first model with tools, and the same one reads the pictures.
  assert.equal(result.defaults.chat, 'gpt-6-luna');
  assert.equal(envOf(result).values.DEFAULT_DEPLOYMENT, 'gpt-6-luna');
  assert.equal(result.defaults.vision, 'gpt-6-luna');
  // No Ollama variable, service, address or deployment ID anywhere (comments may still name it).
  const wiring = /OLLAMA_|ollama:|ollama-|host\.docker\.internal:11434/;
  for (const path of ['.env', 'docker-compose.yml', 'core/config.json']) {
    assert.doesNotMatch(result.files.find((file) => file.path === path).content, wiring, path);
  }
  state.defaults.chat = 'claude-sonnet-5-5';
  assert.equal(W.generate(state).defaults.chat, 'claude-sonnet-5-5');
});

test('the default model falls back when its model goes away', () => {
  const state = everyModelState();
  state.defaults.chat = 'gpt-6-luna';
  state.providers.openai.enabled = false;
  const result = W.generate(state);
  assert.notEqual(result.defaults.chat, 'gpt-6-luna');
  assert.ok(result.models.some((model) => model.id === result.defaults.chat));
  const { values } = envOf(result);
  assert.equal(values.DEFAULT_DEPLOYMENT, result.defaults.chat);
});

test('the AI Agent Sample follows DEFAULT_DEPLOYMENT unless AGENT_MODEL is set', () => {
  const state = W.defaultState('mac');
  state.components = ['agent-sample'];
  state.providers.openai.enabled = true;
  state.ollama.models = [];
  const result = W.generate(state);
  const env = result.files.find((file) => file.path === '.env').content;
  // Registered once, with the comment of the default model, even without Chat.
  assert.equal(env.match(/^DEFAULT_DEPLOYMENT=/gm).length, 1);
  assert.match(env, /^# AGENT_MODEL=gpt-6-luna$/m);
  assert.equal(result.services['agent-app-sample'].environment.AGENT_MODEL, '${AGENT_MODEL:-${DEFAULT_DEPLOYMENT:-gpt-6-luna}}');
});

test('the README says how to change the default model', () => {
  const result = W.generate(everyModelState());
  const readme = result.files.find((file) => file.path === 'README.md').content;
  assert.match(readme, /\*\*The default model\*\*: `[^`]+`, used by Chat, Quick Apps, Essay Assistant and AI Agent Sample\./);
  assert.match(readme, /set `DEFAULT_DEPLOYMENT` in `\.env`/);
  const apiOnly = everyModelState();
  apiOnly.components = ['model-provider'];
  assert.doesNotMatch(W.generate(apiOnly).files.find((file) => file.path === 'README.md').content, /The default model/);
});

test('the AI Agent Sample stays on the default model when no model can call tools', () => {
  const state = W.defaultState('linux');
  state.components = ['agent-sample', 'quick-apps'];
  state.providers['openai-compatible'].enabled = true;
  state.providers['openai-compatible'].values.url = 'http://host.docker.internal:1234/v1';
  state.providers['openai-compatible'].models = [{ id: 'qwen3-8b', type: 'chat' }, { id: 'phi-4', type: 'chat' }];
  state.ollama.models = [];
  state.defaults.chat = 'phi-4';
  const result = W.generate(state);
  // An OpenAI-compatible server claims no tools: nothing is better than the default.
  assert.equal(result.defaults.chat, 'phi-4');
  assert.equal(result.defaults.agent, 'phi-4');
  assert.equal(result.services['agent-app-sample'].environment.AGENT_MODEL, '${AGENT_MODEL:-${DEFAULT_DEPLOYMENT:-phi-4}}');
  // The one warning is "no model calls tools"; the "Quick Apps use the default model" one needs a better model to name.
  assert.equal(result.problems.filter((problem) => /call tools/.test(problem.text)).length, 1);
  assert.ok(!result.problems.some((problem) => /Quick Apps use the default model/.test(problem.text)));
});

test('Core looks service names up again, so changing .env needs no Core restart', () => {
  // `docker compose up` recreates the services whose settings changed, and Docker can give them
  // other addresses. Vert.x in Core caches an address for Docker's DNS TTL (600 s) by default, and
  // answered 502 for an application whose address another one took (found by swapping two).
  for (const components of [[], ['chat', 'essay-assistant', 'agent-sample'], ['chat', 'quick-apps', 'interceptor-sample']]) {
    const state = W.defaultState('mac');
    state.components = components.concat('ollama');
    const result = W.generate(state);
    const label = components.join('+') || 'Core only';
    assert.equal(result.services.core.environment['aidial.vertx.addressResolverOptions.cacheMaxTimeToLive'], '5', label);
    if (components.length) assert.match(result.files.find((file) => file.path === '.env').content, /^DEFAULT_DEPLOYMENT=/m, label + ' has a default model');
    for (const path of ['.env', 'README.md']) {
      assert.doesNotMatch(result.files.find((file) => file.path === path).content, /restart core/, label + ' ' + path);
    }
  }
});

test('the page starts with Core only: the user chooses every other component', () => {
  const state = W.defaultState('mac');
  assert.deepEqual(plain(state.components), ['core']);
  assert.deepEqual([...W.resolve(state.components).running], ['core']);
  // A saved state without components starts the same way.
  assert.deepEqual(plain(W.normalizeState({}).components), ['core']);
});
