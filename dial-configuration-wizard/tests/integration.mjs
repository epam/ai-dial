// Starts generated setups in Docker and checks that they work. Slow: it downloads images and
// models. Each scenario runs under its own project name, on ports 10000 above the usual ones, so
// it does not touch a DIAL setup that is already running.
//
//   node tests/integration.mjs [scenario ...] [--keep]
//
// --keep leaves the last scenario running; remove it with `docker compose down --volumes` in the
// folder it prints.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadWizard, HOST_SYSTEM } from '../tools/load_wizard.mjs';

const W = loadWizard();
const HERE = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const keep = args.includes('--keep');

// Compose prefers the shell's variables over .env: never let exported keys leak into a test.
const CLEAN_ENV = Object.fromEntries(Object.entries(process.env)
  .filter(([name]) => ['PATH', 'HOME', 'USER', 'TMPDIR'].includes(name) || name.startsWith('DOCKER_')));

function shiftedPorts() {
  return Object.fromEntries(W.PORTS.map((port) => [port.key, port.port + 10000]));
}

// A stand-in for the Anthropic API that answers with the key it received, so the test can check
// that the key from .env reaches the provider, without calling Anthropic.
const KEY_ECHO = `
import json
from http.server import BaseHTTPRequestHandler, HTTPServer
class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        self.rfile.read(int(self.headers.get("Content-Length") or 0))
        body = json.dumps({"type": "error", "error": {"type": "authentication_error",
                           "message": "received key " + str(self.headers.get("x-api-key"))}}).encode()
        self.send_response(401)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)
HTTPServer(("0.0.0.0", 8000), Handler).serve_forever()
`;

// Changes a generated setup before it starts. Compose reads docker-compose.override.yml by itself.
const PREPARE = {
  'default-model': mockOpenAi,
  api: (files) => {
    files['core/config.json'] = files['core/config.json'].replace('https://api.anthropic.com/v1/messages', 'http://key-echo:8000/v1/messages');
    files['docker-compose.override.yml'] = JSON.stringify({
      services: {
        'key-echo': { image: 'python:3.12-alpine', command: ['python', '-c', KEY_ECHO.replace(/\$/g, '$$$$')] },
        'model-provider': { depends_on: { 'key-echo': { condition: 'service_started' } } },
      },
    }, null, 2);
  },
};

// The upstream of OpenAI is tests/mock_openai.py inside the Docker network, which answers with the
// name of the model it was asked for. Compose reads docker-compose.override.yml by itself.
function mockOpenAi(files) {
  files['core/config.json'] = files['core/config.json'].split('https://api.openai.com').join('http://mock-llm:8000');
  files['mock_openai.py'] = readFileSync(join(HERE, 'mock_openai.py'), 'utf8');
  files['docker-compose.override.yml'] = JSON.stringify({
    services: { 'mock-llm': { image: 'python:3.12-alpine', restart: 'unless-stopped', command: ['python', '/mock_openai.py'], volumes: ['./mock_openai.py:/mock_openai.py:ro'] } },
  }, null, 2);
}

