// Reads generated setups back through `docker compose config`, so the YAML and .env writers are
// checked by Docker itself. Skipped when Docker is not available.   node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { loadWizard } from '../tools/load_wizard.mjs';

const W = loadWizard();
const OPTIONAL = W.COMPONENTS.filter((component) => !component.required).map((component) => component.id);

// Compose prefers variables from the shell over .env. Run it with only what Docker needs, so a
// key exported in the shell, such as OPENAI_API_KEY, never replaces the test's own values.
const CLEAN_ENV = Object.fromEntries(Object.entries(process.env)
  .filter(([name]) => ['PATH', 'HOME', 'USER', 'TMPDIR'].includes(name) || name.startsWith('DOCKER_')));

let docker = true;
try {
  execFileSync('docker', ['compose', 'version'], { stdio: 'ignore' });
} catch (error) {
  docker = false;
}

// Resolves ${NAME:-default}, ${NAME:?message} and $$ the way Compose does, from the generated
// .env. A default can hold another reference, ${NAME:-${OTHER:-default}}: the innermost goes first.
function interpolate(text, env) {
  const ESCAPED = '\u0000';
  let result = text.replace(/\$\$/g, ESCAPED);
  for (let before = null; before !== result;) {
    before = result;
    result = result.replace(/\$\{([A-Za-z0-9_]+)(?::([-?])([^${}]*))?\}/g, (match, name, kind, fallback) => {
      if (env[name] !== undefined && env[name] !== '') return env[name];
      if (kind === '?') throw new Error('required variable ' + name + ' is missing a value: ' + fallback);
      return fallback || '';
    });
  }
  return result.replace(new RegExp(ESCAPED, 'g'), '$');
}

// What the user does after the download: a value for each key that the setup asks for in .env.
function addKeys(result) {
  const env = result.files.find((file) => file.path === '.env');
  for (const item of result.keys.filter((key) => key.env)) {
    env.content = env.content.replace(new RegExp('^' + item.env + '=$', 'm'), item.env + '=test-' + item.env.toLowerCase());
  }
  return result;
}

function readEnv(text) {
  const env = {};
  for (const line of text.split('\n')) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!match) continue;
    let value = match[2];
    if (value.startsWith("'")) value = value.slice(1, -1);
    else if (value.startsWith('"')) value = value.slice(1, -1).replace(/\\(.)/g, '$1');
    env[match[1]] = value;
  }
  return env;
}

function expectedEnvironment(environment, env) {
  const result = {};
  for (const [name, value] of Object.entries(environment || {})) {
    if (name.startsWith('#')) continue;
    result[name] = interpolate(String(value), env);
  }
  return result;
}

