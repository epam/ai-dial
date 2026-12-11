// What the wizard offers: components, model providers, image versions and ports.
// generator.js turns a selection of these into files; ui.js renders them.
(function (root) {
  'use strict';

  const W = (root.DialWizard = root.DialWizard || {});

  // Image tags tested together.
  W.VERSIONS = {
    DIAL_CORE_VERSION: '0.50.5',
    DIAL_CHAT_VERSION: '1.3.6',
    DIAL_THEMES_VERSION: '0.22.1',
    DIAL_ADMIN_FRONTEND_VERSION: '0.22.1',
    DIAL_MODEL_PROVIDER_VERSION: '0.1.0-rc.0',
    DIAL_QUICKAPPS_BACKEND_VERSION: '0.13.1',
    DIAL_QUICKAPPS_FRONTEND_VERSION: '0.3.0',
    DIAL_SCHEDULER_VERSION: 'development',
    DIAL_MCP_GATEWAY_VERSION: '0.1.0',
    DIAL_EVALUATION_BACKEND_VERSION: '0.5.0',
    DIAL_EVALUATION_METRICS_VERSION: '0.3.0',
    DIAL_ANALYTICS_VERSION: '0.23.0-rc.0',
    DIAL_ANALYTICS_RUNNER_VERSION: '0.23.0-rc.0',
  };

  // Ports published on 127.0.0.1. `key` is the .env variable.
  W.PORTS = [
    { key: 'DIAL_CHAT_PORT', port: 8055, label: 'Chat', component: 'chat' },
    { key: 'DIAL_ADMIN_FRONTEND_PORT', port: 8056, label: 'Admin', component: 'admin' },
    { key: 'QUICKAPPS_FRONTEND_PORT', port: 8057, label: 'Quick Apps', component: 'quick-apps', note: 'If you change it, also change dial:applicationTypeEditorUrl in core/quick-apps-schemas.json.' },
    { key: 'KC_PORT', port: 8058, label: 'Keycloak', component: 'keycloak' },
    { key: 'DIAL_CORE_PORT', port: 8059, label: 'Core API', component: 'core' },
    { key: 'EVALUATION_BACKEND_PORT', port: 8060, label: 'Evaluation API', component: 'evaluation' },
    { key: 'EVALUATION_METRICS_PORT', port: 8061, label: 'Evaluation metrics', component: 'evaluation' },
    { key: 'DIAL_ANALYTICS_PORT', port: 8062, label: 'Analytics API', component: 'analytics' },
    { key: 'DIAL_THEMES_PORT', port: 8063, label: 'Themes', component: ['chat', 'admin', 'quick-apps'] },
    { key: 'OLLAMA_PORT', port: 8064, label: 'Ollama', component: 'ollama' },
    { key: 'AGENT_APP_PORT', port: 8065, label: 'AI Agent Sample', component: 'agent-sample' },
    { key: 'DIAL_ANALYTICS_RUNNER_PORT', port: 8066, label: 'Analytics runner', component: 'analytics' },
    { key: 'SCHEDULER_PORT', port: 8067, label: 'Scheduler', component: 'scheduler' },
    { key: 'MCP_GATEWAY_PORT', port: 8090, label: 'MCP Gateway', component: 'mcp-gateway' },
  ];

  // The systems a setup can be made for. The page detects the one it runs on; the setup's README
  // gives commands for it, and on Linux the setup maps host.docker.internal for Docker Engine.
  W.SYSTEMS = [
    { id: 'mac', title: 'macOS' },
    { id: 'windows', title: 'Windows' },
    { id: 'linux', title: 'Linux' },
  ];

  W.GROUPS = [
    { id: 'platform', title: 'Platform' },
    { id: 'ui', title: 'Web interfaces' },
    { id: 'services', title: 'Services' },
    { id: 'samples', title: 'Sample applications', note: 'Python source you can change, built on the first start.' },
  ];

  // The users that keycloak/realm-config.json creates, all with the password DIAL_USER_PASSWORD,
  // and what each can do. Their roles are read from that file (W.defaultUsers in generator.js).
  // `component`: listed only when it runs.
  W.DEFAULT_USERS = [
    { name: 'dial', can: 'Use every model and application in Chat' },
    { name: 'user', can: 'Use Chat with the `user` role' },
    { name: 'dial-admin', can: 'Use Chat, and manage DIAL in Admin', component: 'admin' },
  ];

  // The roles a user added in the wizard can have: the client roles of keycloak/realm-config.json.
  // A user gets a role in every client, that is every DIAL interface, that defines it. What each
  // role allows comes from the settings of the services: Chat's ADMIN_ROLE_NAMES, Core's
  // access.admin.rules, Admin's AUTH_KEYCLOAK_ADMIN_ROLE_NAMES (app/services.js), and the
  // userRoles of the sample applications (app/generator.js).
  W.USER_ROLES = [
    { id: 'user', description: 'Uses Chat and Quick Apps' },
    { id: 'admin', description: 'Is an admin in Chat and Core, and signs in to Admin' },
    { id: 'ConfigAdmin', description: 'Signs in to Admin' },
  ];

  // `requires`: components added automatically. `services`: what runs, for the summary.
  W.COMPONENTS = [
    {
      id: 'core', group: 'platform', title: 'Core', required: true,
      services: ['core', 'valkey', 'core-config-apply'],
      description: 'The API gateway in front of every model and application. Includes Valkey, its cache, and an importer that registers your models on the first start.',
    },
    {
      id: 'model-provider', group: 'platform', title: 'Model Provider', requires: ['core'], recommended: true,
      services: ['model-provider'],
      description: 'Connects Core to models: OpenAI, Anthropic, Google, Fireworks AI, AWS Bedrock, Vertex AI, Azure AI Foundry, Ollama and any OpenAI-compatible server. Every model goes through it.',
    },
    {
      id: 'ollama', group: 'platform', title: 'Local models (Ollama)', requires: ['model-provider'],
      services: ['ollama', 'ollama-init'],
      description: 'Open-source models on your computer, no API keys needed. Runs in Docker, or uses Ollama installed on your computer.',
    },
    {
      id: 'keycloak', group: 'platform', title: 'Keycloak', requires: ['core'],
      services: ['keycloak'],
      description: 'Sign-in with three ready users. Chat, Admin and the other web interfaces need it. Without it, DIAL takes API keys only.',
    },
    {
      id: 'chat', group: 'ui', title: 'Chat', requires: ['keycloak'],
      services: ['chat', 'themes'],
      description: 'The chat web interface, with Themes for its colors, logos and model icons.',
    },
    {
      id: 'admin', group: 'ui', title: 'Admin', requires: ['keycloak'],
      services: ['admin-frontend', 'themes'],
      description: 'Manage models, applications, keys and roles in Core.',
    },
    {
      id: 'quick-apps', group: 'ui', title: 'Quick Apps', requires: ['chat', 'model-provider'],
      services: ['quickapps-backend', 'quickapps-frontend'],
      description: 'Build agents without code: an editor and the backend that runs them. Opened from Chat.',
    },
    {
      id: 'scheduler', group: 'services', title: 'Scheduler', requires: ['chat'],
      services: ['scheduler', 'scheduler-worker', 'scheduler-postgres'],
      description: 'Scheduled tasks in Chat, and a REST and MCP API to run applications on a schedule.',
    },
    {
      id: 'mcp-gateway', group: 'services', title: 'MCP Gateway', requires: ['keycloak'],
      services: ['mcp-gateway-init', 'mcp-signin-gateway', 'mcp-signin-router'],
      description: 'Lets MCP clients, such as Claude Code or Cursor, sign in and use DIAL toolsets and applications.',
    },
    {
      id: 'analytics', group: 'services', title: 'Analytics', requires: ['admin'],
      services: ['logger', 'analytics', 'analytics-enrichment-runner', 'analytics-init', 'analytics-clickhouse', 'analytics-postgres', 'analytics-blob'],
      description: 'Usage dashboards and sessions in Admin, built from Core\'s request logs.',
    },
    {
      id: 'evaluation', group: 'services', title: 'Evaluation', requires: ['admin', 'model-provider'],
      services: ['evaluation-backend', 'evaluation-metrics', 'evaluation-postgres'],
      description: 'Test suites and quality metrics for models and applications, in Admin. Needs a judge model and an embedding model.',
    },
    {
      id: 'essay-assistant', group: 'samples', title: 'Essay Assistant', requires: ['model-provider'],
      services: ['essay-assistant-app'],
      description: 'An application that writes short essays with your default model.',
    },
    {
      id: 'agent-sample', group: 'samples', title: 'AI Agent Sample', requires: ['model-provider'],
      services: ['agent-app-sample'],
      description: 'An agent with web search and picture analysis. Needs a model that can call tools.',
    },
    {
      id: 'interceptor-sample', group: 'samples', title: 'Pre/post interceptor', requires: ['model-provider'],
      services: ['pre-post-interceptor'],
      description: 'Adds a stage before and after your default model\'s answer, as a second model.',
    },
  ];

  // What each service does, shown under its component.
  W.SERVICE_INFO = {
    core: 'API gateway for every model and application',
    valkey: 'Cache for Core',
    'core-config-apply': 'Registers models and applications in Core on the first start, then exits',
    'model-provider': 'Adapters for OpenAI, Anthropic, Google, Fireworks AI, AWS, Azure and Ollama models',
    ollama: 'Runs the local models',
    'ollama-init': 'Downloads the chosen models, then exits',
    keycloak: 'Sign-in, users and roles',
    chat: 'Chat web interface',
    themes: 'Colors, logos and model icons',
    'admin-frontend': 'Admin web interface',
    'quickapps-backend': 'Runs Quick Apps',
    'quickapps-frontend': 'Quick Apps editor',
    scheduler: 'REST and MCP API',
    'scheduler-worker': 'Runs scheduled tasks on time',
    'scheduler-postgres': 'Database of schedules and runs',
    'mcp-gateway-init': 'Creates the gateway\'s keys and Keycloak client, then exits',
    'mcp-signin-gateway': 'Sign-in for MCP clients',
    'mcp-signin-router': 'Routes MCP requests to Core',
    logger: 'Ships Core\'s request logs to Analytics',
    analytics: 'Analytics API',
    'analytics-enrichment-runner': 'Runs enrichment pipelines',
    'analytics-init': 'Prepares storage and the dashboard catalog, then exits',
    'analytics-clickhouse': 'Analytics database',
    'analytics-postgres': 'Analytics settings database',
    'analytics-blob': 'Log storage, an Azure Blob emulator',
    'evaluation-backend': 'Evaluation API',
    'evaluation-metrics': 'Metric calculations',
    'evaluation-postgres': 'Evaluation database',
    'essay-assistant-app': 'Built from samples/essay_assistant_app',
    'agent-app-sample': 'Built from samples/agent_app_sample',
    'pre-post-interceptor': 'Built from samples/pre_post_interceptor_sample',
  };

  // Ollama models with their DIAL deployment IDs.
  W.OLLAMA_MODELS = [
    { tag: 'qwen2.5:0.5b', id: 'ollama-qwen2.5', name: 'qwen2.5', type: 'chat', tools: true, memoryGb: 0.8, description: 'Small Qwen 2.5 model running locally in Ollama' },
    { tag: 'llama3.2:1b', id: 'ollama-llama3.2', name: 'llama3.2', type: 'chat', tools: true, memoryGb: 1.6, description: 'Small Llama 3.2 model (1B) running locally in Ollama' },
    { tag: 'all-minilm', id: 'ollama-all-minilm', name: 'Ollama embeddings', type: 'embedding', dimensions: 384, memoryGb: 0.1, description: 'Small all-MiniLM embedding model (384 dimensions) running locally in Ollama' },
    { tag: 'llava', id: 'ollama-llava-vision', name: 'Ollama vision', type: 'chat', vision: true, memoryGb: 5.5, description: 'LLaVA picture model running locally in Ollama' },
  ];

  // The `reasoning_effort` values each model accepts, from its provider's documentation. They
  // become Core's `reasoningEfforts` feature, so clients offer only these.
  const EFFORTS = {
    // GPT-6 Luna and GPT-6.1 Terra can also answer without reasoning.
    gpt: ['none', 'low', 'medium', 'high', 'xhigh', 'max'],
    gptSol: ['low', 'medium', 'high', 'xhigh', 'max'],
    claude: ['low', 'medium', 'high', 'xhigh', 'max'],
    // Thinking cannot be turned off on Gemini 4; Model Provider maps the effort to a thinking level.
    gemini: ['low', 'medium', 'high'],
    fireworks: ['low', 'medium', 'high'],
  };

  // The GPT-6 models on OpenAI and Azure AI Foundry: chat through the Responses API, text and
  // pictures in, 1M tokens of context.
  const GPT_MODELS = [
    {
      id: 'gpt-6-luna', name: 'GPT-6 Luna', type: 'chat', reasoningEfforts: EFFORTS.gpt,
      description: 'OpenAI\'s most efficient model, for focused, high-volume tasks',
    },
    {
      id: 'gpt-6.1-terra', name: 'GPT-6.1 Terra', type: 'chat', reasoningEfforts: EFFORTS.gpt,
      description: 'OpenAI\'s fast, efficient model for visual reasoning, precise computer use, and clear, natural writing',
    },
    {
      id: 'gpt-6.1-sol', name: 'GPT-6.1 Sol', type: 'chat', reasoningEfforts: EFFORTS.gptSol,
      description: 'OpenAI\'s model for complex coding, computer use and professional work, close to GPT-6 Astra at a lower cost',
    },
  ];

  const GPT_EMBEDDINGS = {
    id: 'text-embedding-3-small', name: 'OpenAI embeddings (small)', type: 'embedding', dimensions: 1536,
    description: 'OpenAI\'s small text embedding model, with 1536 dimensions',
  };

  // Gemini 4 on the Gemini API and on Vertex AI: small, middle and big, all with 1M tokens of
  // context, and Gemini's multimodal embedding model.
  const GEMINI_MODELS = [
    {
      id: 'gemini-4-hydrogen', name: 'Gemini 4 Hydrogen', type: 'chat', reasoningEfforts: EFFORTS.gemini,
      description: 'Google\'s small Gemini 4 model: fast and efficient, for everyday coding and agents',
    },
    {
      id: 'gemini-4-neon', name: 'Gemini 4 Neon', type: 'chat', reasoningEfforts: EFFORTS.gemini,
      description: 'Google\'s middle Gemini 4 model: frontier intelligence that completes tasks end to end, quickly',
    },
    {
      id: 'gemini-4-carbon', name: 'Gemini 4 Carbon', type: 'chat', reasoningEfforts: EFFORTS.gemini,
      description: 'Google\'s biggest Gemini 4 model, with the strongest reasoning for engineering, science and multimodal work',
    },
  ];

  const GEMINI_EMBEDDINGS = {
    id: 'gemini-embedding-2', name: 'Gemini embeddings 2', type: 'embedding', dimensions: 3072,
    description: 'Google\'s multimodal embedding model for text, pictures, audio, video and PDFs, with 3072 dimensions',
  };

  const CLAUDE = {
    sonnet: { name: 'Claude Sonnet 5.5', type: 'chat', reasoningEfforts: EFFORTS.claude, description: 'Anthropic\'s model for everyday coding, agents and enterprise work, balancing speed and capability' },
    haiku: { name: 'Claude Haiku 5.5', type: 'chat', reasoningEfforts: EFFORTS.claude, description: 'Anthropic\'s fastest and lowest-cost model' },
    opus: { name: 'Claude Opus 5.5', type: 'chat', reasoningEfforts: EFFORTS.claude, description: 'Anthropic\'s most capable Opus model, for complex reasoning, coding and long agentic work' },
  };

  const claude = (tier, id, where, extra) => Object.assign({ id: id }, CLAUDE[tier], extra || {},
    { description: CLAUDE[tier].description + (where ? ', on ' + where : '') });

  // Model providers. app/models.js decides how Model Provider reaches each one, and which Core
  // features each model gets.
  //   fields     values the provider needs; `env` fields go to .env. The page never asks for a
  //              `secret` one: the user adds it to .env after the download. A field that is not
  //              `optional` is required: Docker Compose refuses to start while it is empty.
  //              The names are the setup's own, never the ones SDKs and tools read (such as
  //              ANTHROPIC_API_KEY), so a variable that the shell exports for another tool, which
  //              Compose prefers over .env, never replaces a key.
  //   key        the upstream key in core/config.json, filled from .env by the importer
  //   keyDefault the key's value when its field is optional and empty
  //   hosting    Core's informational `provider` field
  //   models     the models the page lists, with a display name, type and description, to check;
  //              any other model ID can be added, and W.inferModelType (app/models.js) tells its
  //              type. `reasoningEfforts` lists the efforts a model accepts.
  //   modelsUrl  the provider's own list of model IDs, for IDs the page does not list
  //   kinds      kinds of the same provider, chosen in its card: each replaces the provider's
  //              settings with its own (W.withKind in app/models.js)
  W.PROVIDERS = [
    {
      id: 'openai', title: 'OpenAI', hosting: 'OpenAI',
      help: 'Create a key at platform.openai.com, under API keys.',
      fields: [{ env: 'OPENAI_UPSTREAM_KEY', label: 'API key', secret: true }],
      models: GPT_MODELS.map((model) => Object.assign({}, model, { selected: model.id === 'gpt-6-luna' })).concat([GPT_EMBEDDINGS]),
      modelsUrl: 'https://developers.openai.com/api/docs/models',
      vision: true,
      key: '${OPENAI_UPSTREAM_KEY}',
    },
    {
      id: 'anthropic', title: 'Anthropic', hosting: 'Anthropic',
      help: 'Create a key at console.anthropic.com.',
      fields: [{ env: 'ANTHROPIC_UPSTREAM_KEY', label: 'API key', secret: true }],
      models: [
        claude('sonnet', 'claude-sonnet-5-5', null, { selected: true }),
        claude('haiku', 'claude-haiku-5-5'),
        claude('opus', 'claude-opus-5-5'),
      ],
      modelsUrl: 'https://platform.claude.com/docs/en/models/overview',
      vision: true,
      key: '${ANTHROPIC_UPSTREAM_KEY}',
    },
    {
      id: 'gemini', title: 'Google Gemini API', hosting: 'Google',
      help: 'Create a key at aistudio.google.com.',
      fields: [{ env: 'GEMINI_UPSTREAM_KEY', label: 'API key', secret: true }],
      models: GEMINI_MODELS.map((model) => Object.assign({}, model, { selected: model.id === 'gemini-4-hydrogen' })).concat([GEMINI_EMBEDDINGS]),
      modelsUrl: 'https://aistudio.google.com/docs/models',
      vision: true,
      key: '${GEMINI_UPSTREAM_KEY}',
    },
    {
      id: 'fireworks', title: 'Fireworks AI', hosting: 'Fireworks AI',
      help: 'Create a key at fireworks.ai, under API Keys. Fireworks serves Chat Completions, the Responses API and the Anthropic Messages API for every model.',
      fields: [{ env: 'FIREWORKS_UPSTREAM_KEY', label: 'API key', secret: true }],
      models: [
        {
          id: 'accounts/fireworks/models/glm-5p3', name: 'GLM-5.3', type: 'chat', selected: true, reasoningEfforts: EFFORTS.fireworks,
          description: 'Z.ai\'s open GLM-5.3, for coding and agents, served by Fireworks AI',
        },
        {
          id: 'accounts/fireworks/models/glm-5p3-flash', name: 'GLM-5.3 Flash', type: 'chat', vision: true, reasoningEfforts: EFFORTS.fireworks,
          description: 'Z.ai\'s fast, natively multimodal GLM-5.3 Flash, served by Fireworks AI',
        },
        {
          id: 'accounts/fireworks/models/deepseek-v4p1-flash-1017', name: 'DeepSeek V4.1 Flash', type: 'chat', vision: true, reasoningEfforts: EFFORTS.fireworks,
          description: 'DeepSeek\'s V4.1 Flash, the October 2026 update, which also reads pictures, served by Fireworks AI',
        },
      ],
      modelsUrl: 'https://fireworks.ai/models',
      key: '${FIREWORKS_UPSTREAM_KEY}',
    },
    {
      id: 'bedrock', title: 'AWS Bedrock', hosting: 'AWS',
      help: 'An IAM user or role with Bedrock access, and the models enabled in the region. Claude needs a cross-region ID: us., eu. or apac., matching the region.',
      // Model Provider reads them as AWS_ACCESS_KEY_ID, ... (app/services.js).
      fields: [
        { env: 'BEDROCK_ACCESS_KEY_ID', label: 'Access key ID', secret: true },
        { env: 'BEDROCK_SECRET_ACCESS_KEY', label: 'Secret access key', secret: true },
        { env: 'BEDROCK_SESSION_TOKEN', label: 'Session token', secret: true, optional: true },
        { env: 'BEDROCK_REGION', label: 'Region', value: 'us-east-1' },
      ],
      modelsUrl: 'https://docs.aws.amazon.com/bedrock/latest/userguide/models-supported.html',
      models: [
        claude('sonnet', 'us.anthropic.claude-sonnet-5-5', 'AWS Bedrock', { selected: true }),
        claude('haiku', 'us.anthropic.claude-haiku-5-5', 'AWS Bedrock'),
        { id: 'amazon.nova-pro-v1:0', name: 'Amazon Nova Pro', type: 'chat', description: 'Amazon\'s multimodal model, balancing accuracy, speed and cost' },
        { id: 'amazon.titan-embed-text-v2:0', name: 'Titan embeddings v2', type: 'embedding', dimensions: 1024, description: 'Amazon\'s text embedding model, with 1024 dimensions' },
      ],
      vision: true,
    },
    {
      id: 'vertex', title: 'Google Vertex AI', hosting: 'Google',
      help: 'A Google Cloud project with Vertex AI, and a service account key file with access to it.',
      // Model Provider reads them as GCP_PROJECT_ID and GCP_DEFAULT_REGION (app/services.js).
      fields: [
        { env: 'VERTEXAI_PROJECT_ID', label: 'Project ID' },
        { env: 'VERTEXAI_REGION', label: 'Region', value: 'us-central1' },
      ],
      // The service account key file: the user saves it as credentials/google.json.
      credentialsFile: true,
      models: GEMINI_MODELS.map((model) => Object.assign({}, model, { selected: model.id === 'gemini-4-hydrogen' }))
        .concat([claude('sonnet', 'claude-sonnet-5-5@default', 'Google Vertex AI'), GEMINI_EMBEDDINGS]),
      modelsUrl: 'https://docs.cloud.google.com/gemini/platform/models/google-models',
      vision: true,
    },
    {
      id: 'openai-compatible', title: 'OpenAI-compatible server',
      help: 'LM Studio, vLLM, OpenRouter, Azure AI Foundry, or any server with the OpenAI API.',
      fields: [
        { name: 'url', label: 'Base URL', placeholder: 'http://host.docker.internal:1234/v1', value: '' },
        { env: 'OPENAI_COMPATIBLE_UPSTREAM_KEY', label: 'API key', secret: true, optional: true },
      ],
      models: [],
      // What the server supports is unknown, so its models claim neither tools nor pictures,
      // unless the user says a model does.
      tools: false,
      key: '${OPENAI_COMPATIBLE_UPSTREAM_KEY}',
      // The adapter's OpenAI client refuses an empty key, even for servers that need none.
      keyDefault: 'none',
      kinds: [
        {
          id: 'server', title: 'Any server',
          note: 'For a server on this computer, use host.docker.internal instead of localhost.',
        },
        {
          // Foundry's v1 API serves every deployment of a resource at one URL; a request names the
          // deployment as its model. Same URL and key as any server, plus suggested deployments.
          id: 'azure', title: 'Azure AI Foundry', hosting: 'Microsoft Azure',
          note: 'The base URL is your Foundry resource\'s endpoint ending in /openai/v1, and the key is the resource\'s key. A model ID is the name of a deployment: deploy the models in Foundry first, under the same names or yours.',
          fields: [
            { name: 'url', label: 'Base URL', placeholder: 'https://<resource>.services.ai.azure.com/openai/v1', value: '' },
            { env: 'OPENAI_COMPATIBLE_UPSTREAM_KEY', label: 'API key', secret: true },
          ],
          models: GPT_MODELS.map((model) => Object.assign({}, model, {
            selected: model.id === 'gpt-6-luna', vision: true, description: model.description + ', on Azure AI Foundry',
          })).concat([
            {
              id: 'DeepSeek-V4-Pro', name: 'DeepSeek V4 Pro', type: 'chat', vision: false,
              description: 'DeepSeek\'s V4 Pro reasoning model, for language, science and coding, on Azure AI Foundry',
            },
            Object.assign({}, GPT_EMBEDDINGS, { description: GPT_EMBEDDINGS.description + ', on Azure AI Foundry' }),
          ]),
          // Foundry's chat models call tools; the GPT models above also read pictures.
          tools: true,
          // Foundry always needs the key: no placeholder.
          keyDefault: '',
        },
      ],
    },
  ];

  // Images without an ARM build. They get `platform: linux/amd64`: native on Intel and AMD
  // computers, emulated by Docker on Apple Silicon.
  W.AMD64_ONLY = [
    'chat', 'admin-frontend', 'quickapps-backend', 'quickapps-frontend', 'scheduler', 'scheduler-worker',
    'mcp-gateway-init', 'mcp-signin-gateway', 'evaluation-backend', 'evaluation-metrics',
  ];

  // Approximate memory in use (MB) per running service, measured on Docker for an Apple
  // Silicon Mac. Core and Model Provider are counted under load: idle, each uses about half.
  // Ollama adds the largest chosen model on top.
  W.MEMORY_MB = {
    core: 1024, valkey: 20, 'model-provider': 1024, ollama: 70, keycloak: 870, chat: 200, themes: 40,
    'admin-frontend': 460, 'quickapps-backend': 250, 'quickapps-frontend': 150,
    scheduler: 200, 'scheduler-worker': 150, 'scheduler-postgres': 50,
    'mcp-signin-gateway': 60, 'mcp-signin-router': 10,
    logger: 310, analytics: 600, 'analytics-enrichment-runner': 400, 'analytics-clickhouse': 400,
    'analytics-postgres': 55, 'analytics-blob': 60,
    'evaluation-backend': 500, 'evaluation-metrics': 600, 'evaluation-postgres': 50,
    'essay-assistant-app': 80, 'agent-app-sample': 80, 'pre-post-interceptor': 80,
  };
})(typeof window !== 'undefined' ? window : globalThis);