const SCENARIOS = {
  // No Keycloak: Core takes API keys only. Models from Ollama in Docker, Ollama again through the
  // OpenAI-compatible provider, and Anthropic with a placeholder key.
  api: () => {
    const state = W.defaultState(HOST_SYSTEM);
    state.components = ['model-provider', 'ollama'];
    state.ollama.models = ['qwen2.5:0.5b', 'all-minilm'];
    state.providers['openai-compatible'].enabled = true;
    state.providers['openai-compatible'].values.url = 'http://ollama:11434/v1';
    // No key: the field is optional, and Ollama needs none.
    state.providers['openai-compatible'].models = [{ id: 'qwen2.5:0.5b', type: 'chat' }];
    state.providers.anthropic.enabled = true;
    return state;
  },
  // Web interfaces and the services that need sign-in.
  ui: () => {
    const state = W.defaultState(HOST_SYSTEM);
    state.components = ['model-provider', 'ollama', 'chat', 'admin', 'quick-apps', 'scheduler', 'mcp-gateway'];
    // Registered only, never called: its key is a placeholder. It has an icon in Themes.
    state.providers.openai.enabled = true;
    state.ollama.models = ['qwen2.5:0.5b', 'all-minilm'];
    return state;
  },
  // Ollama on this computer instead of in Docker. Needs Ollama listening on port 11434, for
  // example: docker run -d --rm --name host-ollama -p 127.0.0.1:11434:11434 ollama/ollama
  // Not in the default run.
  'host-ollama': () => {
    const state = W.defaultState(HOST_SYSTEM);
    state.components = ['model-provider', 'ollama'];
    state.ollama = { mode: 'host', models: ['qwen2.5:0.5b', 'all-minilm'], extra: [] };
    return state;
  },
  // Cloud providers with fake credentials: each adapter must know the model and pass the
  // credentials on, so the provider itself rejects them. Calls Google, Fireworks AI and AWS with a
  // short prompt. Not in the default run.
  providers: () => {
    const state = W.defaultState(HOST_SYSTEM);
    state.components = ['model-provider'];
    state.providers.gemini.enabled = true;
    state.providers.fireworks.enabled = true;
    state.providers.bedrock.enabled = true;
    state.providers.bedrock.models.push({ id: 'amazon.nova-pro-v1:0', type: 'chat' });
    return state;
  },
  // No Ollama: the default model is OpenAI's, from the page's choice, and the applications run on it.
  // OpenAI is a mock here, so each answer names the model that gave it. Azure AI Foundry is the
  // same mock, at a Foundry-like /openai/v1 URL.
  'default-model': () => {
    const state = W.defaultState(HOST_SYSTEM);
    state.components = ['model-provider', 'essay-assistant', 'agent-sample', 'interceptor-sample'];
    state.providers.openai.enabled = true;
    state.providers.openai.models = [
      { id: 'gpt-6-luna', type: 'chat' }, { id: 'gpt-6.1-terra', type: 'chat' }, { id: 'text-embedding-3-large', type: W.inferModelType('text-embedding-3-large') },
    ];
    const foundry = state.providers['openai-compatible'];
    foundry.enabled = true;
    foundry.values.kind = 'azure';
    foundry.values.url = 'http://mock-llm:8000/openai/v1';
    foundry.models = [{ id: 'gpt-6.1-sol', type: 'chat' }, { id: 'DeepSeek-V4-Pro', type: 'chat' }];
    state.defaults.chat = 'gpt-6.1-terra';
    return state;
  },
  // Admin services and the sample applications.
  services: () => {
    const state = W.defaultState(HOST_SYSTEM);
    state.components = ['model-provider', 'ollama', 'admin', 'analytics', 'evaluation', 'essay-assistant', 'agent-sample', 'interceptor-sample'];
    state.ollama.models = ['qwen2.5:0.5b', 'all-minilm'];
    return state;
  },
};

// What the user adds to .env after the download, for each scenario: the wizard never asks for keys.
const KEYS = {
  api: { ANTHROPIC_UPSTREAM_KEY: 'sk-ant-placeholder-from-wizard-test' },
  ui: { OPENAI_UPSTREAM_KEY: 'sk-placeholder-never-called' },
  providers: {
    GEMINI_UPSTREAM_KEY: 'AIza-fake-key-from-wizard-test',
    FIREWORKS_UPSTREAM_KEY: 'fw_fake-key-from-wizard-test',
    BEDROCK_ACCESS_KEY_ID: 'AKIAFAKEWIZARDTEST00',
    BEDROCK_SECRET_ACCESS_KEY: 'fake-secret-from-wizard-test',
  },
  'default-model': { OPENAI_UPSTREAM_KEY: 'sk-placeholder-never-sent', OPENAI_COMPATIBLE_UPSTREAM_KEY: 'foundry-placeholder-never-sent' },
};

// Sets NAME=value in a setup's .env, the way the README tells the user to.
function setEnv(folder, values) {
  const path = join(folder, '.env');
  let text = readFileSync(path, 'utf8');
  for (const [name, value] of Object.entries(values)) {
    const line = new RegExp('^' + name + '=.*$', 'm');
    if (!line.test(text)) throw new Error(name + ' is not in .env');
    text = text.replace(line, name + '=' + value);
  }
  writeFileSync(path, text);
}

