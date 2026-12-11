// Turns the wizard's state into the files of a runnable DIAL setup.
//
//   state ──resolve()──► components ──collectModels()──► models
//      └──────────────── generate() ──► docker-compose.yml, .env, core/config.json, README.md, …
//
// It runs in the browser and in Node (tests), and has no dependencies besides the other app/ files.
(function (root) {
  'use strict';

  const W = (root.DialWizard = root.DialWizard || {});
  const IMAGE_TYPES = ['image/png', 'image/jpeg'];

  // ---------------------------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------------------------

  function providerDefaults(provider) {
    // Secret fields have no value here: the user adds them to .env after the download.
    const values = {};
    provider.fields.filter((field) => !field.secret).forEach((field) => {
      values[field.env || field.name] = field.value || '';
    });
    // A provider with kinds starts with its first one, whose settings are the provider's own.
    if (provider.kinds) values.kind = provider.kinds[0].id;
    return {
      enabled: false,
      models: provider.models.filter((model) => model.selected).map((model) => ({ id: model.id, type: model.type })),
      values: values,
    };
  }

  // The system a browser runs on, from navigator.userAgentData.platform (or navigator.platform)
  // and the user agent: 'mac', 'windows', 'linux', or null for anything else, such as a phone.
  W.detectSystem = function (platform, userAgent) {
    const p = String(platform || '');
    const ua = String(userAgent || '');
    if (/android|iphone|ipad|ipod|ios/i.test(p) || /android|iphone|ipad|ipod/i.test(ua)) return null;
    if (/^win|windows/i.test(p) || /windows/i.test(ua)) return 'windows';
    if (/mac/i.test(p) || /macintosh|mac os x/i.test(ua)) return 'mac';
    if (/linux|cros|chrome os/i.test(p) || /linux|x11|cros/i.test(ua)) return 'linux';
    return null;
  };

  // Docker Engine on Linux is the only Docker without a host.docker.internal of its own.
  W.mapsHostGateway = (state) => state.os === 'linux' && state.docker === 'engine';

  // `system`: what W.detectSystem found; Linux when nothing was.
  W.defaultState = function (system) {
    const providers = {};
    W.PROVIDERS.forEach((provider) => {
      providers[provider.id] = providerDefaults(provider);
    });
    return {
      version: 1,
      project: 'dial',
      password: 'dial',
      // Keycloak users added in the wizard, next to the default ones: { name, password, roles }.
      // `roles` are ids of W.USER_ROLES.
      users: [],
      components: ['core', 'model-provider', 'ollama', 'chat'],
      ollama: { mode: 'docker', models: ['qwen2.5:0.5b', 'all-minilm'], extra: [] },
      providers: providers,
      defaults: { chat: '', judge: '', embedding: '', vision: '' },
      ports: {},
      // The computer the setup runs on: 'mac', 'windows' or 'linux'. The README's commands and
      // advice follow it.
      os: W.SYSTEMS.some((item) => item.id === system) ? system : 'linux',
      // On Linux: 'engine' (Docker Engine) or 'desktop' (Docker Desktop). macOS and Windows always
      // run a desktop app: Docker Desktop, Rancher Desktop or OrbStack.
      docker: 'engine',
    };
  };

  // Fills in whatever a saved or shared state lacks, and drops what the catalog no longer has.
  W.normalizeState = function (raw) {
    const state = W.defaultState();
    if (!raw || typeof raw !== 'object') return state;
    const known = new Set(W.COMPONENTS.map((c) => c.id));
    if (typeof raw.project === 'string') state.project = raw.project;
    if (typeof raw.password === 'string') state.password = raw.password;
    if (W.SYSTEMS.some((item) => item.id === raw.os)) state.os = raw.os;
    if (raw.docker === 'engine' || raw.docker === 'desktop') state.docker = raw.docker;
    // Setups saved before the system choice: 'linux' meant Docker Engine on Linux.
    if (raw.docker === 'linux') {
      state.docker = 'engine';
      if (!raw.os) state.os = 'linux';
    }
    if (Array.isArray(raw.components)) state.components = raw.components.filter((id) => known.has(id));
    if (raw.ollama && typeof raw.ollama === 'object') {
      if (raw.ollama.mode === 'host' || raw.ollama.mode === 'docker') state.ollama.mode = raw.ollama.mode;
      if (Array.isArray(raw.ollama.models)) state.ollama.models = raw.ollama.models.filter((tag) => typeof tag === 'string');
      if (Array.isArray(raw.ollama.extra)) state.ollama.extra = raw.ollama.extra.filter((tag) => typeof tag === 'string' && tag.trim());
    }
    if (raw.providers && typeof raw.providers === 'object') {
      W.PROVIDERS.forEach((provider) => {
        const saved = raw.providers[provider.id];
        if (!saved || typeof saved !== 'object') return;
        const target = state.providers[provider.id];
        target.enabled = saved.enabled === true;
        if (Array.isArray(saved.models)) {
          target.models = saved.models
            .filter((model) => model && typeof model.id === 'string' && model.id.trim())
            // A saved type stays; a model without one gets the type its ID tells. A model added
            // by ID can say whether it calls tools and reads pictures.
            .map((model) => Object.assign({
              id: model.id.trim(),
              type: model.type === 'embedding' || model.type === 'chat' ? model.type : W.inferModelType(model.id),
            }, typeof model.tools === 'boolean' ? { tools: model.tools } : {}, typeof model.vision === 'boolean' ? { vision: model.vision } : {}));
        }
        // Secret fields are not among the values, so a key in a saved or shared state is dropped.
        if (saved.values && typeof saved.values === 'object') {
          Object.keys(target.values).forEach((name) => {
            if (typeof saved.values[name] === 'string') target.values[name] = saved.values[name];
          });
          if (provider.kinds && !provider.kinds.some((kind) => kind.id === target.values.kind)) target.values.kind = provider.kinds[0].id;
        }
      });
    }
    if (raw.defaults && typeof raw.defaults === 'object') {
      Object.keys(state.defaults).forEach((name) => {
        if (typeof raw.defaults[name] === 'string') state.defaults[name] = raw.defaults[name];
      });
    }
    if (raw.ports && typeof raw.ports === 'object') {
      W.PORTS.forEach((port) => {
        const value = Number(raw.ports[port.key]);
        if (Number.isInteger(value) && value > 0 && value < 65536) state.ports[port.key] = value;
      });
    }
    if (Array.isArray(raw.users)) {
      state.users = raw.users.filter((user) => user && typeof user === 'object').map((user) => ({
        name: typeof user.name === 'string' ? user.name : '',
        password: typeof user.password === 'string' ? user.password : '',
        // Known roles only, in the catalog's order.
        roles: W.USER_ROLES.map((role) => role.id).filter((id) => Array.isArray(user.roles) && user.roles.includes(id)),
      }));
    }
    return state;
  };

  // The state for the browser's storage and for dial-wizard.json: only what W.normalizeState
  // keeps, which is never a secret. The page never asks for one anyway.
  W.publicState = function (state) {
    return W.normalizeState(JSON.parse(JSON.stringify(state)));
  };

  // What the user adds after the download, before the first start: each required secret of the
  // providers in use (one line in .env each), and Vertex AI's service account key file.
  // Returns [{env, label, provider}] and [{file, label, provider}] entries, in the catalog's order.
  W.keysToAdd = function (state, models) {
    const todo = [];
    W.usedProviders(state, models).forEach((listed) => {
      const provider = W.withKind(listed, state.providers[listed.id]);
      provider.fields.filter((field) => field.secret && W.providerField(provider, field).required).forEach((field) => {
        todo.push({ env: field.env, label: provider.title + ' ' + W.labelInText(field.label), provider: provider.title });
      });
      if (provider.credentialsFile) todo.push({ file: 'credentials/google.json', label: provider.title + ' service account key file', provider: provider.title });
    });
    return todo;
  };

  // ---------------------------------------------------------------------------------------------
  // Keycloak users
  // ---------------------------------------------------------------------------------------------

  const REALM_FILE = 'keycloak/realm-config.json';
  const realmTemplate = () => JSON.parse((root.DIAL_WIZARD_TEMPLATES || {})[REALM_FILE]);

  // The roles each client of the realm, that is each DIAL interface, defines:
  // { 'dial-chat': ['admin', 'user'], 'dial-admin-console': [...], ... }.
  let clientRoles = null;
  W.realmClientRoles = function () {
    if (!clientRoles) {
      const defined = realmTemplate().roles.client;
      clientRoles = {};
      Object.keys(defined).forEach((client) => {
        clientRoles[client] = defined[client].map((role) => role.name);
      });
    }
    return clientRoles;
  };

  // The client roles of a user with these roles: each role in every client that defines it.
  W.clientRolesOf = function (roles) {
    const result = {};
    const defined = W.realmClientRoles();
    Object.keys(defined).forEach((client) => {
      const own = defined[client].filter((role) => roles.includes(role));
      if (own.length) result[client] = own;
    });
    return result;
  };

  // The users the realm creates, with W.DEFAULT_USERS's text and the roles they have in any
  // client, in the order of W.USER_ROLES.
  W.defaultUsers = function () {
    const users = realmTemplate().users;
    return W.DEFAULT_USERS.map((user) => {
      const own = users.find((item) => item.username === user.name);
      const held = [].concat(...Object.values((own && own.clientRoles) || {}));
      return Object.assign({}, user, { roles: W.USER_ROLES.map((role) => role.id).filter((id) => held.includes(id)) });
    });
  };

  // The users added in the wizard that go into the setup: those with a name.
  W.addedUsers = (state) => state.users.filter((user) => user.name.trim()).map((user) => Object.assign({}, user, { name: user.name.trim() }));

  // The .env variable with an added user's password, which realm-config.json names as ${...}.
  W.userPasswordVar = (name) => 'DIAL_USER_' + name.trim().toUpperCase().replace(/[^A-Z0-9]/g, '_') + '_PASSWORD';

  // realm-config.json: the template as it is, and the added users after the default ones, built
  // like them. Keycloak fills each ${...} from its environment when it first starts.
  function buildRealm(c, template) {
    const users = W.addedUsers(c.state);
    if (!users.length) return template;
    const realm = JSON.parse(template);
    users.forEach((user) => {
      realm.users.push({
        username: user.name,
        enabled: true,
        emailVerified: true,
        requiredActions: [],
        email: 'no-reply-' + user.name + '@example.com',
        firstName: user.name,
        lastName: 'User',
        credentials: [{ type: 'password', value: '${' + W.userPasswordVar(user.name) + '}' }],
        clientRoles: W.clientRolesOf(user.roles),
        realmRoles: ['offline_access'],
      });
    });
    return JSON.stringify(realm, null, 2) + '\n';
  }

  // ---------------------------------------------------------------------------------------------
  // Components and their dependencies
  // ---------------------------------------------------------------------------------------------

  // Returns every component that runs: the required ones, the chosen ones and everything they
  // need. `neededBy[id]` lists the running components that need `id`.
  W.resolve = function (chosen) {
    const byId = {};
    W.COMPONENTS.forEach((component) => {
      byId[component.id] = component;
    });
    const running = new Set();
    const neededBy = {};
    function add(id, by) {
      if (!byId[id]) return;
      if (by) {
        neededBy[id] = neededBy[id] || [];
        if (!neededBy[id].includes(by)) neededBy[id].push(by);
      }
      if (running.has(id)) return;
      running.add(id);
      (byId[id].requires || []).forEach((required) => add(required, id));
    }
    W.COMPONENTS.filter((component) => component.required).forEach((component) => add(component.id));
    (chosen || []).forEach((id) => add(id));
    return { running: running, neededBy: neededBy, has: (id) => running.has(id) };
  };

  // ---------------------------------------------------------------------------------------------
  // Models
  // ---------------------------------------------------------------------------------------------

  // Every model that the chosen components and providers register in Core; see app/models.js.
  // Models get an icon from the Themes service when it runs.
  W.collectModels = function (state, components) {
    const themes = components.has('chat') || components.has('admin') || components.has('quick-apps');
    const iconBase = themes ? 'http://localhost:' + (state.ports.DIAL_THEMES_PORT || 8063) : null;
    return W.buildModels(state, components, iconBase);
  };

  // The model each role uses: the state's choice when it still exists, otherwise a sensible one.
  // The default chat model can come from any provider, Ollama's or another. The applications
  // follow it when it can do their job, and use another model when it cannot:
  //   agent   the AI Agent Sample calls tools: the default model when it can, else the first that can
  //   vision  the AI Agent Sample's picture model: the default model when it reads pictures,
  //           else Ollama's, else the first that does
  W.pickDefaults = function (state, models) {
    const chat = models.filter((model) => model.type === 'chat');
    const embedding = models.filter((model) => model.type === 'embedding');
    function pick(list, wanted, prefer) {
      if (list.some((model) => model.id === wanted)) return wanted;
      const preferred = list.find(prefer || (() => true));
      return preferred ? preferred.id : list.length ? list[0].id : '';
    }
    const chatModel = pick(chat, state.defaults.chat, (model) => model.tools);
    const current = chat.find((model) => model.id === chatModel);
    const vision = chat.filter((model) => model.vision);
    // With no model that calls tools, the agent stays on the default model: nothing is better.
    const toolModel = chat.find((model) => model.tools);
    return {
      chat: chatModel,
      judge: pick(chat, state.defaults.judge || chatModel, (model) => model.tools),
      embedding: pick(embedding, state.defaults.embedding),
      agent: current && current.tools ? chatModel : toolModel ? toolModel.id : chatModel,
      vision: pick(vision, state.defaults.vision, current && current.vision ? (model) => model.id === chatModel : (model) => model.provider === 'ollama'),
    };
  };

  // ---------------------------------------------------------------------------------------------
  // Files
  // ---------------------------------------------------------------------------------------------

  function buildConfig(c) {
    const config = { translators: W.usedTranslators(c.models), models: {}, applications: {}, interceptors: {}, keys: {}, roles: {} };
    c.models.forEach((model) => {
      config.models[model.id] = model.entry;
    });
    const chat = c.models.find((model) => model.id === c.defaults.chat);
    if (c.has('interceptor-sample') && chat) {
      const entry = JSON.parse(JSON.stringify(chat.entry));
      entry.displayName = chat.name + ' + pre/post interceptor';
      entry.description = 'The same ' + chat.name + ' model, wrapped by the pre-post-interceptor sample that adds a stage before and after the answer';
      // The interceptor sample handles Chat Completions only.
      delete entry.interfaces.openaiResponses;
      delete entry.interfaces.anthropicMessages;
      (entry.upstreams || []).forEach((upstream) => {
        if (upstream.interfaces) delete upstream.interfaces.openaiResponses;
      });
      entry.interceptors = ['pre-post-interceptor'];
      config.models[chat.id + '-with-interceptor'] = entry;
      config.interceptors['pre-post-interceptor'] = {
        interfaces: { openaiChatCompletions: { mode: 'passthrough', base_url: 'http://pre-post-interceptor:5041' } },
      };
    }
    if (c.has('essay-assistant')) {
      config.applications['essay-assistant-app'] = {
        displayName: 'Essay Assistant',
        description: 'Writes short essays using ' + (chat ? chat.name : 'your default model'),
        interfaces: { openaiChatCompletions: { mode: 'passthrough', base_url: 'http://essay-assistant-app:5026' } },
        features: { configurationEndpoint: 'http://essay-assistant-app:5026/openai/deployments/essay-assistant-app/configuration' },
        userRoles: ['user', 'admin', 'default'],
      };
    }
    if (c.has('agent-sample')) {
      config.applications['agent-app-sample'] = {
        displayName: 'AI Agent Sample',
        description: 'Assistant with DuckDuckGo web search and picture analysis',
        inputAttachmentTypes: IMAGE_TYPES.slice(),
        maxInputAttachments: 4,
        interfaces: { openaiChatCompletions: { mode: 'passthrough', base_url: 'http://agent-app-sample:5025' } },
        userRoles: ['admin', 'default'],
      };
    }
    config.keys.dial_api_key = { project: 'DIAL-DEMO', role: 'default' };
    if (c.has('evaluation')) config.keys.dial_evaluation_api_key = { project: 'DIAL-EVALUATION', role: 'default' };
    ['default', 'user', 'admin', 'ConfigAdmin'].forEach((role) => {
      config.roles[role] = { limits: {} };
    });
    Object.keys(config).forEach((section) => {
      if (!Object.keys(config[section]).length) delete config[section];
    });
    return config;
  }

  // Quotes a value the way Docker Compose reads .env files: single quotes are literal; double
  // quotes take \\, \" and \$ escapes. A value with no special characters stays bare.
  function envValue(value) {
    if (!/[\s#"'$\\]/.test(value)) return value;
    if (!value.includes("'")) return "'" + value + "'";
    return '"' + value.replace(/[\\"$]/g, (ch) => '\\' + ch) + '"';
  }

  function buildEnv(c) {
    const lines = [
      '# Settings for docker-compose.yml. Generated by the DIAL configuration wizard.',
      '# Docker Compose reads this file on every start. After a change, run: docker compose up --wait',
      '#',
      '# Never share this file: it can hold your API keys.',
    ];
    W.ENV_SECTIONS.forEach(([id, title, sectionNote]) => {
      const note = typeof sectionNote === 'function' ? sectionNote(c.state) : sectionNote;
      const vars = Array.from(c.vars.entries()).filter(([, item]) => item.section === id);
      // Ports read best in order.
      if (id === 'ports') vars.sort((a, b) => Number(a[1].value) - Number(b[1].value));
      if (!vars.length) return;
      lines.push('', '# --- ' + title + ' ' + '-'.repeat(Math.max(3, 74 - title.length)));
      if (note) note.split('\n').forEach((line) => lines.push('# ' + line));
      vars.forEach(([name, item]) => {
        if (item.comment) item.comment.split('\n').forEach((line) => lines.push('# ' + line));
        let value = item.value;
        if (id === 'credentials') {
          // The value typed in the wizard, or the default (such as the region) when it is empty.
          const owner = W.PROVIDERS.find((provider) => provider.fields.some((field) => field.env === name));
          if (owner) value = c.state.providers[owner.id].values[name] || item.value;
        }
        value = envValue(value);
        lines.push((item.commented ? '# ' : '') + name + '=' + value);
      });
    });
    return lines.join('\n') + '\n';
  }

  function urlList(c) {
    const urls = [];
    const port = (key) => c.portValue(key);
    if (c.has('chat')) urls.push(['DIAL Chat', 'http://localhost:' + port('DIAL_CHAT_PORT')]);
    if (c.has('admin')) urls.push(['DIAL Admin', 'http://localhost:' + port('DIAL_ADMIN_FRONTEND_PORT')]);
    // The editor signs in only inside Chat, which tells it how: its own address says "Log-in isn't available".
    if (c.has('quick-apps')) urls.push(['Quick Apps editor', null, 'In Chat: Catalog, Create, Quick App 2.0']);
    urls.push(['Core API', 'http://localhost:' + port('DIAL_CORE_PORT')]);
    if (c.has('keycloak')) urls.push(['Keycloak admin console', 'http://keycloak.localhost:' + port('KC_PORT') + '/admin']);
    if (c.has('mcp-gateway')) urls.push(['MCP Gateway', 'http://localhost:' + port('MCP_GATEWAY_PORT')]);
    if (c.has('scheduler')) urls.push(['Scheduler API', 'http://localhost:' + port('SCHEDULER_PORT') + '/docs']);
    if (c.has('analytics')) urls.push(['Analytics API', 'http://localhost:' + port('DIAL_ANALYTICS_PORT') + '/swagger-ui.html']);
    if (c.has('evaluation')) urls.push(['Evaluation API', 'http://localhost:' + port('EVALUATION_BACKEND_PORT') + '/swagger-ui.html']);
    if (c.has('agent-sample')) urls.push(['AI Agent Sample', 'http://localhost:' + port('AGENT_APP_PORT')]);
    if (c.has('ollama') && c.state.ollama.mode === 'docker') urls.push(['Ollama', 'http://localhost:' + port('OLLAMA_PORT')]);
    return urls;
  }

  // Approximate memory for the summary and the README. Ollama's models count only when Ollama
  // runs in Docker.
  W.estimate = function (services, models, state) {
    let memoryMb = 0;
    Object.keys(services).forEach((name) => {
      memoryMb += W.MEMORY_MB[name] || 0;
    });
    const ollama = models.filter((model) => model.provider === 'ollama');
    if (ollama.length && state.ollama.mode === 'docker') {
      memoryMb += 1024 * Math.max.apply(null, ollama.map((model) => model.memoryGb || 2));
    }
    const memoryGb = memoryMb / 1024;
    // A quarter on top, for peaks.
    return { memoryGb: memoryGb, dockerMemoryGb: Math.max(4, Math.ceil(memoryGb * 1.25)) };
  };

  // What the README says differently on each system: the terminal, its commands, and how Docker
  // gets its memory. Windows commands are for PowerShell.
  function systemText(state, memoryGb) {
    const os = state.os;
    const engine = W.mapsHostGateway(state);
    const windows = os === 'windows';
    // Containers write core-data/ and logs/ as root; on Docker Engine, the files on disk are root's.
    const sudo = engine ? 'sudo ' : '';
    const text = {
      shell: windows ? 'powershell' : 'sh',
      terminal: { mac: 'Terminal', windows: 'PowerShell', linux: 'a terminal' }[os],
      removeFile: (path) => windows ? 'Remove-Item ' + path.replace(/\//g, '\\') : sudo + 'rm ' + path,
      removeFolders: (paths) => windows ? 'Remove-Item -Recurse -Force ' + paths.join(', ') : sudo + 'rm -rf ' + paths.join(' '),
      hostsFile: windows ? '`C:\\Windows\\System32\\drivers\\etc\\hosts` (edit it as administrator)' : '`/etc/hosts`',
    };
    if (os === 'mac') {
      text.docker = [
        'Install [Docker Desktop](https://docs.docker.com/desktop/setup/install/mac-install/) and start it.',
        'In its **Settings → Resources**, give it at least **' + memoryGb + ' GB** of memory. Rancher Desktop',
        'and OrbStack work too.',
      ];
      text.memory = 'Give Docker at least ' + memoryGb + ' GB in Docker Desktop\'s **Settings → Resources**.';
    } else if (windows) {
      text.docker = [
        'Install [Docker Desktop](https://docs.docker.com/desktop/setup/install/windows-install/) with the',
        'WSL 2 backend, and start it. Docker gets its memory from WSL 2: by default, half of this',
        'computer\'s memory. It needs at least **' + memoryGb + ' GB**. To give it more, set `memory=' + memoryGb + 'GB` under',
        '`[wsl2]` in `%UserProfile%\\.wslconfig`, run `wsl --shutdown`, and start Docker Desktop again.',
      ];
      text.memory = 'Give WSL 2 at least ' + memoryGb + ' GB: `memory=' + memoryGb + 'GB` under `[wsl2]` in `%UserProfile%\\.wslconfig`, then `wsl --shutdown`.';
    } else if (engine) {
      text.docker = [
        'Install [Docker Engine](https://docs.docker.com/engine/install/) with the Compose plugin. Docker',
        'uses this computer\'s memory directly: keep at least **' + memoryGb + ' GB** free. To run `docker`',
        'without `sudo`, follow the [post-installation steps](https://docs.docker.com/engine/install/linux-postinstall/).',
      ];
      text.memory = 'This setup needs about ' + memoryGb + ' GB of free memory. Close other programs, or turn off components in the wizard.';
    } else {
      text.docker = [
        'Install [Docker Desktop](https://docs.docker.com/desktop/setup/install/linux/) and start it. In',
        'its **Settings → Resources**, give it at least **' + memoryGb + ' GB** of memory.',
      ];
      text.memory = 'Give Docker at least ' + memoryGb + ' GB in Docker Desktop\'s **Settings → Resources**.';
    }
    return text;
  }

  // Installing Ollama on this computer, as README lines of the numbered step.
  function hostOllamaSteps(state) {
    if (state.os === 'mac') {
      return [
        'Install Ollama from <https://ollama.com> and start it. DIAL downloads the models into it.',
        'Ollama on the Mac uses the GPU, so it is much faster than in Docker.',
      ];
    }
    if (state.os === 'windows') {
      return [
        'Install Ollama for Windows from <https://ollama.com>; it starts by itself. DIAL downloads',
        'the models into it. It uses an NVIDIA or AMD graphics card when there is one.',
      ];
    }
    const lines = [
      'Install Ollama: `curl -fsSL https://ollama.com/install.sh | sh`. DIAL downloads the models',
      'into it. It uses an NVIDIA or AMD graphics card when there is one.',
    ];
    if (W.mapsHostGateway(state)) {
      lines.push(
        'Ollama must accept connections from Docker. Run `sudo systemctl edit ollama`, add these',
        'lines, then run `sudo systemctl restart ollama`:',
        '',
        '```ini',
        '[Service]',
        'Environment="OLLAMA_HOST=0.0.0.0"',
        '```',
        '',
        'Ollama is then reachable from your network too, unless a firewall blocks port 11434.'
      );
    }
    return lines;
  }

  function buildReadme(c, services, estimate) {
    const L = [];
    const names = W.COMPONENTS.filter((component) => c.has(component.id)).map((component) => component.title);
    const chatModel = c.defaults.chat;
    const hostOllama = c.has('ollama') && c.state.ollama.mode === 'host';
    const os = c.state.os;
    const windows = os === 'windows';
    const engine = W.mapsHostGateway(c.state);
    const sys = systemText(c.state, estimate.dockerMemoryGb);
    const indent = (lines) => lines.map((line) => (line ? '   ' + line : ''));
    const core = 'http://localhost:' + c.portValue('DIAL_CORE_PORT');
    const systemTitle = W.SYSTEMS.find((item) => item.id === os).title;

    L.push('# DIAL', '');
    L.push('A DIAL setup made with the DIAL configuration wizard: ' + names.join(', ') + '.');
    L.push('The commands below are for ' + systemTitle + (windows ? ', in PowerShell' : '') + '.', '');
    L.push('## Start', '');
    let step = 1;
    L.push(step++ + '. ' + sys.docker[0], ...indent(sys.docker.slice(1)));
    if (hostOllama) {
      const ollama = hostOllamaSteps(c.state);
      L.push(step++ + '. ' + ollama[0], ...indent(ollama.slice(1)));
    }
    const keys = W.keysToAdd(c.state, c.models);
    if (keys.length) {
      L.push(step++ + '. Add your keys. The wizard never asks for them:', '');
      keys.forEach((item) => {
        if (item.env) L.push('   - `' + item.env + '` in `.env`, at its top: your ' + item.label + '.');
        else L.push('   - Save your ' + item.label + ' as `' + item.file + '` in this folder.');
      });
      L.push('');
      L.push('   While a key is empty, `docker compose up` stops and names it.' + (windows ? '' : ' Keep the file private:'));
      if (!windows) L.push('   `chmod 600 .env`.');
      L.push('');
    }
    L.push(step + '. In ' + sys.terminal + ', in this folder, run:', '');
    L.push('   ```' + sys.shell, '   docker compose up --wait --remove-orphans', '   ```', '');
    L.push('   The command finishes when DIAL is ready. The first start downloads the images, which takes');
    L.push('   a while. `--remove-orphans` stops services that an earlier setup with the same project');
    L.push('   name ran and this one does not.');
    L.push('');
    L.push('Then open:', '');
    L.push('| What | Where |', '| --- | --- |');
    urlList(c).forEach(([label, url, where]) => L.push('| ' + label + ' | ' + (url ? '<' + url + '>' : where) + ' |'));
    L.push('');
    if (c.has('keycloak')) {
      L.push('## Sign in', '');
      // A | in a password would end the table cell.
      const cell = (text) => '`' + String(text).replace(/\|/g, '\\|') + '`';
      const password = c.state.password || 'dial';
      const added = W.addedUsers(c.state);
      L.push('| User | Password | Roles | Can |', '| --- | --- | --- | --- |');
      W.defaultUsers().filter((user) => !user.component || c.has(user.component)).forEach((user) => {
        L.push('| `' + user.name + '` | ' + cell(password) + ' | ' + user.roles.join(', ') + ' | ' + user.can + ' |');
      });
      added.forEach((user) => {
        L.push('| `' + user.name + '` | ' + cell(user.password) + ' | ' + user.roles.join(', ') + ' | Added in the wizard: see the roles below |');
      });
      L.push('');
      if (added.length) {
        L.push('A user has each role in every interface that defines it. ' +
          W.USER_ROLES.map((role) => '`' + role.id + '`: ' + role.description.charAt(0).toLowerCase() + role.description.slice(1) + '.').join(' '), '');
      }
      L.push('The Keycloak admin console user is `admin`, with the password `KC_ADMIN_PASSWORD` from `.env`.');
      L.push('Keycloak creates these users, with these passwords, only on its first start.', '');
    } else {
      L.push('## Sign in', '');
      L.push('This setup has no web interface: Core takes API keys only. Add Keycloak and Chat in the');
      L.push('wizard to get one.', '');
    }
    L.push('## Call the API', '');
    L.push('```' + sys.shell);
    if (windows) {
      L.push('Invoke-RestMethod ' + core + '/openai/models -Headers @{ "api-key" = "dial_api_key" }');
      if (chatModel) {
        L.push('');
        L.push('$body = \'{"messages": [{"role": "user", "content": "Hello!"}]}\'');
        L.push('Invoke-RestMethod ' + core + '/openai/deployments/' + chatModel + '/chat/completions -Method Post `');
        L.push('  -Headers @{ "api-key" = "dial_api_key" } -ContentType "application/json" -Body $body');
      }
    } else {
      L.push('curl ' + core + '/openai/models -H "api-key: dial_api_key"');
      if (chatModel) {
        L.push('');
        L.push('curl ' + core + '/openai/deployments/' + chatModel + '/chat/completions \\');
        L.push('  -H "api-key: dial_api_key" -H "Content-Type: application/json" \\');
        L.push('  -d \'{"messages": [{"role": "user", "content": "Hello!"}]}\'');
      }
    }
    L.push('```', '');
    L.push('`dial_api_key` comes from `core/config.json`.', '');
    const chatModels = c.models.filter((model) => model.type === 'chat');
    if (chatModels.length) {
      // Claude models when there are any, otherwise the default model for every tier.
      const claude = (pattern) => (chatModels.find((model) => /claude/i.test(model.id) && pattern.test(model.id)) || {}).id;
      const tiers = {
        OPUS: claude(/opus/) || claude(/sonnet/) || chatModel,
        SONNET: claude(/sonnet/) || chatModel,
        HAIKU: claude(/haiku/) || claude(/sonnet/) || chatModel,
      };
      const env = (name, value) => (windows ? '$env:' + name + ' = "' + value + '"' : 'export ' + name + '="' + value + '"');
      L.push('## Use with Claude Code', '');
      L.push('Every chat model also serves the Anthropic Messages API: Claude and Fireworks AI models');
      L.push('natively, the others through a translator in Model Provider. So Claude Code can use any of');
      L.push('them:', '');
      L.push('```' + sys.shell);
      L.push(env('ANTHROPIC_BASE_URL', core + '/anthropic'));
      L.push(env('ANTHROPIC_API_KEY', 'dial_api_key'));
      Object.keys(tiers).forEach((tier) => L.push(env('ANTHROPIC_DEFAULT_' + tier + '_MODEL', tiers[tier])));
      L.push(windows ? 'Remove-Item Env:ANTHROPIC_AUTH_TOKEN -ErrorAction SilentlyContinue' : 'unset ANTHROPIC_AUTH_TOKEN');
      L.push('claude');
      L.push('```', '');
      L.push('Use deployment IDs from the table below. Small local models answer, but are too weak for');
      L.push('real coding work. See [Claude Code](https://docs.dialx.ai) in the DIAL documentation.', '');
    }
    if (c.models.length) {
      L.push('## Models', '');
      L.push('| Deployment ID | Model | Provider |', '| --- | --- | --- |');
      c.models.forEach((model) => {
        L.push('| `' + model.id + '`' + (model.id === chatModel ? ' (default)' : '') + ' | ' + (model.entry.overrideName || model.name) + ' | ' + model.providerTitle + ' |');
      });
      const interceptor = c.has('interceptor-sample') && chatModel;
      if (interceptor) L.push('| `' + chatModel + '-with-interceptor` | ' + chatModel + ', with the pre/post interceptor | Sample |');
      L.push('');
      const keyed = c.models.filter((model) => model.provider !== 'ollama');
      if (keyed.length) {
        L.push('Keys and other credentials are in `.env`. On the first start, the importer, `core-config-apply`,');
        L.push('stores each key in Core, as the upstream key of the models that use it. After you change a');
        L.push('key in `.env`, run `docker compose up --wait`: the importer stores the new key in those models,');
        L.push('replacing the changes made to them in DIAL Admin. Core never shows a stored key, not even in');
        L.push('DIAL Admin: to check one, call its models.', '');
        L.push('## Check your models', '');
        L.push('Each command calls one model through Core:', '');
        L.push('```' + sys.shell);
        keyed.forEach((model, index) => {
          const embedding = model.type === 'embedding';
          const path = core + '/openai/deployments/' + model.id + (embedding ? '/embeddings' : '/chat/completions');
          const body = embedding ? '{"input": ["hello"]}' : '{"messages": [{"role": "user", "content": "Hello!"}], "max_tokens": 20}';
          if (index) L.push('');
          if (windows) {
            L.push('Invoke-RestMethod ' + path + ' -Method Post `');
            L.push('  -Headers @{ "api-key" = "dial_api_key" } -ContentType "application/json" -Body \'' + body + '\'');
          } else {
            L.push('curl ' + path + ' \\');
            L.push('  -H "api-key: dial_api_key" -H "Content-Type: application/json" -d \'' + body + '\'');
          }
        });
        L.push('```', '');
        L.push('| Answer | What it means |', '| --- | --- |');
        L.push('| An answer, or embeddings | The key works. |');
        L.push('| An error from the provider, such as 401 or 403 about the key | The provider rejects the key. Fix it in `.env`, then run `docker compose up --wait`. |');
        L.push('| An error from the provider about the model | The provider does not serve this model ID, or not with this key. |');
        L.push('| `404` from Core | The model is not in Core. See `docker compose logs core-config-apply`. |', '');
      }
    } else if (!c.has('model-provider')) {
      L.push('## Models', '', 'This setup has no Model Provider, so it has no models.', '');
    }
    if (c.has('scheduler')) {
      // Without both steps, Chat's Scheduled tasks says "Limited access" and creating a task fails.
      const consent = core + '/v1/applications/public/dial_scheduler/external-services/dial-native/consent';
      L.push('## Scheduled tasks', '');
      L.push('**Scheduled tasks** in Chat run applications on a schedule, on your behalf while you are');
      L.push('away. They need two permissions, once. Until then, the page says **Limited access**.', '');
      L.push('1. Allow the Scheduler application to use the offline sign-in of users. Run once:', '');
      L.push('   ```' + sys.shell);
      if (windows) {
        L.push('   Invoke-RestMethod ' + consent + ' -Method Post `');
        L.push('     -Headers @{ "api-key" = "dial_admin_api_key" }');
      } else {
        L.push('   curl --fail -X POST ' + consent + ' \\');
        L.push('     -H "api-key: dial_admin_api_key"');
      }
      L.push('   ```', '');
      L.push('   `dial_admin_api_key` comes from `core/admin-key.json`.');
      L.push('2. In Chat, open **Scheduled tasks**, and click **Log in** in the **Log in required** notice.');
      L.push('   Each user does this once.', '');
      L.push('Scheduler\'s REST API is at `' + core + '/v1/deployments/applications/public/dial_scheduler/route/v1/schedules/`.');
      L.push('Call it through Core, so that Scheduler knows who is calling. Its own port serves the API');
      L.push('documentation.', '');
    }
    const importer = W.usesImporter(c.components);
    if (importer) {
      L.push('## How the models get into Core', '');
      L.push('`core-config-apply` is a one-shot service: the shell script `core/config-apply/apply-config.sh`,');
      L.push('in an Alpine image with `curl` and `jq` (`core/config-apply/Dockerfile`). On every start, it:', '');
      L.push('1. Waits until Core is healthy.');
      L.push('2. Fills each `${NAME}` in `core/config.json` from its environment: the keys from `.env`. It stops,');
      L.push('   and names the variable, when one is empty.');
      L.push('3. Sends the models, applications, keys and roles to Core\'s `POST /v1/admin/apply`, with the');
      L.push('   admin key from `core/admin-key.json`. Core stores them, so DIAL Admin can change them.');
      L.push('4. Lists the file in `core-data/core-config-apply.json`, with a fingerprint (SHA-256) of each');
      L.push('   key, not the key, and exits.', '');
      L.push('Later starts skip a file it has applied, so the changes made in DIAL Admin are kept. Only the');
      L.push('models whose key changed in `.env` are applied again. `docker compose logs core-config-apply`');
      L.push('shows what it did.', '');
    }
    L.push('## Change the setup', '');
    if (importer) {
      L.push('- **Models, applications, keys and roles**: change them in DIAL Admin' + (c.has('admin') ? '' : ' (add Admin in the wizard)') + ', or through');
      L.push('  Core\'s API. Core keeps them in `core-data/`.');
      if (c.models.some((model) => model.provider !== 'ollama')) {
        L.push('- **Provider keys**: change them in `.env`, then run `docker compose up --wait`.');
      }
      L.push('- **`core/config.json`** is applied only on the first start, and listed in');
      L.push('  `core-data/core-config-apply.json`. To apply it again, overwriting the changes made in');
      L.push('  Admin to the same entities, run:', '');
      L.push('  ```' + sys.shell, '  ' + sys.removeFile('core-data/core-config-apply.json'), '  docker compose up --wait', '  ```', '');
    } else {
      L.push('- **API keys and roles**: Core reads them from `core/config.json` on every start. After a');
      L.push('  change, run `docker compose restart core`.');
    }
    const defaultUsers = W.defaultModelUsers(c.components);
    if (chatModel && defaultUsers.length) {
      L.push('- **The default model**: `' + chatModel + '`, used by ' + W.joinList(defaultUsers) + '. To use another one,');
      L.push('  set `DEFAULT_DEPLOYMENT` in `.env` to a deployment ID from the table above, then run');
      L.push('  `docker compose up --wait`.');
      if (c.has('interceptor-sample')) {
        L.push('  The `' + chatModel + '-with-interceptor` model keeps wrapping `' + chatModel + '`: it is in `core/config.json`.');
      }
    }
    L.push('- **Ports, passwords and versions**: edit `.env`, then run `docker compose up --wait`.');
    L.push('- **Other components**: open this folder\'s `dial-wizard.json` with **Open a setup** in the wizard,');
    L.push('  download the new setup, and copy this folder\'s `core-data/` into it to keep your chats.', '');
    L.push('## Stop', '');
    L.push('```' + sys.shell, 'docker compose down', '```', '');
    L.push('Your chats and models are kept for the next start. To start from scratch, also delete the');
    L.push('Docker volumes and Core\'s data:', '');
    L.push('```' + sys.shell, 'docker compose down --volumes', sys.removeFolders(['core-data', 'logs']), '```', '');
    if (engine) {
      L.push('Containers write `core-data/` and `logs/` as root, so deleting them takes `sudo`.', '');
    }
    L.push('## Troubleshooting', '');
    L.push('| Problem | What to do |', '| --- | --- |');
    L.push('| A port is already allocated | Another program, or another DIAL setup, uses it. Stop the other setup with `docker compose down` in its folder, or change the port in `.env`. |');
    if (W.keysToAdd(c.state, c.models).some((item) => item.env)) {
      L.push('| `required variable … is missing a value` | That key is still empty in `.env`. Add it, then run the command again. Every `docker compose` command needs it, even `down`. |');
    }
    if (c.models.some((model) => model.provider !== 'ollama')) {
      L.push('| A provider\'s model answers 401 or 403 | The provider rejects the key. Fix it in `.env`, then run `docker compose up --wait`. See **Check your models**. |');
    }
    if (engine) L.push('| `permission denied` on `/var/run/docker.sock` | Run the command with `sudo`, or add yourself to the `docker` group: `sudo usermod -aG docker $USER`, then sign out and in again. |');
    if (c.has('keycloak')) L.push('| The sign-in page does not open | Your system must resolve `keycloak.localhost` to your computer. Add the line `127.0.0.1 keycloak.localhost` to ' + sys.hostsFile + '. |');
    if (c.has('chat') || c.has('admin')) L.push('| `431 Request Header Fields Too Large` | Clear the cookies of `localhost` in your browser, then sign in again. |');
    L.push('| Services stop or restart by themselves | Docker has too little memory. ' + sys.memory + ' |');
    if (os === 'mac' && W.AMD64_ONLY.some((name) => services[name])) {
      L.push('| Very slow on an Apple Silicon Mac | Some images have no ARM build yet. Turn on **Use Rosetta for x86_64/amd64 emulation** in Docker Desktop\'s **Settings → General**. |');
    }
    if (hostOllama) {
      L.push('| `ollama-init` says Ollama is not running | Start Ollama on this computer, then run `docker compose up --wait` again. |');
      if (engine) L.push('| `ollama-init` says Ollama is not running, but it is | Ollama listens only on localhost: set `OLLAMA_HOST=0.0.0.0`, as in **Start**. With a firewall such as ufw, also allow Docker\'s networks: `sudo ufw allow from 172.16.0.0/12 to any port 11434`. |');
    } else if (c.has('ollama')) {
      L.push('| `ollama-init` fails | It needs internet access the first time. Check `docker compose logs ollama-init`, then run `docker compose up --wait` again. |');
    }
    if (importer) L.push('| `core-config-apply` fails | `docker compose logs core-config-apply` names each entity that Core rejected, and why. |');
    if (c.has('keycloak')) L.push('| You changed a password in `.env`, but the old one still works | Keycloak reads passwords only on its first start. Change it in the Keycloak admin console. |');
    if (c.has('keycloak')) L.push('| A user added in the wizard after the first start cannot sign in | Keycloak creates users only on its first start. Add the user in the Keycloak admin console. |');
    L.push('');
    L.push('See what a service does with `docker compose logs <service>`, and the status of all services');
    L.push('with `docker compose ps -a`.', '');
    L.push('## Files', '');
    L.push('| File | What it is |', '| --- | --- |');
    L.push('| `docker-compose.yml` | Which services run, and how they connect |');
    L.push('| `.env` | Your provider keys, ports, passwords and model choices |');
    L.push('| `core/` | Core\'s settings, and `config.json` with the models and applications to register |');
    if (importer) L.push('| `core/config-apply/` | The importer, `core-config-apply`: see **How the models get into Core** |');
    if (W.usedProviders(c.state, c.models).some((provider) => provider.credentialsFile)) L.push('| `credentials/google.json` | Your Vertex AI service account key file, which you save there |');
    if (c.has('keycloak')) L.push('| `keycloak/realm-config.json` | Users, passwords and sign-in clients |');
    if (c.has('analytics')) L.push('| `analytics/` | Log shipping, databases and the dashboard catalog |');
    if (c.has('evaluation')) L.push('| `evaluation/` | Evaluation database setup |');
    if (c.has('mcp-gateway')) L.push('| `mcp-gateway/` | Gateway key setup and routing |');
    if (c.has('essay-assistant') || c.has('agent-sample') || c.has('interceptor-sample')) L.push('| `samples/` | Source of the sample applications. After a change, run `docker compose up --wait --build` |');
    L.push('| `dial-wizard.json` | Your choices in the wizard, without keys. Open it there with **Open a setup** to change this setup |');
    L.push('| `core-data/`, `logs/` | Core\'s storage and request logs, created on the first start |');
    L.push('');
    L.push('Learn more in the [DIAL documentation](https://docs.dialx.ai).');
    return L.join('\n') + '\n';
  }

  // ---------------------------------------------------------------------------------------------
  // Validation
  // ---------------------------------------------------------------------------------------------

  // Problems that make the setup fail ("error") or lose a feature ("warning").
  W.validate = function (state, components, models, defaults) {
    const problems = [];
    const add = (level, text) => problems.push({ level: level, text: text });
    const chat = models.filter((model) => model.type === 'chat');
    const project = String(state.project || '');
    if (!/^[a-z0-9][a-z0-9_-]*$/.test(project)) {
      add('error', 'The project name must start with a lowercase letter or digit, and hold only lowercase letters, digits, "-" and "_".');
    }
    if (!components.has('model-provider')) {
      add('warning', 'Without Model Provider, Core has no models. Choose it to chat or call models.');
    } else if (components.has('ollama') && !models.some((model) => model.provider === 'ollama')) {
      add('warning', 'Local models (Ollama) is on, but none of its models is chosen. Choose one under Models, or turn Ollama off.');
    } else if (!models.length && !W.PROVIDERS.some((provider) => state.providers[provider.id].enabled && !state.providers[provider.id].models.length)) {
      // A provider that is on without models has its own warning below.
      add('warning', 'No models yet: choose Ollama models, or turn on a provider, under Models.');
    }
    const needsChatModel = ['quick-apps', 'evaluation', 'essay-assistant', 'agent-sample', 'interceptor-sample']
      .filter((id) => components.has(id));
    if (needsChatModel.length && !chat.length) {
      const titles = needsChatModel.map((id) => W.COMPONENTS.find((c) => c.id === id).title);
      add('error', W.joinList(titles) + ' need' + (titles.length === 1 ? 's' : '') + ' a chat model. Choose one under Models.');
    }
    if (components.has('evaluation') && !defaults.embedding) {
      // Name the embedding models one click away: those the turned-on providers suggest.
      const offers = W.PROVIDERS.filter((provider) => state.providers[provider.id].enabled)
        .map((provider) => W.withKind(provider, state.providers[provider.id]))
        .map((provider) => [provider, provider.models.find((model) => model.type === 'embedding')])
        .filter(([, model]) => model)
        .map(([provider, model]) => model.id + ' under ' + provider.title);
      if (components.has('ollama')) offers.unshift('all-minilm under Local models (Ollama)');
      add('error', 'Evaluation needs an embedding model. ' + (offers.length
        ? 'Choose ' + offers.join(', or ') + '.'
        : 'Add Ollama with all-minilm, or turn on a provider and choose its embedding model.'));
    }
    const needTools = ['quick-apps', 'agent-sample'].filter((id) => components.has(id)).map((id) => W.COMPONENTS.find((c) => c.id === id).title);
    if (needTools.length && chat.length && !chat.some((model) => model.tools)) {
      add('warning', W.joinList(needTools) + ' need' + (needTools.length === 1 ? 's' : '') + ' a model that can call tools, such as qwen2.5 in Ollama, or a model from OpenAI or Anthropic.');
    } else if (components.has('quick-apps') && defaults.chat && defaults.chat !== defaults.agent) {
      // Quick Apps always run on the default model; the AI Agent Sample picks another by itself.
      add('warning', 'Quick Apps use the default model, ' + defaults.chat + ', which cannot call tools. Choose a model that can, such as ' + defaults.agent + ', as the default model.');
    }
    if (components.has('agent-sample') && chat.length && !defaults.vision) {
      add('warning', 'The AI Agent Sample has no model that reads pictures, so picture analysis will not work. Add llava, or a model from OpenAI, Anthropic or Gemini.');
    }
    W.PROVIDERS.forEach((listed) => {
      const settings = state.providers[listed.id];
      if (!settings.enabled) return;
      const provider = W.withKind(listed, settings);
      if (!settings.models.length) add('warning', provider.title + ' is turned on, but has no models.');
      const url = String(settings.values.url || '').trim().replace(/\/+$/, '');
      if (provider.id === 'openai-compatible' && !url) {
        add('warning', provider.kind === 'azure'
          ? 'Enter the base URL of your Azure AI Foundry resource, or turn it off.'
          : 'Enter the base URL of your OpenAI-compatible server, or turn it off.');
      } else if (provider.kind === 'azure' && !/\/openai(\/v1)?$/.test(url)) {
        add('warning', 'Azure AI Foundry\'s base URL ends in /openai/v1, such as https://<resource>.services.ai.azure.com/openai/v1.');
      }
      // Keys are never typed here: the summary and the README list them (W.keysToAdd). The other
      // required fields, such as Vertex AI's project ID, are.
      const missing = provider.fields.filter((field) => field.env && !field.secret && W.providerField(provider, field).required &&
        !String(settings.values[field.env] || '').trim());
      if (missing.length) {
        add('warning', provider.title + ': enter the ' + W.joinList(missing.map((field) => W.labelInText(field.label))) +
          ', or add ' + (missing.length === 1 ? 'it' : 'them') + ' to .env before the first start.');
      }
    });
    W.PORTS.forEach((port) => {
      const value = state.ports[port.key] || port.port;
      const other = W.PORTS.find((item) => item !== port && (state.ports[item.key] || item.port) === value);
      if (other && W.PORTS.indexOf(other) > W.PORTS.indexOf(port)) add('error', port.label + ' and ' + other.label + ' use the same port, ' + value + '.');
    });
    // Users added in the wizard: only Keycloak has users. A problem is said once, even when it
    // fits several users.
    if (components.has('keycloak')) {
      const said = new Set();
      const once = (text) => {
        if (!said.has(text)) add('error', text);
        said.add(text);
      };
      const defaults = W.DEFAULT_USERS.map((user) => user.name);
      const seen = new Map();
      state.users.forEach((user) => {
        const name = user.name.trim();
        if (!name) {
          once('An added user has no name. Enter one under Users and ports, or remove the user.');
          return;
        }
        // A deliberately strict rule for Keycloak user names: lowercase, so the name stays as it
        // is typed, and 3 characters or more.
        if (!/^[a-z0-9][a-z0-9._-]{2,}$/.test(name)) {
          once('The user name "' + name + '" must have 3 or more characters: lowercase letters, digits, ".", "-" and "_". Change it under Users and ports.');
        } else if (defaults.includes(name)) {
          once('"' + name + '" is a default user already. Choose another name under Users and ports.');
        } else {
          const variable = W.userPasswordVar(name);
          const twin = seen.get(variable);
          if (twin === name) once('Two added users are named "' + name + '". Rename one under Users and ports.');
          else if (twin) once('The users "' + twin + '" and "' + name + '" would share the .env variable ' + variable + '. Rename one under Users and ports.');
          else seen.set(variable, name);
        }
        if (!user.password) once('The user "' + name + '" has no password. Enter one under Users and ports.');
        if (!user.roles.length) once('The user "' + name + '" has no role. Choose one under Users and ports.');
      });
    }
    // Errors block the download: they come first.
    return problems.filter((problem) => problem.level === 'error').concat(problems.filter((problem) => problem.level !== 'error'));
  };

  // ---------------------------------------------------------------------------------------------
  // Everything together
  // ---------------------------------------------------------------------------------------------

  // Returns {files: [{path, content}], services, models, defaults, components, problems, estimate,
  // urls, keys}. `keys`: what the user adds after the download (W.keysToAdd).
  W.generate = function (inputState) {
    const state = W.normalizeState(inputState);
    const components = W.resolve(state.components);
    const models = W.collectModels(state, components);
    const defaults = W.pickDefaults(state, models);
    const c = new W.Context(state, components, models, defaults);
    const services = W.buildServices(c);
    const problems = W.validate(state, components, models, defaults);
    const estimate = W.estimate(services, models, state);
    const templates = root.DIAL_WIZARD_TEMPLATES || {};
    const files = [];
    const file = (path, content) => files.push({ path: path, content: content });

    const compose = {
      '#1': 'DIAL: ' + W.COMPONENTS.filter((component) => components.has(component.id)).map((component) => component.title).join(', ') + '.\n' +
        'Made with the DIAL configuration wizard. See README.md.\n\n' +
        'Start:  docker compose up --wait --remove-orphans      Stop:  docker compose down',
      name: state.project || 'dial',
      services: W.arrangeServices(services),
    };
    const volumes = W.collectVolumes(services);
    if (Object.keys(volumes).length) compose.volumes = volumes;

    file('README.md', buildReadme(c, services, estimate));
    file('docker-compose.yml', W.yaml.stringify(compose));
    file('.env', buildEnv(c));
    file('.gitignore', '.env\ncredentials/\ncore-data/\nlogs/\n');
    // The choices, without keys: "Open a setup" in the wizard reads it back.
    file('dial-wizard.json', JSON.stringify(W.publicState(state), null, 2) + '\n');

    // Core
    file('core/config.json', JSON.stringify(buildConfig(c), null, 2) + '\n');
    ['core/settings.json', 'core/gflog.xml', 'core/admin-key.json'].forEach((path) => file(path, templates[path]));
    if (W.usesImporter(components)) {
      ['core/config-apply/Dockerfile', 'core/config-apply/apply-config.sh'].forEach((path) => file(path, templates[path]));
    }
    if (components.has('quick-apps')) {
      file('core/quick-apps-schemas.json', String(templates['core/quick-apps-schemas.json'])
        .replace('http://localhost:8057', 'http://localhost:' + c.portValue('QUICKAPPS_FRONTEND_PORT')));
    }
    if (components.has('scheduler')) file('core/scheduler.json', templates['core/scheduler.json']);

    // Other services' files
    const folders = [];
    if (components.has('keycloak')) folders.push('keycloak/');
    if (components.has('analytics')) folders.push('analytics/');
    if (components.has('evaluation')) folders.push('evaluation/');
    if (components.has('mcp-gateway')) folders.push('mcp-gateway/');
    if (components.has('essay-assistant')) folders.push('samples/essay_assistant_app/');
    if (components.has('agent-sample')) folders.push('samples/agent_app_sample/');
    if (components.has('interceptor-sample')) folders.push('samples/pre_post_interceptor_sample/');
    Object.keys(templates).sort().forEach((path) => {
      if (!folders.some((folder) => path.startsWith(folder))) return;
      file(path, path === REALM_FILE ? buildRealm(c, templates[path]) : templates[path]);
    });

    return {
      state: state,
      files: files,
      services: services,
      models: models,
      defaults: defaults,
      components: components,
      problems: problems,
      estimate: estimate,
      urls: urlList(c),
      keys: W.keysToAdd(state, models),
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