function composeConfig(result, extraEnv) {
  const folder = mkdtempSync(join(tmpdir(), 'dial-wizard-'));
  try {
    for (const file of result.files) {
      const path = join(folder, file.path);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, file.content);
    }
    const env = Object.assign({}, CLEAN_ENV, extraEnv || {});
    return JSON.parse(execFileSync('docker', ['compose', 'config', '--format', 'json'], { cwd: folder, env: env, stdio: ['ignore', 'pipe', 'pipe'] }).toString());
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

function check(state, label) {
  const result = addKeys(W.generate(state));
  const config = composeConfig(result);
  const env = readEnv(result.files.find((file) => file.path === '.env').content);
  assert.deepEqual(Object.keys(config.services).sort(), Object.keys(result.services).sort(), label + ': services');
  // A plain copy: arrays made inside the wizard's sandbox compare unequal to ordinary ones.
  const services = JSON.parse(JSON.stringify(result.services));
  for (const [name, service] of Object.entries(services)) {
    const actual = config.services[name];
    assert.deepEqual(Object.keys(actual.depends_on || {}).sort(), Object.keys(service.depends_on || {}).sort(), `${label}: ${name} depends_on`);
    // Compose shows a literal "$" as "$$" in its output.
    const environment = Object.fromEntries(Object.entries(actual.environment || {}).map(([key, value]) => [key, value === null ? '' : value.replace(/\$\$/g, '$')]));
    assert.deepEqual(environment, expectedEnvironment(service.environment, env), `${label}: ${name} environment`);
    if (Array.isArray(service.command)) {
      assert.deepEqual(actual.command.map((part) => part.replace(/\$\$/g, '$')), service.command.map((part) => interpolate(part, env)), `${label}: ${name} command`);
    }
    if (service.healthcheck) {
      assert.deepEqual(actual.healthcheck.test.map((part) => part.replace(/\$\$/g, '$')), service.healthcheck.test, `${label}: ${name} healthcheck`);
    }
  }
  return { result, config };
}

// Every component, with every listed Ollama model.
function everything() {
  const state = W.defaultState();
  state.components = OPTIONAL.slice();
  state.ollama.models = W.OLLAMA_MODELS.map((model) => model.tag);
  return state;
}

test('the default setup and every component together read back unchanged', { skip: !docker && 'Docker is not available' }, () => {
  check(W.defaultState(), 'default');
  check(everything(), 'everything');
});

test('each component on its own reads back unchanged', { skip: !docker && 'Docker is not available' }, () => {
  for (const id of OPTIONAL) {
    const state = W.defaultState();
    state.components = [id];
    check(state, id);
  }
});

test('providers, passwords with special characters and custom ports read back unchanged', { skip: !docker && 'Docker is not available' }, () => {
  const state = everything();
  W.PROVIDERS.forEach((provider) => {
    state.providers[provider.id].enabled = true;
  });
  state.providers['openai-compatible'].values.url = 'http://host.docker.internal:1234/v1';
  state.providers['openai-compatible'].models = [{ id: 'local-model', type: 'chat' }];
  state.providers.vertex.values.VERTEXAI_PROJECT_ID = 'my-project';
  state.ports = { DIAL_CHAT_PORT: 9055, KC_PORT: 9058 };
  state.ollama.extra = ['mistral:7b'];
  state.users = [{ name: 'alice', password: `p'w "x" $y #z`, roles: ['user', 'admin'] }];
  const { config } = check(state, 'everything with providers');
  // The keys the user added to .env reach the importer and Model Provider, under the names the
  // services read.
  const apply = config.services['core-config-apply'].environment;
  assert.equal(apply.ANTHROPIC_UPSTREAM_KEY, 'test-anthropic_upstream_key');
  assert.equal(apply.OPENAI_UPSTREAM_KEY, 'test-openai_upstream_key');
  assert.equal(apply.OPENAI_COMPATIBLE_UPSTREAM_KEY, 'none');
  const provider = config.services['model-provider'].environment;
  assert.equal(provider.AWS_SECRET_ACCESS_KEY, 'test-bedrock_secret_access_key');
  assert.equal(provider.AWS_SESSION_TOKEN, '');
  assert.equal(provider.AWS_DEFAULT_REGION, 'us-east-1');
  assert.equal(provider.GCP_PROJECT_ID, 'my-project');
  // An added user's password reaches Keycloak as it was typed.
  assert.equal(config.services.keycloak.environment.DIAL_USER_ALICE_PASSWORD.replace(/\$\$/g, '$'), `p'w "x" $y #z`);
  assert.equal(config.services.chat.environment.AUTH_KEYCLOAK_HOST, 'http://keycloak.localhost:9058/realms/dial');
  assert.ok(config.services.chat.ports.some((port) => port.published === '9055'));
});

test('Compose refuses to start while a key is empty, and names it', { skip: !docker && 'Docker is not available' }, () => {
  const state = W.defaultState();
  state.components = ['model-provider'];
  state.providers.anthropic.enabled = true;
  const result = W.generate(state);
  assert.throws(() => composeConfig(result), (error) =>
    /required variable ANTHROPIC_UPSTREAM_KEY is missing a value: add your Anthropic API key to \.env/.test(String(error.stderr)));
});

test('a key that the shell exports for another tool never replaces the one in .env', { skip: !docker && 'Docker is not available' }, () => {
  // Claude Code reads ANTHROPIC_API_KEY, and the setup's README sets it to DIAL's key.
  const state = W.defaultState();
  state.components = ['model-provider'];
  state.providers.anthropic.enabled = true;
  const config = composeConfig(addKeys(W.generate(state)), { ANTHROPIC_API_KEY: 'dial_api_key', OPENAI_API_KEY: 'sk-other' });
  assert.equal(config.services['core-config-apply'].environment.ANTHROPIC_UPSTREAM_KEY, 'test-anthropic_upstream_key');
});

test('random combinations read back unchanged', { skip: !docker && 'Docker is not available' }, () => {
  let seed = 7;
  const random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (let n = 0; n < 40; n++) {
    const state = W.defaultState();
    state.components = OPTIONAL.filter(() => random() < 0.4);
    state.ollama.mode = random() < 0.5 ? 'docker' : 'host';
    check(state, 'random ' + state.components.join('+'));
  }
});