async function call(url, options) {
  const response = await fetch(url, Object.assign({ signal: AbortSignal.timeout(300000) }, options));
  const text = await response.text();
  return { status: response.status, text: text };
}

function core(path, body) {
  const options = { headers: { 'api-key': 'dial_api_key', 'Content-Type': 'application/json' } };
  if (body) Object.assign(options, { method: 'POST', body: JSON.stringify(body) });
  return call('http://localhost:18059' + path, options);
}

const hello = { messages: [{ role: 'user', content: 'Say hello in three words.' }], max_tokens: 20 };

const CHECKS = {
  api: async (check, scenario) => {
    const models = JSON.parse((await core('/openai/models')).text).data.map((model) => model.id).sort();
    check('Core lists the models', JSON.stringify(models) === JSON.stringify(['claude-sonnet-5-5', 'ollama-all-minilm', 'ollama-qwen2.5', 'qwen2.5-0.5b']), models.join(', '));
    const chat = await core('/openai/deployments/ollama-qwen2.5/chat/completions', hello);
    check('Ollama model answers', chat.status === 200 && JSON.parse(chat.text).choices[0].message.content.length > 0, chat.status + ' ' + chat.text.slice(0, 120));
    const custom = await core('/openai/deployments/qwen2.5-0.5b/chat/completions', hello);
    check('OpenAI-compatible provider answers', custom.status === 200, custom.status + ' ' + custom.text.slice(0, 120));
    const embeddings = await core('/openai/deployments/ollama-all-minilm/embeddings', { input: ['hello'] });
    check('Embeddings answer', embeddings.status === 200 && JSON.parse(embeddings.text).data[0].embedding.length === 384, String(embeddings.status));
    // The stand-in Anthropic API answers with the key it got: the one added to .env.
    const claude = await core('/openai/deployments/claude-sonnet-5-5/chat/completions', hello);
    check('Anthropic model sends the key from .env', claude.text.includes('received key sk-ant-placeholder-from-wizard-test'), claude.status + ' ' + claude.text.slice(0, 200));
    const signin = await call('http://localhost:18059/openai/models', { headers: { Authorization: 'Bearer eyJhbGciOiJub25lIn0.eyJzdWIiOiJ4In0.' } });
    check('Core rejects tokens without Keycloak', signin.status === 401, String(signin.status));
    // Every chat model also serves the Anthropic Messages API, for clients such as Claude Code.
    const messages = { model: 'ollama-qwen2.5', max_tokens: 30, messages: [{ role: 'user', content: 'Say hello in three words.' }] };
    const translated = await core('/anthropic/v1/messages', messages);
    let text = '';
    try {
      text = JSON.parse(translated.text).content[0].text;
    } catch (error) {
      // Reported below.
    }
    check('Anthropic Messages API answers through the translator', translated.status === 200 && text.length > 0, translated.status + ' ' + translated.text.slice(0, 200));
    // Claude Code sends its key as x-api-key.
    const claudeCode = await call('http://localhost:18059/anthropic/v1/messages', {
      method: 'POST', body: JSON.stringify(messages),
      headers: { 'x-api-key': 'dial_api_key', 'anthropic-version': '2023-06-01', 'Content-Type': 'application/json' },
    });
    check('Claude Code\'s x-api-key header works', claudeCode.status === 200, claudeCode.status + ' ' + claudeCode.text.slice(0, 200));
    const native = await core('/anthropic/v1/messages', Object.assign({}, messages, { model: 'claude-sonnet-5-5' }));
    check('Claude serves the Anthropic Messages API with the key from .env', native.text.includes('received key sk-ant-placeholder-from-wizard-test'), native.status + ' ' + native.text.slice(0, 200));
    const responses = await core('/openai/v1/responses', { model: 'ollama-qwen2.5', input: 'Say hello in three words.', max_output_tokens: 30 });
    check('Responses API answers', responses.status === 200 && /"output"/.test(responses.text), responses.status + ' ' + responses.text.slice(0, 200));
    // The importer logs each key masked, never whole.
    const logs = scenario.logs('core-config-apply');
    check('the importer logs the key masked', /ANTHROPIC_UPSTREAM_KEY: set \(sk-a\.\.\., 35 characters\)/.test(logs) && !logs.includes('sk-ant-placeholder-from-wizard-test'), logs.slice(0, 400));
    // The README's way to change a key: edit .env, then up --wait. The importer stores the new key
    // in the models that use it, and only in those.
    setEnv(scenario.folder, { ANTHROPIC_UPSTREAM_KEY: 'sk-ant-changed-in-env-by-wizard-test' });
    check('docker compose up --wait after changing a key in .env', scenario.up().status === 0);
    const again = scenario.logs('core-config-apply');
    check('the importer applies again only the model that uses the changed key', /ANTHROPIC_UPSTREAM_KEY changed[\s\S]*config\.json: applying 1 entities/.test(again), again.slice(-600));
    let changed = { text: '' };
    for (let attempt = 0; attempt < 15 && !changed.text.includes('sk-ant-changed-in-env-by-wizard-test'); attempt++) {
      if (attempt) await new Promise((resolve) => setTimeout(resolve, 2000));
      changed = await core('/openai/deployments/claude-sonnet-5-5/chat/completions', hello);
    }
    check('Anthropic model sends the key changed in .env', changed.text.includes('received key sk-ant-changed-in-env-by-wizard-test'), changed.status + ' ' + changed.text.slice(0, 200));
    const still = await core('/openai/deployments/ollama-qwen2.5/chat/completions', hello);
    check('the other models still answer', still.status === 200, still.status + ' ' + still.text.slice(0, 120));
  },
  ui: async (check, scenario) => {
    for (const [label, url] of [['Chat', 'http://localhost:18055/api/health'], ['Admin', 'http://localhost:18056/api/health'],
      ['Quick Apps', 'http://localhost:18057/api/health'], ['Scheduler', 'http://localhost:18067/ready'], ['MCP Gateway', 'http://localhost:18090/healthz'],
      ['Keycloak realm', 'http://keycloak.localhost:18058/realms/dial/.well-known/openid-configuration']]) {
      const response = await call(url);
      check(label + ' is up', response.status === 200, String(response.status));
    }
    // Chat opens a new chat with the default model only when it is pinned (Chat 1.3.6).
    const chatConfig = JSON.parse((await call('http://localhost:18055/api/v1/client-config?appId=chat-ui')).text);
    check('Chat is told the default model, and pins it', chatConfig.config.defaultDeploymentId === 'ollama-qwen2.5' && chatConfig.features.defaultDeploymentPinned === true,
      JSON.stringify([chatConfig.config.defaultDeploymentId, chatConfig.features.defaultDeploymentPinned]));
    const apps = JSON.parse((await core('/openai/applications')).text).data.map((app) => app.id);
    check('Scheduler is registered in Core', apps.some((id) => /dial_scheduler/.test(id)), apps.join(', '));
    // The README's one-time consent for Scheduled tasks, and its REST API through Core.
    const readme = readFileSync(join(scenario.folder, 'README.md'), 'utf8');
    const consent = (readme.match(/curl --fail -X POST (\S+) \\\n\s+-H "api-key: (\w+)"/) || []);
    check('the README says how to allow Scheduled tasks', !!consent[1], readme.slice(readme.indexOf('## Scheduled tasks'), readme.indexOf('## Scheduled tasks') + 400));
    if (consent[1]) {
      const allowed = await call(consent[1], { method: 'POST', headers: { 'api-key': consent[2] } });
      check('the README\'s consent command works', allowed.status === 200, allowed.status + ' ' + allowed.text.slice(0, 160));
    }
    const restPath = (readme.match(/REST API is at `(http[^`]+)`/) || [])[1];
    const schedules = restPath ? await call(restPath, { headers: { 'api-key': 'dial_api_key' } }) : { status: 0, text: 'no path in README' };
    check('the README\'s Scheduler REST API answers through Core', schedules.status === 200 && /"results"/.test(schedules.text), schedules.status + ' ' + schedules.text.slice(0, 160));
    const token = await call('http://localhost:18058/realms/dial/protocol/openid-connect/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Host: 'keycloak.localhost:18058' },
      body: new URLSearchParams({ grant_type: 'password', client_id: 'dial-chat', client_secret: 'keycloak_secret', username: 'dial', password: 'dial', scope: 'openid' }).toString(),
    });
    check('User dial signs in to Keycloak', token.status === 200, String(token.status));
    if (token.status === 200) {
      const access = JSON.parse(token.text).access_token;
      const models = await call('http://localhost:18059/openai/models', { headers: { Authorization: 'Bearer ' + access } });
      check('Core accepts the Keycloak token', models.status === 200 && /ollama-qwen2.5/.test(models.text), String(models.status));
      const gpt = (JSON.parse(models.text).data || []).find((model) => model.id === 'gpt-6-luna') || {};
      check('Models carry an icon from Themes', gpt.icon_url === 'http://localhost:18063/gpt-5.svg', JSON.stringify(gpt).slice(0, 300));
      const icon = await call('http://localhost:18063/gpt-5.svg');
      check('Themes serves the icon', icon.status === 200 && icon.text.includes('<svg'), String(icon.status));
    }
  },
  'host-ollama': async (check) => {
    const chat = await core('/openai/deployments/ollama-qwen2.5/chat/completions', hello);
    check('Model in Ollama on this computer answers', chat.status === 200, chat.status + ' ' + chat.text.slice(0, 160));
    const embeddings = await core('/openai/deployments/ollama-all-minilm/embeddings', { input: ['hello'] });
    check('Embeddings from Ollama on this computer answer', embeddings.status === 200, String(embeddings.status));
  },
  providers: async (check) => {
    const rejected = (response) => response.status !== 404 && /api.?key|credential|security token|signature|not valid|invalid|unauthori|permission/i.test(response.text);
    for (const [model, label] of [['gemini-4-hydrogen', 'Gemini 4 on the Gemini API'], ['glm-5.3', 'Fireworks AI'],
      ['anthropic.claude-sonnet-5-5', 'Bedrock Claude'], ['amazon.nova-pro-v1-0', 'Bedrock Nova']]) {
      const chat = await core('/openai/deployments/' + model + '/chat/completions', hello);
      check(label + ' reaches the provider, which rejects the fake credentials', rejected(chat), chat.status + ' ' + chat.text.slice(0, 240));
    }
    for (const [model, label] of [['anthropic.claude-sonnet-5-5', 'Bedrock Claude'], ['glm-5.3', 'Fireworks AI']]) {
      const native = await core('/anthropic/v1/messages', { model: model, max_tokens: 20, messages: [{ role: 'user', content: 'Say hello.' }] });
      check(label + ' serves the Anthropic Messages API', rejected(native), native.status + ' ' + native.text.slice(0, 240));
    }
    const responses = await core('/openai/v1/responses', { model: 'glm-5.3', input: 'Say hello.', max_output_tokens: 20 });
    check('Fireworks AI serves the Responses API', rejected(responses), responses.status + ' ' + responses.text.slice(0, 240));
  },
  'default-model': async (check, scenario) => {
    const picture = { type: 'image/png', data: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==' };
    const text = (response) => {
      try {
        return JSON.parse(response.text).choices[0].message.content;
      } catch (error) {
        return response.status + ' ' + response.text.slice(0, 160);
      }
    };
    const answers = async (model, label) => {
      const essay = text(await core('/openai/deployments/essay-assistant-app/chat/completions', { messages: [{ role: 'user', content: 'Cats' }] }));
      check(label + ': the Essay Assistant runs on ' + model, essay.startsWith('MOCK[' + model + ']'), essay);
      const agent = text(await core('/openai/deployments/agent-app-sample/chat/completions', { messages: [{ role: 'user', content: 'Say hello.' }] }));
      check(label + ': the AI Agent Sample runs on ' + model, agent.startsWith('MOCK[' + model + ']'), agent);
      const seen = text(await core('/openai/deployments/agent-app-sample/chat/completions', {
        messages: [{ role: 'user', content: 'What is in this picture?', custom_content: { attachments: [picture] } }],
      }));
      check(label + ': its picture model is ' + model + ' too', seen.includes('MOCK[' + model + '] (saw image)'), seen);
    };
    const models = JSON.parse((await core('/openai/models')).text).data.map((model) => model.id).sort();
    check('Core lists OpenAI\'s models and no Ollama model', models.includes('gpt-6-luna') && models.includes('gpt-6.1-terra-with-interceptor') && !models.some((id) => /ollama/.test(id)), models.join(', '));
    const hello = { messages: [{ role: 'user', content: 'Say hello.' }], max_tokens: 20 };
    // GPT models answer Chat Completions through the Responses API; the answer's id tells which.
    const viaResponses = async (model) => {
      const response = await core('/openai/deployments/' + model + '/chat/completions', hello);
      return text(response).startsWith('MOCK[' + model + ']') && JSON.parse(response.text).id === 'resp_mock';
    };
    check('the default model answers, through the Responses API', await viaResponses('gpt-6.1-terra'));
    check('the interceptor wraps the default model', /MOCK\[gpt-6.1-terra\]/.test(text(await core('/openai/deployments/gpt-6.1-terra-with-interceptor/chat/completions', hello))));
    const translated = await core('/anthropic/v1/messages', { model: 'gpt-6.1-terra', max_tokens: 30, messages: [{ role: 'user', content: 'Say hello.' }] });
    check('a GPT model serves the Anthropic Messages API through the translator', translated.status === 200 && /MOCK\[gpt-6.1-terra\]/.test(translated.text), translated.status + ' ' + translated.text.slice(0, 200));
    const responsesApi = await core('/openai/v1/responses', { model: 'gpt-6-luna', input: 'Say hello.' });
    check('a GPT model serves the Responses API', responsesApi.status === 200 && /MOCK\[gpt-6-luna\]/.test(responsesApi.text), responsesApi.status + ' ' + responsesApi.text.slice(0, 200));
    // Azure AI Foundry: GPT through the Responses API, other models through Chat Completions.
    check('a Foundry GPT deployment answers, through the Responses API', await viaResponses('gpt-6.1-sol'));
    const deepseek = await core('/openai/deployments/DeepSeek-V4-Pro/chat/completions', hello);
    check('a Foundry DeepSeek deployment answers, through Chat Completions', text(deepseek).startsWith('MOCK[DeepSeek-V4-Pro]') && JSON.parse(deepseek.text).id === 'chatcmpl-mock', deepseek.status + ' ' + deepseek.text.slice(0, 160));
    const embed = await core('/openai/deployments/text-embedding-3-large/embeddings', { input: ['hello'] });
    check('a model added by ID is an embedding model, from its name', embed.status === 200 && JSON.parse(embed.text).data[0].embedding.length === 8, embed.status + ' ' + embed.text.slice(0, 160));
    await answers('gpt-6.1-terra', 'DEFAULT_DEPLOYMENT=gpt-6.1-terra');
    // The README's way to change it: one line in .env, then up --wait. Everything follows.
    const envFile = join(scenario.folder, '.env');
    writeFileSync(envFile, readFileSync(envFile, 'utf8').replace(/^DEFAULT_DEPLOYMENT=.*$/m, 'DEFAULT_DEPLOYMENT=gpt-6-luna'));
    check('docker compose up --wait after editing DEFAULT_DEPLOYMENT', scenario.up().status === 0);
    await answers('gpt-6-luna', 'DEFAULT_DEPLOYMENT=gpt-6-luna');
    // Recreated services can take each other's addresses. Core looks names up again after 5 s, so
    // it follows them without a restart.
    check('the two applications swap addresses', scenario.swap('essay-assistant-app', 'agent-app-sample'));
    await answers('gpt-6-luna', 'after the applications swapped addresses');
  },
  services: async (check) => {
    for (const [label, url] of [['Admin', 'http://localhost:18056/api/health'], ['Evaluation backend', 'http://localhost:18060/api/v1/health'],
      ['Evaluation metrics', 'http://localhost:18061/health'], ['Analytics', 'http://localhost:18062/actuator/health/readiness'],
      ['Analytics runner', 'http://localhost:18066/actuator/health/readiness'], ['AI Agent Sample', 'http://localhost:18065/health']]) {
      const response = await call(url);
      check(label + ' is up', response.status === 200, String(response.status));
    }
    const essay = await core('/openai/deployments/essay-assistant-app/chat/completions', { messages: [{ role: 'user', content: 'Cats' }] });
    check('Essay Assistant answers', essay.status === 200, essay.status + ' ' + essay.text.slice(0, 120));
    const intercepted = await core('/openai/deployments/ollama-qwen2.5-with-interceptor/chat/completions', hello);
    check('Interceptor model answers', intercepted.status === 200, intercepted.status + ' ' + intercepted.text.slice(0, 120));
  },
};

async function run(name) {
  const state = SCENARIOS[name]();
  state.project = 'wizard-it-' + name;
  state.ports = shiftedPorts();
  const result = W.generate(state);
  const errors = result.problems.filter((problem) => problem.level === 'error');
  if (errors.length) throw new Error(name + ': ' + errors.map((problem) => problem.text).join('; '));
  const folder = mkdtempSync(join(tmpdir(), 'dial-wizard-' + name + '-'));
  const files = Object.fromEntries(result.files.map((file) => [file.path, file.content]));
  if (PREPARE[name]) PREPARE[name](files);
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, path)), { recursive: true });
    writeFileSync(join(folder, path), content);
  }
  // The keys the setup asks for, added to .env as the user would.
  const keys = KEYS[name] || {};
  const missing = result.keys.filter((item) => item.env && !keys[item.env]).map((item) => item.env);
  if (missing.length) throw new Error(name + ': no test value for ' + missing.join(', '));
  setEnv(folder, keys);
  console.log(`\n== ${name}: ${Object.keys(result.services).length} services in ${folder}`);
  const compose = (...rest) => spawnSync('docker', ['compose', ...rest], { cwd: folder, env: CLEAN_ENV, stdio: 'inherit' });
  const failures = [];
  try {
    const started = Date.now();
    const up = compose('up', '--wait', '--wait-timeout', '1500', '--quiet-pull');
    if (up.status !== 0) {
      execFileSync('docker', ['compose', 'ps', '-a'], { cwd: folder, env: CLEAN_ENV, stdio: 'inherit' });
      throw new Error(name + ': docker compose up --wait failed');
    }
    console.log(`   up --wait finished in ${Math.round((Date.now() - started) / 1000)} s`);
    // `up()` starts the setup again, for checks that change it. `swap(a, b)` recreates two services
    // so that each gets the other's address, and says whether they did.
    const address = (service) => {
      const id = execFileSync('docker', ['compose', 'ps', '-q', service], { cwd: folder, env: CLEAN_ENV }).toString().trim();
      return execFileSync('docker', ['inspect', '-f', '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}', id]).toString().trim();
    };
    const swap = (a, b) => {
      const before = [address(a), address(b)];
      // Docker gives out the lowest free address: the one that had the higher address starts first.
      // A removed container's address is sometimes not free yet, so try again.
      const order = Number(before[0].split('.').pop()) > Number(before[1].split('.').pop()) ? [a, b] : [b, a];
      for (let attempt = 0; attempt < 3; attempt++) {
        compose('rm', '-sf', a, b);
        order.forEach((service) => compose('up', '-d', '--no-deps', service));
        compose('up', '--wait', '--no-deps', a, b);
        if (address(a) === before[1] && address(b) === before[0]) return true;
      }
      return false;
    };
    const logs = (service) => execFileSync('docker', ['compose', 'logs', '--no-color', '--no-log-prefix', service], { cwd: folder, env: CLEAN_ENV }).toString();
    const scenario = { folder, up: () => compose('up', '--wait', '--wait-timeout', '900', '--quiet-pull'), swap, logs };
    await CHECKS[name]((label, ok, detail) => {
      console.log(`   ${ok ? 'ok  ' : 'FAIL'} ${label}${ok ? '' : ': ' + detail}`);
      if (!ok) failures.push(label);
    }, scenario);
  } finally {
    if (!keep) {
      spawnSync('docker', ['compose', 'down', '--volumes', '--remove-orphans', '-t', '5'], { cwd: folder, env: CLEAN_ENV, stdio: 'ignore' });
      rmSync(folder, { recursive: true, force: true });
    }
  }
  return failures;
}

const names = args.filter((arg) => !arg.startsWith('--'));
let failed = 0;
for (const name of names.length ? names : ['api', 'ui', 'services']) {
  failed += (await run(name)).length;
}
console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed');
process.exit(failed ? 1 : 0);
