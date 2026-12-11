// The Docker Compose services of a setup, and the .env variables they read.
//
// buildServices(context) returns one Compose service definition per running service. Every
// setting that connects two services is added only when both run: for example, Chat gets the
// Scheduler settings only when Scheduler is chosen. A "#" key holds the comment written above
// the service; keys that start with "# " become comments inside it (see yaml.js).
(function (root) {
  'use strict';

  const W = (root.DialWizard = root.DialWizard || {});
  // ---------------------------------------------------------------------------------------------
  // Generation context: .env variables and ports
  // ---------------------------------------------------------------------------------------------

  // The provider keys come first: they are the one thing to fill in before the first start.
  const ENV_SECTIONS = [
    ['credentials', 'Provider keys and credentials', () => 'Add your keys here before the first start: the wizard page never asks for them. While a\n' +
      'required one is empty, docker compose up refuses to start and names it. Later, after you\n' +
      'change a key here, docker compose up --wait stores it again in the models that use it.\n' +
      'Only the importer and Model Provider read these. Never share this file.'],
    ['models', 'Models', 'Core deployment IDs from core/config.json.'],
    ['ports', 'Ports on localhost', 'Change one if another program already uses it.'],
    ['ollama', 'Ollama', null],
    ['secrets', 'Local development passwords and secrets', (state) => 'Generate your own values with: ' + (state.os === 'windows'
      ? "-join (1..32 | ForEach-Object { '{0:x2}' -f (Get-Random -Maximum 256) })"
      : 'openssl rand -hex 32')],
    ['versions', 'Image versions', 'docker-compose.yml pins versions tested together. To try another one,\nuncomment its line and change it.'],
  ];

  function Context(state, components, models, defaults) {
    this.state = state;
    this.components = components;
    this.models = models;
    this.defaults = defaults;
    this.vars = new Map();
  }

  // Registers a .env variable and returns the Compose reference to it, with its default.
  Context.prototype.v = function (name, value, section, comment, options) {
    if (!this.vars.has(name)) {
      this.vars.set(name, { value: String(value), section: section, comment: comment || null, commented: !!(options && options.commented) });
    }
    return '${' + name + ':-' + value + '}';
  };

  // A variable that follows another unless it is set itself. The Compose reference reads
  // ${NAME:-${FOLLOWED:-value}}, and .env holds NAME commented out, to be uncommented to override.
  Context.prototype.follows = function (name, followed, value, section, comment) {
    const inner = this.v(followed, value, section);
    this.v(name, value, section, comment, { commented: true });
    return '${' + name + ':-' + inner + '}';
  };

  // A variable that must have a value. The Compose reference reads ${NAME:?message}: while NAME
  // is empty, every docker compose command stops with "required variable NAME is missing a
  // value: message".
  Context.prototype.required = function (name, message, section, comment) {
    if (!this.vars.has(name)) this.vars.set(name, { value: '', section: section, comment: comment || null, commented: false });
    return '${' + name + ':?' + message + '}';
  };

  // A provider's .env variable, one of its `env` fields (app/catalog.js), for its chosen kind.
  // Required unless the field is optional or has a default.
  Context.prototype.providerVar = function (listed, name) {
    const settings = this.state.providers[listed.id];
    const provider = W.withKind(listed, settings);
    const field = provider.fields.find((item) => item.env === name);
    const info = W.providerField(provider, field, settings);
    if (info.required) return this.required(name, info.message, 'credentials', info.comment);
    return this.v(name, info.fallback, 'credentials', info.comment);
  };

  // The providers that are on and register at least one model. Only their keys and credentials
  // go into the setup.
  W.usedProviders = (state, models) => W.PROVIDERS.filter((provider) => state.providers[provider.id].enabled &&
    models.some((model) => model.provider === provider.id));

  // A field's label inside a sentence: "Region" becomes "region", "API key" stays.
  W.labelInText = (label) => (/^[A-Z][a-z]/.test(label) ? label.charAt(0).toLowerCase() + label.slice(1) : label);

  // What the setup says about one `env` field of a provider (as W.withKind gives it): whether
  // Docker Compose requires it, its value when it is empty, the comment above it in .env, and
  // what Compose says while it is missing. The page shows the same.
  W.providerField = function (provider, field, settings) {
    const label = W.labelInText(field.label);
    const required = !field.optional && !field.value;
    const fallback = (settings && settings.values[field.env]) || field.value || (field.secret && provider.keyDefault) || '';
    // "Create a key at console.anthropic.com." from the provider's help, when it says where.
    const where = /^Create /.test(provider.help || '') ? ' ' + provider.help.split('. ')[0].replace(/\.$/, '') + '.' : '';
    let note = '';
    if (field.optional) note = fallback ? ' Leave ' + fallback + ' if the server needs no key.' : ' Optional.';
    return {
      required: required,
      fallback: required ? '' : fallback,
      comment: provider.title + ' ' + label + '.' + where + note,
      message: 'add your ' + provider.title + ' ' + label + ' to .env',
    };
  };

  Context.prototype.version = function (name) {
    return this.v(name, W.VERSIONS[name], 'versions', null, { commented: true });
  };

  Context.prototype.portValue = function (key) {
    const port = W.PORTS.find((item) => item.key === key);
    return this.state.ports[key] || port.port;
  };

  Context.prototype.port = function (key) {
    const port = W.PORTS.find((item) => item.key === key);
    return this.v(key, this.portValue(key), 'ports', port.note);
  };

  Context.prototype.has = function (id) {
    return this.components.has(id);
  };

  // ---------------------------------------------------------------------------------------------
  // Services
  // ---------------------------------------------------------------------------------------------

  const healthy = { condition: 'service_healthy' };
  const started = { condition: 'service_started' };
  const completed = { condition: 'service_completed_successfully' };

  function nodeHealth(port, interval, retries) {
    return {
      test: ['CMD', 'node', '-e', "fetch('http://localhost:" + port + "/api/health', {signal: AbortSignal.timeout(3000)}).then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"],
      interval: interval || '5s', timeout: '5s', retries: retries || 20, start_period: '30s',
    };
  }

  function pythonHealth(url, extra) {
    return Object.assign({
      test: ['CMD', 'python', '-c', "import urllib.request; urllib.request.urlopen('" + url + "', timeout=3)"],
      interval: '10s', timeout: '5s', retries: 10,
    }, extra || {});
  }

  function keycloakUrls(c) {
    const kc = c.port('KC_PORT');
    return {
      port: kc,
      issuer: 'http://keycloak.localhost:' + kc + '/realms/dial',
      internal: 'http://keycloak:' + kc + '/realms/dial',
      secret: c.v('AUTH_KEYCLOAK_SECRET', 'keycloak_secret', 'secrets'),
    };
  }

  // The importer registers models, applications and Scheduler in Core's storage. Without them,
  // Core reads core/config.json (API keys and roles) itself, and no one-shot service is needed:
  // `docker compose up --wait` fails when a one-shot service exits that nothing waits for.
  W.usesImporter = (components) => components.has('model-provider') || components.has('scheduler');

  function buildServices(c) {
    const s = {};
    const importer = W.usesImporter(c.components);
    // Docker Desktop, Rancher Desktop and OrbStack resolve host.docker.internal to this computer
    // themselves; mapping it to host-gateway there would point it at Docker's own network instead.
    // Docker Engine on Linux has no such name, so it gets the mapping.
    const hostAccess = (comment) => (W.mapsHostGateway(c.state)
      ? { ['# hosts']: comment + '\nDocker Engine on Linux needs host.docker.internal mapped to this computer.', extra_hosts: ['host.docker.internal:host-gateway'] }
      : {});
    const kc = c.has('keycloak') ? keycloakUrls(c) : null;
    const chatUrl = c.has('chat') ? 'http://localhost:' + c.port('DIAL_CHAT_PORT') : null;
    const adminUrl = c.has('admin') ? 'http://localhost:' + c.port('DIAL_ADMIN_FRONTEND_PORT') : null;
    const quickAppsUrl = c.has('quick-apps') ? 'http://localhost:' + c.port('QUICKAPPS_FRONTEND_PORT') : null;
    const gatewayUrl = c.has('mcp-gateway') ? 'http://localhost:' + c.port('MCP_GATEWAY_PORT') : null;
    // The default model, from any provider: Ollama or another. One variable, DEFAULT_DEPLOYMENT,
    // sets it for Chat and for the applications that use it.
    const defaultModel = c.defaults.chat;
    const defaultUsers = W.defaultModelUsers(c.components);
    const defaultVar = () => c.v('DEFAULT_DEPLOYMENT', defaultModel, 'models',
      'The default model, a deployment ID from core/config.json. Used by ' + W.joinList(defaultUsers) + '.\n' +
      'To change it, edit this line and run: docker compose up --wait');
    const loggingSalt = c.v('DIAL_CORE_LOGGING_SALT', 'local-development-logging-salt', 'secrets');
    const sessionSecret = () => c.v('AUTH_SESSION_SECRET', '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef', 'secrets', 'Exactly 64 hex characters.');

    // --- Core -------------------------------------------------------------------------------
    const configFiles = ['/opt/config/admin-key.json'];
    if (!importer) configFiles.push('/opt/config/config.json');
    if (c.has('quick-apps')) configFiles.push('/opt/config/quick-apps-schemas.json');
    const coreEnv = {
      '# settings': 'Server settings, and where Core writes its request logs (/app/log).',
      AIDIAL_SETTINGS: '/opt/config/settings.json',
      JAVA_OPTS: '-Dgflog.config=/opt/config/gflog.xml',
      '# config': importer
        ? 'Core reads only the admin key from a file; core-config-apply stores the other entities.'
        : 'Core reads the admin key, and the API keys and roles in config.json, from these files.',
      'aidial.config.files': JSON.stringify(configFiles).replace(/,/g, ', '),
      '# apps': 'List custom applications in Chat.',
      'aidial.applications.includeCustomApps': 'true',
    };
    if (kc) {
      Object.assign(coreEnv, {
        '# keycloak': 'Users sign in with Keycloak; Core validates their tokens.',
        'aidial.identityProviders.keycloak.jwksUrl': kc.internal + '/protocol/openid-connect/certs',
        'aidial.identityProviders.keycloak.rolePath': 'roles',
        'aidial.identityProviders.keycloak.issuerPattern': 'http://keycloak\\.localhost:' + kc.port + '/realms/dial',
        'aidial.identityProviders.keycloak.loggingKey': 'sub',
        'aidial.identityProviders.keycloak.loggingSalt': loggingSalt,
      });
    } else {
      Object.assign(coreEnv, {
        '# no-keycloak': 'No sign-in: Core takes API keys only. Core needs at least one identity provider,\nso this one matches no token.',
        'aidial.identityProviders.api-keys-only.jwksUrl': 'http://127.0.0.1:1/no-identity-provider',
        'aidial.identityProviders.api-keys-only.rolePath': 'roles',
        'aidial.identityProviders.api-keys-only.issuerPattern': '^$',
      });
    }
    if (c.has('scheduler')) {
      Object.assign(coreEnv, {
        '# offline': 'Scheduler runs tasks while users are away with their offline credentials,\nwhich Core gets through this Keycloak client.',
        'aidial.identityProviders.keycloak.offlineClient.clientId': 'dial-chat',
        'aidial.identityProviders.keycloak.offlineClient.clientSecret': kc.secret,
        'aidial.identityProviders.keycloak.offlineClient.authorizationEndpoint': kc.issuer + '/protocol/openid-connect/auth',
        'aidial.identityProviders.keycloak.offlineClient.tokenEndpoint': kc.internal + '/protocol/openid-connect/token',
        'aidial.identityProviders.keycloak.offlineClient.redirectUri': chatUrl + '/auth/toolset-signin',
      });
    }
    if (c.has('mcp-gateway')) {
      Object.assign(coreEnv, {
        '# mcp': 'Tokens that MCP Gateway issues to MCP clients.',
        'aidial.identityProviders.dial-mcp-proxy.jwksUrl': 'http://mcp-signin-gateway:8091/dial/jwks.json',
        'aidial.identityProviders.dial-mcp-proxy.issuerPattern': gatewayUrl,
        'aidial.identityProviders.dial-mcp-proxy.audience': 'dial-mcp-proxy',
        'aidial.identityProviders.dial-mcp-proxy.rolePath': 'roles',
        'aidial.identityProviders.dial-mcp-proxy.loggingKey': 'sub',
        'aidial.identityProviders.dial-mcp-proxy.loggingSalt': loggingSalt,
        'aidial.toolsets.security.authorizationServers': JSON.stringify([gatewayUrl]),
      });
    }
    const redirects = [];
    if (gatewayUrl) redirects.push(gatewayUrl + '/dial/callback/upstream');
    if (chatUrl) redirects.push(chatUrl + '/auth/toolset-signin');
    if (adminUrl) redirects.push(adminUrl + '/toolset-signin');
    if (kc && redirects.length) {
      coreEnv['# redirects'] = 'Where toolset and offline sign-in may return to.';
      coreEnv['aidial.toolsets.security.allowedRedirectUris'] = JSON.stringify(redirects).replace(/","/g, '", "');
    }
    if (c.has('analytics')) {
      Object.assign(coreEnv, {
        '# analytics': 'Request headers that Analytics uses to tell clients and sessions apart.',
        'aidial.analytics.collectHeaders': 'true',
        'aidial.analytics.headersAllowlist': JSON.stringify([
          'user-agent', 'baggage', 'x-dial-cli-version', 'x-dial-client-channel-id', 'x-session-id', 'thread-id',
          'anthropic-client-platform', 'x-claude-code-agent-id', 'x-claude-code-session-id',
        ]).replace(/","/g, '", "'),
      });
    }
    Object.assign(coreEnv, {
      'aidial.access.admin.rules': '[{"source":"roles","function":"EQUAL","targets":["admin"]}]',
      'aidial.encryption.secret': c.v('DIAL_CORE_ENCRYPTION_SECRET', 'local-development-salt', 'secrets', 'Keep these two stable while you keep Core\'s data.'),
      'aidial.encryption.key': c.v('DIAL_CORE_ENCRYPTION_KEY', 'local-development-encryption-key', 'secrets'),
      'aidial.redis.singleServerConfig.address': 'redis://valkey:6379',
      '# dns': 'Look service names up again after 5 seconds. When `docker compose up` recreates a service,\nsuch as an application after a change in .env, it can get another address; Core would keep the\nold one for minutes and answer 502 for that service.',
      'aidial.vertx.addressResolverOptions.cacheMaxTimeToLive': '5',
      '# storage': 'Conversations and files are stored in /app/data.',
      'aidial.storage.provider': 'filesystem',
      'aidial.storage.prefix': 'core',
      'aidial.storage.bucket': 'dial',
      'aidial.storage.createBucket': 'true',
      'aidial.storage.overrides': '{"jclouds.filesystem.basedir":"/app/data"}',
    });
    const coreDeps = { valkey: healthy };
    if (kc) coreDeps.keycloak = healthy;
    if (c.has('mcp-gateway')) coreDeps['mcp-signin-gateway'] = healthy;
    if (c.has('quick-apps')) coreDeps['quickapps-backend'] = healthy;
    s.core = {
      '#': 'DIAL Core: the API gateway in front of every model and application, http://localhost:' + c.portValue('DIAL_CORE_PORT'),
      image: 'epam/ai-dial-core:' + c.version('DIAL_CORE_VERSION'),
      restart: 'unless-stopped',
      ports: ['127.0.0.1:' + c.port('DIAL_CORE_PORT') + ':8080'],
      environment: coreEnv,
      depends_on: coreDeps,
      ...hostAccess('Lets Core reach applications that run on this computer, for example in a debugger.'),
      volumes: ['./core:/opt/config:ro', './core-data:/app/data', './logs:/app/log'],
      healthcheck: {
        test: ['CMD-SHELL', 'wget -q --spider http://127.0.0.1:8080/health || exit 1'],
        interval: '5s', timeout: '3s', retries: 30, start_period: '30s',
      },
    };

    const applyFiles = ['core/config.json'];
    if (c.has('scheduler')) applyFiles.push('core/scheduler.json');
    const applyEnv = {
      CORE_URL: 'http://core:8080',
      '# key': 'The admin key from core/admin-key.json.',
      API_KEY: 'dial_admin_api_key',
      CONFIG_FILES: applyFiles.join(' '),
      STATE_FILE: 'core-data/core-config-apply.json',
    };
    const keyed = W.usedProviders(c.state, c.models).filter((provider) => provider.key);
    if (keyed.length) {
      applyEnv['# secrets'] = 'Fill the ${NAME} placeholders in core/config.json from .env.';
      keyed.forEach((listed) => {
        const name = listed.key.slice(2, -1);
        applyEnv[name] = c.providerVar(listed, name);
      });
    }
    if (importer) s['core-config-apply'] = {
      '#': 'Registers every model, application, interceptor, API key and role from core/config.json\nin Core, then exits. Each file is applied once and listed in core-data/core-config-apply.json;\nlater starts skip it, so changes made in DIAL Admin are kept. A key changed in .env is stored\nagain in the models that use it.',
      build: './core/config-apply',
      '# build': 'Always use the importer from this folder.',
      pull_policy: 'build',
      environment: applyEnv,
      volumes: ['./core:/dial/core:ro', './core-data:/dial/core-data'],
      depends_on: { core: healthy },
      restart: 'no',
    };

    s.valkey = {
      '#': 'Cache used by Core',
      image: 'valkey/valkey:9.0-alpine',
      restart: 'unless-stopped',
      command: ['valkey-server', '--maxmemory', '512mb', '--maxmemory-policy', 'volatile-lfu', '--save', '', '--appendonly', 'no', '--loglevel', 'warning'],
      mem_limit: '640M',
      healthcheck: { test: ['CMD', 'valkey-cli', 'ping'], interval: '5s', timeout: '3s', retries: 10 },
    };

    // --- Models -----------------------------------------------------------------------------
    if (c.has('model-provider')) {
      const env = { DIAL_URL: 'http://core:8080', LOG_LEVEL: 'INFO' };
      const volumes = [];
      const used = W.usedProviders(c.state, c.models);
      const bedrock = used.find((provider) => provider.id === 'bedrock');
      const vertex = used.find((provider) => provider.id === 'vertex');
      if (bedrock) {
        // The setup's own names in .env; the names the AWS SDK reads in the container.
        Object.assign(env, {
          AWS_DEFAULT_REGION: c.providerVar(bedrock, 'BEDROCK_REGION'),
          AWS_ACCESS_KEY_ID: c.providerVar(bedrock, 'BEDROCK_ACCESS_KEY_ID'),
          AWS_SECRET_ACCESS_KEY: c.providerVar(bedrock, 'BEDROCK_SECRET_ACCESS_KEY'),
          AWS_SESSION_TOKEN: c.providerVar(bedrock, 'BEDROCK_SESSION_TOKEN'),
        });
      }
      if (vertex) {
        Object.assign(env, {
          GCP_PROJECT_ID: c.providerVar(vertex, 'VERTEXAI_PROJECT_ID'),
          GCP_DEFAULT_REGION: c.providerVar(vertex, 'VERTEXAI_REGION'),
          GOOGLE_APPLICATION_CREDENTIALS: '/opt/credentials/google.json',
        });
        volumes.push('./credentials:/opt/credentials:ro');
      }
      // Waits for its models to be downloaded and registered, so DIAL is ready to use when
      // `docker compose up --wait` returns.
      const deps = { 'core-config-apply': completed };
      if (c.has('ollama')) deps['ollama-init'] = completed;
      s['model-provider'] = {
        '#': 'One process for OpenAI, Anthropic, Gemini, Fireworks AI, Bedrock, Vertex AI, Azure AI Foundry,\nOpenAI-compatible and Ollama models',
        image: 'epam/ai-dial-model-provider:' + c.version('DIAL_MODEL_PROVIDER_VERSION'),
        restart: 'unless-stopped',
        environment: env,
        volumes: volumes.length ? volumes : undefined,
        ...hostAccess('Lets models reach servers on this computer, such as Ollama or LM Studio.'),
        depends_on: Object.keys(deps).length ? deps : undefined,
        healthcheck: {
          test: ['CMD-SHELL', 'wget -q --spider http://127.0.0.1:5000/health || exit 1'],
          interval: '10s', timeout: '5s', retries: 6, start_period: '30s',
        },
      };
    }

    if (c.has('ollama')) {
      const tags = c.models.filter((model) => model.provider === 'ollama').map((model) => model.tag).join(' ');
      const modelsRef = c.v('OLLAMA_MODELS', tags, 'ollama', 'Ollama models to download. Each must match the "overrideName" of an Ollama\nmodel in core/config.json.');
      if (c.state.ollama.mode === 'host') {
        s['ollama-init'] = {
          '#': 'Downloads the models into Ollama on this computer, then exits.\nOllama must be running: install it from https://ollama.com and start it.',
          image: 'alpine:3.20',
          entrypoint: ['/bin/sh', '-ec'],
          command: [
            'if ! wget -q -O /dev/null "$${OLLAMA_URL}/api/version"; then\n' +
            '  echo "Ollama is not running on this computer. Start it, then run docker compose up --wait again." >&2\n' +
            '  exit 1\n' +
            'fi\n' +
            'for model in $${MODELS_TO_PULL}; do\n' +
            '  echo "Downloading $$model"\n' +
            '  wget -q -T 7200 -O /dev/null --header "Content-Type: application/json" \\\n' +
            '    --post-data "{\\"model\\": \\"$$model\\", \\"stream\\": false}" "$${OLLAMA_URL}/api/pull"\n' +
            'done\n',
          ],
          environment: {
            OLLAMA_URL: 'http://host.docker.internal:11434',
            MODELS_TO_PULL: modelsRef,
          },
          ...hostAccess('Reaches Ollama on this computer.'),
          restart: 'no',
        };
      } else {
        s.ollama = {
          '#': 'Runs open-source models on your computer (CPU), http://localhost:' + c.portValue('OLLAMA_PORT'),
          image: 'ollama/ollama:latest',
          restart: 'unless-stopped',
          ports: ['127.0.0.1:' + c.port('OLLAMA_PORT') + ':11434'],
          environment: {
            OLLAMA_HOST: '0.0.0.0:11434',
            '# one': 'One model at a time: models running side by side fight over the same CPU cores.',
            OLLAMA_MAX_LOADED_MODELS: c.v('OLLAMA_MAX_LOADED_MODELS', '1', 'ollama'),
            OLLAMA_KEEP_ALIVE: c.v('OLLAMA_KEEP_ALIVE', '30m', 'ollama', 'A model stays loaded this long after its last use.'),
            OLLAMA_NUM_PARALLEL: c.v('OLLAMA_NUM_PARALLEL', '1', 'ollama'),
            OLLAMA_CONTEXT_LENGTH: c.v('OLLAMA_CONTEXT_LENGTH', '4096', 'ollama'),
          },
          volumes: ['ollama-data:/root/.ollama'],
          healthcheck: { test: ['CMD', 'ollama', 'list'], interval: '5s', timeout: '5s', retries: 20 },
        };
        s['ollama-init'] = {
          '#': 'Downloads the models into Ollama, then exits.',
          image: 'ollama/ollama:latest',
          depends_on: { ollama: healthy },
          entrypoint: ['/bin/sh', '-ec'],
          command: [
            'for model in $${MODELS_TO_PULL}; do\n' +
            '  # When offline, keep using a model that was downloaded before.\n' +
            '  ollama pull "$$model" || ollama show "$$model" > /dev/null\n' +
            'done\n',
          ],
          environment: { OLLAMA_HOST: 'http://ollama:11434', MODELS_TO_PULL: modelsRef },
          restart: 'no',
        };
      }
    }

    // --- Keycloak ---------------------------------------------------------------------------
    if (kc) {
      s.keycloak = {
        '#': 'Sign-in (users and passwords), admin console: http://keycloak.localhost:' + c.portValue('KC_PORT') + '/admin',
        image: 'quay.io/keycloak/keycloak:26.7.0',
        restart: 'unless-stopped',
        command: ['start-dev', '--import-realm', '--http-port=' + kc.port, '--hostname-backchannel-dynamic=true'],
        environment: {
          KC_BOOTSTRAP_ADMIN_USERNAME: 'admin',
          KC_BOOTSTRAP_ADMIN_PASSWORD: c.v('KC_ADMIN_PASSWORD', 'admin-password', 'secrets', 'Keycloak admin console user "admin".'),
          KC_HOSTNAME: 'http://keycloak.localhost:' + kc.port,
          KC_HEALTH_ENABLED: 'true',
          KC_HTTP_ENABLED: 'true',
          '# urls': 'Filled into keycloak/realm-config.json when Keycloak first starts. The realm registers\nall three interfaces, so a later setup with more of them works with the same users.',
          DIAL_CHAT_URL: chatUrl || 'http://localhost:' + c.portValue('DIAL_CHAT_PORT'),
          DIAL_ADMIN_URL: adminUrl || 'http://localhost:' + c.portValue('DIAL_ADMIN_FRONTEND_PORT'),
          DIAL_QUICKAPPS_URL: quickAppsUrl || 'http://localhost:' + c.portValue('QUICKAPPS_FRONTEND_PORT'),
          AUTH_KEYCLOAK_SECRET: kc.secret,
          DIAL_USER_PASSWORD: c.v('DIAL_USER_PASSWORD', c.state.password || 'dial', 'secrets', 'Password of the "dial", "user" and "dial-admin" users. Applied when Keycloak first starts.'),
        },
        ports: ['127.0.0.1:' + kc.port + ':' + kc.port],
        networks: { default: { '#': 'Browsers and containers reach Keycloak by the same name.', aliases: ['keycloak.localhost'] } },
        volumes: ['keycloak-data:/opt/keycloak/data', './keycloak/realm-config.json:/opt/keycloak/data/import/realm-config.json:ro'],
        healthcheck: {
          test: ['CMD', 'bash', '-ec', "{ printf 'HEAD /health/ready HTTP/1.0\\r\\n\\r\\n' >&0; grep 'HTTP/1.0 200'; } 0<>/dev/tcp/localhost/9000"],
          interval: '10s', timeout: '5s', retries: 20, start_period: '60s',
        },
      };
      // The passwords of the users added in the wizard, for their ${...} in realm-config.json.
      // Each is only in .env, quoted there for Docker Compose, and has no default here.
      const added = W.addedUsers(c.state);
      if (added.length) {
        s.keycloak.environment['# users'] = 'Passwords of the users added in the wizard. Applied when Keycloak first starts.';
        added.forEach((user) => {
          const variable = W.userPasswordVar(user.name);
          c.v(variable, user.password, 'secrets', 'Password of the "' + user.name + '" user. Applied when Keycloak first starts.');
          s.keycloak.environment[variable] = '${' + variable + '}';
        });
      }
    }

    if (c.has('chat') || c.has('admin') || c.has('quick-apps')) {
      s.themes = {
        '#': 'Colors, logos and model icons for the web interfaces',
        image: 'epam/ai-dial-chat-themes:' + c.version('DIAL_THEMES_VERSION'),
        restart: 'unless-stopped',
        ports: ['127.0.0.1:' + c.port('DIAL_THEMES_PORT') + ':8080'],
      };
    }

    // --- Chat -------------------------------------------------------------------------------
    if (c.has('chat')) {
      const env = {
        PORT: '5000',
        '# headers': 'Localhost cookies cross ports; several signed-in UIs exceed Node\'s 16 KiB default.',
        NODE_OPTIONS: '--max-http-header-size=32768',
        DIAL_CORE_URL: 'http://core:8080',
        THEMES_CONFIG_URL: 'http://themes:8080',
        '# icons': 'Model icons in core/config.json name the Themes service by this public URL.',
        THEMES_PUBLIC_URL: 'http://localhost:' + c.port('DIAL_THEMES_PORT'),
      };
      if (defaultModel) {
        // Chat 1.3.6 opens a new chat with the default model only when it is pinned: otherwise it
        // opens with another entry, such as an application.
        env['# default model'] = 'New chats open with the default model. Without _PINNED, Chat opens them with another entry,\nsuch as an application.';
        env.DEFAULT_DEPLOYMENT = defaultVar();
        env.DEFAULT_DEPLOYMENT_PINNED = 'true';
      }
      Object.assign(env, {
        AUTH_CALLBACK_BASE_URL: chatUrl,
        AUTH_SESSION_SECRET: sessionSecret(),
        AUTH_COOKIE_SECURE: 'false',
        CORS_ORIGIN: chatUrl,
        AUTH_KEYCLOAK_HOST: kc.issuer,
        AUTH_KEYCLOAK_CLIENT_ID: 'dial-chat',
        AUTH_KEYCLOAK_SECRET: kc.secret,
        DIAL_ROLES_FIELD: 'roles',
        ADMIN_ROLE_NAMES: 'admin',
      });
      if (c.has('quick-apps')) env.ALLOWED_IFRAME_ORIGINS = quickAppsUrl;
      if (c.has('scheduler')) {
        Object.assign(env, {
          '# scheduler': 'Scheduled tasks, run by Scheduler.',
          SCHEDULED_TASKS_ENABLED: 'true',
          SCHEDULER_APP_ID: 'public/dial_scheduler',
          SCHEDULER_SERVICE_ID: 'dial-native',
        });
      }
      const deps = { core: healthy, themes: started };
      if (importer) deps['core-config-apply'] = completed;
      if (c.has('model-provider')) deps['model-provider'] = healthy;
      if (c.has('essay-assistant')) deps['essay-assistant-app'] = healthy;
      if (c.has('agent-sample')) deps['agent-app-sample'] = healthy;
      if (c.has('interceptor-sample')) deps['pre-post-interceptor'] = healthy;
      if (c.has('scheduler')) deps.scheduler = healthy;
      if (c.has('quick-apps')) deps['quickapps-frontend'] = healthy;
      s.chat = {
        '#': 'DIAL Chat: the web interface, ' + 'http://localhost:' + c.portValue('DIAL_CHAT_PORT'),
        image: 'epam/ai-dial-chat:' + c.version('DIAL_CHAT_VERSION'),
        restart: 'unless-stopped',
        ports: ['127.0.0.1:' + c.port('DIAL_CHAT_PORT') + ':5000'],
        environment: env,
        depends_on: deps,
        healthcheck: nodeHealth(5000),
      };
    }

    // --- Admin ------------------------------------------------------------------------------
    if (c.has('admin')) {
      const env = {
        NODE_OPTIONS: '--max-http-header-size=32768',
        '# direct': 'Leave DIAL_ADMIN_API_URL unset: Admin works directly with Core.',
        DIAL_CORE_API_URL: 'http://core:8080',
      };
      if (chatUrl) env.DIAL_LINK = chatUrl;
      Object.assign(env, {
        NEXTAUTH_URL: adminUrl,
        NEXTAUTH_SECRET: c.v('NEXTAUTH_SECRET', 'local-development-nextauth-secret-change-me', 'secrets'),
        NEXTAUTH_COOKIE_PREFIX: 'admin',
        AUTH_KEYCLOAK_HOST: kc.issuer,
        AUTH_KEYCLOAK_CLIENT_ID: 'dial-admin-console',
        AUTH_KEYCLOAK_SECRET: kc.secret,
        AUTH_KEYCLOAK_ADMIN_ROLE_NAMES: 'ConfigAdmin,admin',
        AUTH_KEYCLOAK_DIAL_ROLES_FIELD: 'roles',
        THEMES_CONFIG_URL: 'http://themes:8080',
        '# menus': 'These menus need the Admin Backend, which is not deployed.',
        DISABLE_MENU_ITEMS: 'entities builders accessmanagement audit',
      });
      if (c.has('evaluation')) env.DIAL_EVAL_API_URL = 'http://evaluation-backend:8080';
      if (c.has('analytics')) {
        Object.assign(env, {
          ANALYTICS_ENABLED: 'true',
          ANALYTICS_USAGE_ENABLED: 'true',
          ANALYTICS_SESSIONS_ENABLED: 'true',
          DIAL_ANALYTICS_API_URL: 'http://analytics:5000',
          DIAL_ANALYTICS_RUNNER_API_URL: 'http://analytics-enrichment-runner:5000',
          DIAL_QUERY_ASSISTANT_DEPLOYMENT: c.v('DIAL_QUERY_ASSISTANT_DEPLOYMENT', '', 'models', 'Optional application for the AI view of Admin -> Analytics -> Queries.'),
        });
      } else {
        env.ANALYTICS_ENABLED = 'false';
      }
      const deps = { core: healthy, themes: started };
      if (importer) deps['core-config-apply'] = completed;
      if (c.has('evaluation')) deps['evaluation-backend'] = healthy;
      if (c.has('analytics')) {
        deps['analytics-init'] = completed;
        deps['analytics-enrichment-runner'] = healthy;
      }
      s['admin-frontend'] = {
        '#': 'DIAL Admin, working directly with Core, ' + adminUrl.replace(/\$\{[A-Z_]+:-(\d+)\}/, '$1'),
        image: 'epam/ai-dial-admin-frontend:' + c.version('DIAL_ADMIN_FRONTEND_VERSION'),
        restart: 'unless-stopped',
        ports: ['127.0.0.1:' + c.port('DIAL_ADMIN_FRONTEND_PORT') + ':3000'],
        environment: env,
        ...hostAccess('Lets Admin reach services that run on this computer.'),
        depends_on: deps,
        healthcheck: nodeHealth(3000),
      };
    }

    // --- Quick Apps -------------------------------------------------------------------------
    if (c.has('quick-apps')) {
      s['quickapps-backend'] = {
        '#': 'Runs Quick Apps. Core loads the Quick Apps schema from it (core/quick-apps-schemas.json).',
        image: 'epam/ai-dial-quickapps-backend:' + c.version('DIAL_QUICKAPPS_BACKEND_VERSION'),
        restart: 'unless-stopped',
        environment: {
          DIAL_URL: 'http://core:8080',
          DEFAULT_ORCHESTRATOR_DEPLOYMENT_ID: defaultVar(),
          APP_SCHEMA_ID: 'https://mydial.epam.com/custom_application_schemas/quickapps2',
          LOG_LEVEL: 'INFO',
          QUICKAPP_LOG_LEVEL: 'INFO',
          ENABLE_PREVIEW_FEATURES: 'false',
        },
        healthcheck: pythonHealth('http://localhost:5000/health', { interval: '5s', retries: 20, start_period: '30s' }),
      };
      const origins = [chatUrl].concat(adminUrl ? [adminUrl] : []);
      const clientVariables = '{"allowedOrigin":' + JSON.stringify(origins) + ',' +
        '"dialChatHost":"' + chatUrl + '",' +
        (adminUrl ? '"dialAdminHost":"' + adminUrl + '",' : '') +
        '"codeInterpreterEnabled":false,"webFetchEnabled":false,"addAttachmentEnabled":false}';
      s['quickapps-frontend'] = {
        '#': 'Quick Apps editor, opened from an application\'s settings in Chat, http://localhost:' + c.portValue('QUICKAPPS_FRONTEND_PORT'),
        image: 'epam/ai-dial-quickapps-frontend:' + c.version('DIAL_QUICKAPPS_FRONTEND_VERSION'),
        restart: 'unless-stopped',
        ports: ['127.0.0.1:' + c.port('QUICKAPPS_FRONTEND_PORT') + ':5000'],
        environment: {
          PORT: '5000',
          '# headers': 'Receives the other UIs\' cookies too, because they all use localhost.',
          NODE_OPTIONS: '--max-http-header-size=32768',
          API_PREFIX: 'api',
          DIAL_CORE_URL: 'http://core:8080',
          AUTH_SESSION_SECRET: sessionSecret(),
          AUTH_CALLBACK_BASE_URL: quickAppsUrl,
          CORS_ORIGIN: quickAppsUrl,
          AUTH_COOKIE_SECURE: 'false',
          '# cookies': 'Separate cookies from Chat and Admin, which share the localhost site.',
          AUTH_SESSION_COOKIE_NAME: 'quickapps.sess',
          AUTH_TRANSACTION_COOKIE_NAME: 'quickapps.tx',
          AUTH_KEYCLOAK_HOST: kc.issuer,
          AUTH_KEYCLOAK_CLIENT_ID: 'dial-quickapps',
          AUTH_KEYCLOAK_SECRET: kc.secret,
          AUTH_KEYCLOAK_DIAL_ROLES_FIELD: 'roles',
          DEFAULT_DEPLOYMENT: defaultVar(),
          THEMES_CONFIG_URL: 'http://themes:8080',
          ALLOWED_IFRAME_ORIGINS: origins.join(','),
          '# features': 'Code interpreter, web fetch and preview attachments are not deployed here.',
          CUSTOM_CLIENT_VARIABLES: clientVariables,
        },
        depends_on: { core: started, themes: started },
        healthcheck: nodeHealth(5000, '10s'),
      };
    }

    // --- Scheduler --------------------------------------------------------------------------
    if (c.has('scheduler')) {
      const password = c.v('SCHEDULER_POSTGRES_PASSWORD', 'local-scheduler-password', 'secrets');
      const env = (service, migrations) => ({
        SERVICE: service,
        RUN_MIGRATIONS_ON_START: migrations,
        ENV: 'prod',
        DIAL_URL: 'http://core:8080',
        '# key': 'Scheduler\'s own key, registered in core/scheduler.json.',
        DIAL_API_KEY: 'dial_scheduler_api_key',
        SCHEDULER_APP_ID: 'public/dial_scheduler',
        DB_AUTH_MODE: 'password',
        DB_HOST: 'scheduler-postgres',
        DB_PORT: '5432',
        DB_NAME: 'scheduler',
        DB_USER: 'scheduler',
        DB_PASSWORD: password,
      });
      s.scheduler = {
        '#': 'Scheduler: REST and MCP API, http://localhost:' + c.portValue('SCHEDULER_PORT') + '. A worker runs the timed tasks.',
        image: 'epam/ai-dial-scheduler:' + c.version('DIAL_SCHEDULER_VERSION'),
        restart: 'unless-stopped',
        ports: ['127.0.0.1:' + c.port('SCHEDULER_PORT') + ':5000'],
        environment: env('api', 'true'),
        depends_on: { 'scheduler-postgres': healthy, 'core-config-apply': completed },
        healthcheck: pythonHealth('http://localhost:5000/ready', { start_period: '30s' }),
      };
      s['scheduler-worker'] = {
        image: 'epam/ai-dial-scheduler:' + c.version('DIAL_SCHEDULER_VERSION'),
        restart: 'unless-stopped',
        environment: env('worker', 'false'),
        '# deps': 'The API runs the database migrations before it becomes healthy.',
        depends_on: { scheduler: healthy },
        healthcheck: {
          test: ['CMD', 'python', '-c', "import pathlib, time; p = pathlib.Path('/tmp/heartbeat'); assert pathlib.Path('/tmp/ready').exists() and p.exists() and time.time() - p.stat().st_mtime < 180"],
          interval: '15s', timeout: '5s', retries: 10, start_period: '30s',
        },
      };
      s['scheduler-postgres'] = {
        image: 'postgres:17.5',
        restart: 'unless-stopped',
        environment: { POSTGRES_DB: 'scheduler', POSTGRES_USER: 'scheduler', POSTGRES_PASSWORD: password },
        volumes: ['scheduler-postgres-data:/var/lib/postgresql/data'],
        healthcheck: { test: ['CMD', 'pg_isready', '-U', 'scheduler', '-d', 'scheduler'], interval: '5s', timeout: '3s', retries: 20 },
      };
    }

    // --- MCP Gateway ------------------------------------------------------------------------
    if (c.has('mcp-gateway')) {
      const gatewayImage = 'epam/ai-dial-mcp-gateway:' + c.version('DIAL_MCP_GATEWAY_VERSION');
      s['mcp-gateway-init'] = {
        '#': 'Creates the gateway\'s keys once and registers its own Keycloak client.\nRunning it again keeps the keys and users.',
        image: gatewayImage,
        user: '0:0',
        entrypoint: ['python', '/config/init.py'],
        environment: {
          KEYCLOAK_URL: 'http://keycloak:' + kc.port,
          KC_ADMIN_PASSWORD: c.v('KC_ADMIN_PASSWORD', 'admin-password', 'secrets'),
          GATEWAY_PUBLIC_ORIGIN: gatewayUrl,
        },
        volumes: ['./mcp-gateway:/config:ro', 'mcp-gateway-secrets:/secrets', 'mcp-gateway-data:/data'],
        depends_on: { keycloak: healthy },
        restart: 'no',
      };
      s['mcp-signin-gateway'] = {
        '#': 'MCP Gateway, http://localhost:' + c.portValue('MCP_GATEWAY_PORT') + '. It owns the public port; its OAuth server on 8091\nstays inside Docker.',
        image: gatewayImage,
        restart: 'unless-stopped',
        ports: ['127.0.0.1:' + c.port('MCP_GATEWAY_PORT') + ':8090'],
        environment: {
          GATEWAY_PUBLIC_ORIGIN: gatewayUrl,
          DIAL_CORE_BASE_URL: 'http://core:8080',
          IDP_ISSUER: kc.issuer,
          '# alias': 'This Docker network alias also matches the browser\'s plain-HTTP origin.',
          IDP_BACKCHANNEL_BASE_URL: 'http://keycloak.localhost:' + kc.port,
          IDP_CLIENT_ID: 'dial-mcp-proxy',
          IDP_CLIENT_SECRET_FILE: '/secrets/client.secret',
          IDP_CLIENT_SCOPES: 'profile,email',
          '# session': 'Matches the Keycloak realm\'s SSO Session Max (24 hours).',
          IDP_SSO_SESSION_MAX_SECONDS: '86400',
          ROLES_SOURCE_PATH: 'roles',
          GATEWAY_SIGNING_KEYS: '{"local":{"source":"file","ref":"/secrets/signing.pem","role":"active"}}',
          GATEWAY_CUSTODY_KEYS: '{"local":{"source":"file","ref":"/secrets/custody.key","role":"active"}}',
          DCR_ENABLED: 'true',
          DCR_STORE_PATH: '/data/dcr-registrations.json',
        },
        volumes: ['mcp-gateway-secrets:/secrets:ro', 'mcp-gateway-data:/data'],
        read_only: true,
        cap_drop: ['ALL'],
        security_opt: ['no-new-privileges:true'],
        depends_on: { 'mcp-gateway-init': completed },
        healthcheck: pythonHealth('http://localhost:8091/healthz', { interval: '5s', retries: 20, start_period: '10s' }),
      };
      s['mcp-signin-router'] = {
        '#': 'Shares the gateway\'s network, following the upstream pod layout. Recreate the two together.',
        image: 'nginx:1.27-alpine',
        restart: 'unless-stopped',
        network_mode: 'service:mcp-signin-gateway',
        environment: {
          MCP_GATEWAY_PORT: c.port('MCP_GATEWAY_PORT'),
          NGINX_ENVSUBST_FILTER: '^MCP_GATEWAY_PORT$',
          NGINX_ENVSUBST_OUTPUT_DIR: '/etc/nginx',
        },
        volumes: ['./mcp-gateway/nginx.conf.template:/etc/nginx/templates/nginx.conf.template:ro'],
        depends_on: { 'mcp-signin-gateway': healthy, core: { condition: 'service_healthy', restart: true } },
        healthcheck: { test: ['CMD', 'wget', '-q', '--spider', 'http://127.0.0.1:8090/healthz'], interval: '5s', timeout: '5s', retries: 20 },
      };
    }

    // --- Evaluation -------------------------------------------------------------------------
    if (c.has('evaluation')) {
      const password = c.v('EVALUATION_POSTGRES_PASSWORD', 'local-evaluation-password', 'secrets');
      const key = c.v('DIAL_EVALUATION_API_KEY', 'dial_evaluation_api_key', 'secrets', 'Must match a key in core/config.json.');
      const judge = c.v('EVALUATION_JUDGE_MODEL', c.defaults.judge, 'models', 'Evaluation: the model that judges answers, and an embedding model.');
      s['evaluation-backend'] = {
        '#': 'Evaluation API, managed from Admin -> Evaluation, http://localhost:' + c.portValue('EVALUATION_BACKEND_PORT') + '/swagger-ui.html',
        image: 'epam/ai-dial-admin-evaluation-framework-backend:' + c.version('DIAL_EVALUATION_BACKEND_VERSION'),
        restart: 'unless-stopped',
        ports: ['127.0.0.1:' + c.port('EVALUATION_BACKEND_PORT') + ':8080'],
        environment: {
          POSTGRES_META_DATASOURCE_URL: 'jdbc:postgresql://evaluation-postgres:5432/evaluation_db',
          POSTGRES_META_DATASOURCE_USERNAME: 'evaluation',
          POSTGRES_META_DATASOURCE_PASSWORD: password,
          POSTGRES_ANALYTICS_DATASOURCE_URL: 'jdbc:postgresql://evaluation-postgres:5432/evaluation_analytics_db',
          POSTGRES_ANALYTICS_DATASOURCE_USERNAME: 'evaluation',
          POSTGRES_ANALYTICS_DATASOURCE_PASSWORD: password,
          DIAL_CORE_URL: 'http://core:8080',
          DIAL_EF_API_KEY: key,
          METRIC_PROVIDERS_DIAL_BASE_URL: 'http://evaluation-metrics:5000',
          METRIC_PROVIDERS_SYNC_ENABLED: 'true',
          METRIC_PROVIDERS_SYNC_CRON: '0 */5 * * * *',
          CONFIG_REST_SECURITY_MODE: 'oidc',
          PROVIDERS_KEYCLOAK_ISSUER: kc.issuer,
          PROVIDERS_KEYCLOAK_JWKSETURI: kc.internal + '/protocol/openid-connect/certs',
          PROVIDERS_KEYCLOAK_AUDIENCES: 'dial-admin-console',
          PROVIDERS_KEYCLOAK_ROLECLAIMS: 'roles',
          PROVIDERS_KEYCLOAK_PRINCIPALCLAIM: 'sub',
          PROVIDERS_KEYCLOAK_ALLOWEDROLES: 'ConfigAdmin,admin',
        },
        depends_on: { 'evaluation-postgres': healthy, 'evaluation-metrics': healthy, keycloak: healthy },
        healthcheck: {
          test: ['CMD', 'wget', '-q', '--spider', 'http://localhost:8080/api/v1/health'],
          interval: '10s', timeout: '5s', retries: 30, start_period: '60s',
        },
      };
      s['evaluation-metrics'] = {
        '#': 'Metric catalog and calculations, http://localhost:' + c.portValue('EVALUATION_METRICS_PORT') + '/docs',
        image: 'epam/ai-dial-admin-evaluation-metrics:' + c.version('DIAL_EVALUATION_METRICS_VERSION'),
        restart: 'unless-stopped',
        ports: ['127.0.0.1:' + c.port('EVALUATION_METRICS_PORT') + ':5000'],
        environment: {
          DIAL_URL: 'http://core:8080',
          DIAL_API_KEY: key,
          EVAL__METRICS__COMMON__SUPPORTED_MODELS: '["' + judge + '"]',
          EVAL__METRICS__COMMON__DEFAULT_MODEL: judge,
          EVAL__METRICS__RAGAS__EMBEDDINGS_MODEL: c.v('EVALUATION_EMBEDDING_MODEL', c.defaults.embedding, 'models'),
          EVAL__APP__MAX_CONCURRENT_EVALUATIONS: '2',
          DEEPEVAL_TELEMETRY_OPT_OUT: '1',
          OTEL_TRACES_EXPORTER: 'none',
          OTEL_METRICS_EXPORTER: 'none',
          OTEL_LOGS_EXPORTER: 'none',
        },
        depends_on: { core: healthy, 'core-config-apply': completed },
        healthcheck: pythonHealth('http://localhost:5000/health', { retries: 30, start_period: '60s' }),
      };
      s['evaluation-postgres'] = {
        '#': 'Stores evaluation data. evaluation/init-db.sql runs on the first start.',
        image: 'postgres:17.5',
        restart: 'unless-stopped',
        environment: { POSTGRES_DB: 'evaluation_db', POSTGRES_USER: 'evaluation', POSTGRES_PASSWORD: password },
        volumes: ['evaluation-postgres-data:/var/lib/postgresql/data', './evaluation/init-db.sql:/docker-entrypoint-initdb.d/init-db.sql:ro'],
        healthcheck: { test: ['CMD-SHELL', 'pg_isready -U evaluation -d evaluation_db'], interval: '5s', timeout: '3s', retries: 20 },
      };
    }

    // --- Analytics --------------------------------------------------------------------------
    if (c.has('analytics')) {
      const blobKey = c.v('ANALYTICS_BLOB_KEY', 'bG9jYWwtYW5hbHl0aWNzLWJsb2Itc3RvcmFnZS1rZXk=', 'secrets', 'Base64-encoded Azurite key; generate one with: openssl rand -base64 32');
      const pgPassword = c.v('ANALYTICS_POSTGRES_PASSWORD', 'local-analytics-password', 'secrets');
      const chPassword = c.v('ANALYTICS_CLICKHOUSE_PASSWORD', 'local-clickhouse-password', 'secrets');
      const apiKey = c.v('DIAL_ANALYTICS_API_KEY', 'dial_admin_api_key', 'secrets', 'Analytics calls Core with the admin key from core/admin-key.json.');
      const oidc = {
        SECURITY_MODE: 'oidc',
        PROVIDERS_KEYCLOAK_ISSUER: kc.issuer,
        PROVIDERS_KEYCLOAK_JWKSETURI: kc.internal + '/protocol/openid-connect/certs',
        PROVIDERS_KEYCLOAK_AUDIENCES: 'dial-admin-console',
        PROVIDERS_KEYCLOAK_ROLECLAIMS: 'roles',
        PROVIDERS_KEYCLOAK_PRINCIPALCLAIM: 'sub',
      };
      s.logger = {
        '#': 'Ships Core\'s request logs (./logs) to Analytics\' blob storage.',
        image: 'timberio/vector:0.60.0-debian',
        restart: 'unless-stopped',
        environment: { VECTOR_DANGEROUSLY_ALLOW_ENV_VAR_INTERPOLATION: 'true', ANALYTICS_BLOB_KEY: blobKey },
        volumes: ['vector-analytics-data:/var/lib/vector', './analytics/vector.yaml:/etc/vector/vector.yaml:ro', './logs:/app/log:ro'],
        depends_on: { 'analytics-init': completed, core: started },
      };
      s.analytics = {
        '#': 'Analytics Data Access Service (ADAS), http://localhost:' + c.portValue('DIAL_ANALYTICS_PORT') + '/swagger-ui.html',
        image: 'epam/ai-dial-analytics:' + c.version('DIAL_ANALYTICS_VERSION'),
        restart: 'unless-stopped',
        ports: ['127.0.0.1:' + c.port('DIAL_ANALYTICS_PORT') + ':5000'],
        environment: Object.assign({
          CLICKHOUSE_HOST: 'analytics-clickhouse',
          CLICKHOUSE_DATABASE: 'analytics',
          CLICKHOUSE_USER: 'analytics',
          CLICKHOUSE_PASSWORD: chPassword,
          CLICKHOUSE_WRITER_USER: 'analytics',
          CLICKHOUSE_WRITER_PASSWORD: chPassword,
          POSTGRES_HOST: 'analytics-postgres',
          POSTGRES_DATABASE: 'analytics',
          POSTGRES_DATASOURCE_USERNAME: 'analytics',
          POSTGRES_DATASOURCE_PASSWORD: pgPassword,
          BLOB_PROVIDER: 'azureblob',
          '# auth': 'Azurite supports SharedKey, while jclouds defaults to SharedKeyLite.',
          SPRING_APPLICATION_JSON: '{"blob":{"overrides":{"jclouds.azureblob.auth":"azureSharedKey"}}}',
          BLOB_ENDPOINT: 'http://dialanalytics.analytics-blob:10000',
          BLOB_IDENTITY: 'dialanalytics',
          BLOB_CREDENTIAL: blobKey,
          BLOB_BUCKET: 'logs',
          '# names': 'Avoid "=" in blob keys: jclouds SharedKey query signing splits on it.',
          SYNC_FILE_NAME_PREFIX_PATTERN: '',
          POLL_CRON: '*/10 * * * * *',
          ENRICHMENT_CURSOR_SECRET: c.v('ANALYTICS_CURSOR_SECRET', 'local-development-analytics-cursor-secret', 'secrets'),
        }, oidc, {
          API_KEY_ENABLED: 'true',
          API_KEY_CORE_URL: 'http://core:8080',
          API_KEY_ROLES_MAPPING: '{"admin":["FULL_ADMIN"]}',
        }),
        depends_on: { 'analytics-clickhouse': healthy, 'analytics-postgres': healthy, 'analytics-blob': healthy, core: healthy },
        healthcheck: {
          test: ['CMD', 'wget', '-q', '--spider', 'http://localhost:5000/actuator/health/readiness'],
          interval: '10s', timeout: '5s', retries: 30, start_period: '60s',
        },
      };
      s['analytics-enrichment-runner'] = {
        '#': 'Runs the enrichment pipelines, http://localhost:' + c.portValue('DIAL_ANALYTICS_RUNNER_PORT'),
        image: 'epam/ai-dial-analytics-enrichment-runner:' + c.version('DIAL_ANALYTICS_RUNNER_VERSION'),
        restart: 'unless-stopped',
        ports: ['127.0.0.1:' + c.port('DIAL_ANALYTICS_RUNNER_PORT') + ':5000'],
        environment: Object.assign({
          POSTGRES_HOST: 'analytics-postgres',
          POSTGRES_DATABASE: 'analytics_runner',
          POSTGRES_DATASOURCE_USERNAME: 'analytics',
          POSTGRES_DATASOURCE_PASSWORD: pgPassword,
          ADAS_BASE_URL: 'http://analytics:5000',
          ADAS_API_KEY: apiKey,
          DIAL_BASE_URL: 'http://core:8080',
          DIAL_API_KEY: apiKey,
        }, oidc),
        depends_on: { 'analytics-init': completed },
        healthcheck: {
          test: ['CMD', 'wget', '-q', '--spider', 'http://localhost:5000/actuator/health/readiness'],
          interval: '10s', timeout: '5s', retries: 30, start_period: '60s',
        },
      };
      s['analytics-init'] = {
        '#': 'Creates the blob container and imports the recommended catalog once, then exits.',
        image: 'python:3.12-alpine',
        restart: 'on-failure',
        command: ['python', '/config/init.py'],
        environment: { ANALYTICS_BLOB_KEY: blobKey, DIAL_ANALYTICS_API_KEY: apiKey },
        volumes: ['./analytics:/config:ro', 'analytics-init-data:/state'],
        depends_on: { analytics: healthy },
      };
      s['analytics-clickhouse'] = {
        image: 'clickhouse/clickhouse-server:26.8',
        restart: 'unless-stopped',
        environment: {
          CLICKHOUSE_DB: 'analytics',
          CLICKHOUSE_USER: 'analytics',
          CLICKHOUSE_PASSWORD: chPassword,
          CLICKHOUSE_DEFAULT_ACCESS_MANAGEMENT: '1',
          ANALYTICS_ENCRYPTION_KEY: c.v('ANALYTICS_ENCRYPTION_KEY', '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef', 'secrets', 'Keep it unchanged while you keep the ClickHouse data (64 hex characters).'),
        },
        ulimits: { nofile: { soft: 262144, hard: 262144 } },
        volumes: ['analytics-clickhouse-data:/var/lib/clickhouse', './analytics/encryption.xml:/etc/clickhouse-server/config.d/encryption.xml:ro'],
        healthcheck: { test: ['CMD', 'wget', '-q', '--spider', 'http://localhost:8123/ping'], interval: '5s', timeout: '3s', retries: 30 },
      };
      s['analytics-postgres'] = {
        image: 'postgres:17.5',
        restart: 'unless-stopped',
        environment: { POSTGRES_DB: 'analytics', POSTGRES_USER: 'analytics', POSTGRES_PASSWORD: pgPassword },
        volumes: ['analytics-postgres-data:/var/lib/postgresql/data', './analytics/init-db.sql:/docker-entrypoint-initdb.d/init-db.sql:ro'],
        healthcheck: { test: ['CMD-SHELL', 'pg_isready -U analytics -d analytics'], interval: '5s', timeout: '3s', retries: 30 },
      };
      s['analytics-blob'] = {
        '#': 'Local Azure Blob Storage emulator; no Azure account or published port needed.',
        image: 'mcr.microsoft.com/azure-storage/azurite:3.35.0',
        restart: 'unless-stopped',
        command: 'azurite-blob --blobHost 0.0.0.0 --location /data --silent --skipApiVersionCheck',
        environment: { AZURITE_ACCOUNTS: 'dialanalytics:' + blobKey },
        networks: { default: { aliases: ['dialanalytics.analytics-blob'] } },
        volumes: ['analytics-blob-data:/data'],
        healthcheck: {
          test: ['CMD', 'node', '-e', "require('net').connect(10000, '127.0.0.1').on('connect', function() {this.end(); process.exit(0)}).on('error', () => process.exit(1))"],
          interval: '5s', timeout: '3s', retries: 30,
        },
      };
    }

    // --- Samples ----------------------------------------------------------------------------
    const sampleDeps = { core: healthy };
    if (c.has('model-provider')) sampleDeps['model-provider'] = healthy;
    if (c.has('essay-assistant')) {
      s['essay-assistant-app'] = {
        '#': 'Application "Essay Assistant": writes short essays with ' + defaultModel + ' through Core.\nSource: samples/essay_assistant_app',
        build: './samples/essay_assistant_app',
        restart: 'unless-stopped',
        environment: { DIAL_URL: 'http://core:8080', DIAL_MODEL: defaultVar() },
        depends_on: sampleDeps,
        healthcheck: pythonHealth('http://localhost:5026/health'),
      };
    }
    if (c.has('agent-sample')) {
      // The model follows the default model when it is the same one: change DEFAULT_DEPLOYMENT and
      // it changes too. Otherwise the default model cannot do the job, and this one is set.
      const modelVar = (name, id, job) => {
        if (!id || id !== defaultModel) return c.v(name, id, 'models', 'AI Agent Sample: ' + job + '.');
        defaultVar();
        return c.follows(name, 'DEFAULT_DEPLOYMENT', id, 'models',
          'AI Agent Sample: ' + job + '. It is the default model; uncomment to use another.');
      };
      const agentModel = modelVar('AGENT_MODEL', c.defaults.agent, 'a model that can call tools');
      const visionModel = modelVar('VISION_MODEL', c.defaults.vision, 'a model that reads pictures');
      s['agent-app-sample'] = {
        '#': 'Application "AI Agent Sample": web search and picture analysis, http://localhost:' + c.portValue('AGENT_APP_PORT') + '\nSource: samples/agent_app_sample',
        build: './samples/agent_app_sample',
        restart: 'unless-stopped',
        ports: ['127.0.0.1:' + c.port('AGENT_APP_PORT') + ':5025'],
        environment: {
          DIAL_URL: 'http://core:8080',
          // Each follows the default model when that can do its job: a model that calls tools,
          // and one that reads pictures. Otherwise it is set to another model.
          AGENT_MODEL: agentModel,
          VISION_MODEL: visionModel,
          MODEL_TIMEOUT_SECONDS: c.v('MODEL_TIMEOUT_SECONDS', '300', 'models', 'Time allowed for each model call; local models load slowly the first time.'),
        },
        depends_on: sampleDeps,
        healthcheck: pythonHealth('http://localhost:5025/health'),
      };
    }
    if (c.has('interceptor-sample')) {
      s['pre-post-interceptor'] = {
        '#': 'Interceptor "pre-post-interceptor": adds stages before and after a model\'s answer.\nCore calls it for the "' + defaultModel + '-with-interceptor" model. Source: samples/pre_post_interceptor_sample',
        build: './samples/pre_post_interceptor_sample',
        restart: 'unless-stopped',
        environment: { DIAL_URL: 'http://core:8080' },
        healthcheck: pythonHealth('http://localhost:5041/health'),
      };
    }

    // Images without an ARM build run through emulation on Apple Silicon.
    W.AMD64_ONLY.forEach((name) => {
      if (!s[name]) return;
      const ordered = {};
      Object.keys(s[name]).forEach((field) => {
        ordered[field] = s[name][field];
        if (field === 'image') {
          ordered['# platform'] = 'No ARM build yet: Docker emulates it on Apple Silicon.';
          ordered.platform = 'linux/amd64';
        }
      });
      s[name] = ordered;
    });
    return s;
  }

  // Orders services the way a reader meets them: Core first, then models, sign-in, interfaces,
  // services and samples, with a heading before each part.
  const SECTIONS = [
    ['Core', ['core', 'core-config-apply', 'valkey']],
    ['Models', ['model-provider', 'ollama', 'ollama-init']],
    ['Sign-in', ['keycloak']],
    ['Web interfaces', ['chat', 'themes', 'admin-frontend', 'quickapps-backend', 'quickapps-frontend']],
    ['Scheduler', ['scheduler', 'scheduler-worker', 'scheduler-postgres']],
    ['MCP Gateway', ['mcp-gateway-init', 'mcp-signin-gateway', 'mcp-signin-router']],
    ['Evaluation', ['evaluation-backend', 'evaluation-metrics', 'evaluation-postgres']],
    ['Analytics: Core logs -> Vector -> Azurite -> ADAS -> ClickHouse', ['logger', 'analytics', 'analytics-enrichment-runner', 'analytics-init', 'analytics-clickhouse', 'analytics-postgres', 'analytics-blob']],
    ['Sample applications: your own code, built from ./samples', ['essay-assistant-app', 'agent-app-sample', 'pre-post-interceptor']],
  ];

  function arrangeServices(services) {
    const out = {};
    let n = 0;
    SECTIONS.forEach(([title, names]) => {
      const present = names.filter((name) => services[name]);
      if (!present.length) return;
      out['#s' + n++] = '';
      out['#t' + n++] = '-'.repeat(91) + '\n' + title + '\n' + '-'.repeat(91);
      present.forEach((name) => {
        out['#b' + n++] = '';
        const { '#': comment, ...spec } = services[name];
        if (comment) out['#c' + n++] = comment;
        out[name] = spec;
      });
    });
    return out;
  }

  function collectVolumes(services) {
    const volumes = {};
    Object.keys(services).forEach((name) => {
      (services[name].volumes || []).forEach((volume) => {
        const source = volume.split(':')[0];
        if (!/^[.\/~$]/.test(source)) volumes[source] = null;
      });
    });
    return volumes;
  }

  // The components that run on the default model, by title, for comments and the README.
  W.defaultModelUsers = (components) => ['chat', 'quick-apps', 'essay-assistant', 'agent-sample']
    .filter((id) => components.has(id))
    .map((id) => W.COMPONENTS.find((component) => component.id === id).title);

  // "A, B and C".
  W.joinList = (items) => (items.length <= 1 ? items.join('') : items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1]);

  W.ENV_SECTIONS = ENV_SECTIONS;
  W.Context = Context;
  W.buildServices = buildServices;
  W.arrangeServices = arrangeServices;
  W.collectVolumes = collectVolumes;
})(typeof window !== 'undefined' ? window : globalThis);
