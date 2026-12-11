// How each provider's models are registered in DIAL Core, through DIAL Model Provider.
//
// Every model uses Core's `interfaces` routing: the model's `baseUrl` is the Model Provider
// adapter that serves it, and each upstream names the provider's API. Chat models also serve the
// Anthropic Messages API, so clients such as Claude Code can use any of them:
//   - Claude serves it natively (Anthropic API, Bedrock and Vertex AI adapters), and so does
//     Fireworks AI, for every model;
//   - every other chat model gets it through a translator, which turns a Messages request into
//     Chat Completions and calls Core back.
// Each model also lists the Core features that are true for it (chatFeatures below).
// See docs_v2/7.services/1.core/1.configuration/4.models.md and 6.translators.md.
(function (root) {
  'use strict';

  const W = (root.DialWizard = root.DialWizard || {});
  const MP = 'http://model-provider:5000/compat/';
  const IMAGE_TYPES = ['image/png', 'image/jpeg'];
  const TRANSLATOR = 'anthropicMessagesToOpenaiChatCompletions';
  // Claude requires max_tokens; Chat Completions clients often leave it out.
  const CLAUDE_MAX_TOKENS = 4096;
  const OPENAI_ROOT = 'https://api.openai.com';
  const FIREWORKS_ROOT = 'https://api.fireworks.ai/inference';
  // Model Provider 0.1.0-rc.0 knows Gemini models up to 3.8. A newer one is served as this model,
  // named in the upstream's extraData.compatible_model_id: same API, same features.
  const GEMINI_REFERENCE = 'gemini-3.8-flash';

  // Core's model features, in the order of its documentation. A model lists only those that are
  // true for it; Core reads a missing one as its default.
  const FEATURES = [
    'systemPromptSupported', 'toolsSupported', 'seedSupported', 'urlAttachmentsSupported',
    'folderAttachmentsSupported', 'accessibleByPerRequestKey', 'contentPartsSupported', 'maxTokensSupported',
    'maxCompletionTokensSupported', 'customTemperatureSupported', 'cacheSupported', 'autoCachingSupported',
    'parallelToolCallsSupported', 'assistantAttachmentsInRequestSupported',
  ];

  // What each way to a chat model accepts besides what every one does (a system prompt,
  // max_tokens, calls with a per-request key): Model Provider's adapter and the provider's API
  // together. Tools and URL attachments also need the model to call tools and read pictures.
  // Every adapter here downloads URL attachments itself.
  const ROUTE_FEATURES = {
    // GPT through the Responses API. Model Provider converts max_tokens and
    // max_completion_tokens, parallel_tool_calls and reasoning_effort, and rejects seed. GPT-6
    // takes no custom temperature. The provider caches long prompts by itself.
    responses: ['contentPartsSupported', 'urlAttachmentsSupported', 'maxCompletionTokensSupported', 'autoCachingSupported', 'parallelToolCallsSupported'],
    // Claude, through the Anthropic adapter: cache breakpoints, and no custom temperature on
    // Claude 5.5. The adapter does not pass parallel_tool_calls on.
    claude: ['contentPartsSupported', 'urlAttachmentsSupported', 'cacheSupported'],
    // Gemini, through the Vertex AI adapter, which passes seed and temperature on. Gemini caches
    // long prompts by itself.
    gemini: ['contentPartsSupported', 'urlAttachmentsSupported', 'seedSupported', 'customTemperatureSupported', 'autoCachingSupported'],
    ollama: ['contentPartsSupported', 'urlAttachmentsSupported', 'seedSupported', 'customTemperatureSupported'],
    // Fireworks' Chat Completions take all of these, and cache long prompts by themselves.
    fireworks: ['contentPartsSupported', 'urlAttachmentsSupported', 'seedSupported', 'maxCompletionTokensSupported', 'customTemperatureSupported', 'autoCachingSupported', 'parallelToolCallsSupported'],
    // Bedrock's Converse API, for models other than Claude.
    converse: ['contentPartsSupported', 'customTemperatureSupported'],
    // Azure AI Foundry's other models, such as DeepSeek, through Chat Completions.
    foundry: ['contentPartsSupported'],
    // A server the wizard knows nothing about.
    unknown: [],
  };

  W.TRANSLATOR = TRANSLATOR;
  W.TRANSLATORS = {
    [TRANSLATOR]: {
      in: 'anthropicMessages',
      out: 'openaiChatCompletions',
      baseUrl: MP + 'openai/openaiChatCompletions',
    },
  };

  // Icons that the Themes service ships, picked by model name.
  const ICONS = [
    [/claude|anthropic/i, 'anthropic.svg'],
    [/(^|[^a-z])(gpt|o\d|openai)/i, 'gpt-5.svg'],
    [/gemini/i, 'Gemini.svg'],
    [/llama/i, 'llama.svg'],
    [/mistral|magistral|codestral/i, 'mistral.svg'],
    [/deepseek/i, 'deepseek.svg'],
    [/grok/i, 'grok.svg'],
    [/kimi/i, 'kimi.svg'],
    [/glm/i, 'zai.svg'],
    [/minimax/i, 'minimax.svg'],
    [/cohere|command-r/i, 'Cohere.svg'],
  ];

  function iconFor(modelId) {
    const match = ICONS.find(([pattern]) => pattern.test(modelId));
    return match ? match[1] : null;
  }

  const isClaude = (modelId) => /claude/i.test(modelId);

  // GPT models answer Chat Completions through the Responses API, which GPT-6 needs to call
  // tools. gpt-oss is an open model, served like any other.
  W.usesResponses = (modelId) => /^(gpt-(?!oss)|o\d)/i.test(modelId);

  // The model Model Provider serves a Gemini model as, when it does not know the model itself.
  W.geminiReference = function (modelId) {
    const major = Number((/^gemini-(\d+)/i.exec(modelId) || [])[1]);
    return major >= 4 ? GEMINI_REFERENCE : null;
  };

  // A provider with kinds, such as the OpenAI-compatible server and Azure AI Foundry, configured by
  // its chosen kind: the kind's settings (fields, models, tools, ...) replace the provider's own.
  W.providerKind = function (provider, settings) {
    if (!provider.kinds) return null;
    const chosen = settings && settings.values && settings.values.kind;
    return provider.kinds.find((kind) => kind.id === chosen) || provider.kinds[0];
  };

  W.withKind = function (provider, settings) {
    const kind = W.providerKind(provider, settings);
    if (!kind || kind === provider.kinds[0]) return Object.assign({}, provider, kind ? { kind: kind.id, note: kind.note } : {});
    return Object.assign({}, provider, kind, { id: provider.id, title: kind.title, kind: kind.id });
  };

  // Every model a provider lists, in all its kinds.
  function listedModels(provider) {
    return provider.models.concat(...(provider.kinds || []).map((kind) => kind.models || []));
  }

  // What kind of model an ID names: 'chat' or 'embedding'. The IDs the wizard lists are known.
  // For any other ID the name tells: embedding models say so (embed, minilm, bge, e5, gte, ...),
  // and everything else is a chat model. So the user never chooses a type.
  const EMBEDDING_NAME = /embed|minilm|voyage|mxbai|(^|[^a-z0-9])(bge|e5|gte|uae)([^a-z]|$)/;
  let knownTypes = null;

  function knownType(id) {
    if (!knownTypes) {
      knownTypes = new Map();
      W.OLLAMA_MODELS.forEach((model) => knownTypes.set(model.tag.toLowerCase(), model.type));
      W.PROVIDERS.forEach((provider) => listedModels(provider).forEach((model) => {
        if (!knownTypes.has(model.id.toLowerCase())) knownTypes.set(model.id.toLowerCase(), model.type);
      }));
    }
    return knownTypes.get(id);
  }

  W.inferModelType = function (modelId) {
    const id = String(modelId || '').trim().toLowerCase();
    const known = knownType(id);
    if (known) return known;
    // A provider's path, such as accounts/fireworks/models/, is not part of the name.
    return EMBEDDING_NAME.test(id.slice(id.lastIndexOf('/') + 1)) ? 'embedding' : 'chat';
  };

  // What a model can do besides answering: call tools, and read pictures. A model's own setting wins
  // (a listed model's, or what the user said of a model added by ID); otherwise the provider's: an
  // OpenAI-compatible server's models claim neither. `provider` is the one W.withKind gives, for a
  // provider with kinds.
  W.modelAbilities = function (provider, model) {
    const chat = model.type === 'chat';
    return {
      tools: chat && (model.tools === true || (model.tools !== false && provider.tools !== false)),
      vision: chat && (model.vision === true || (model.vision !== false && !!provider.vision)),
    };
  };

  function slug(text) {
    return String(text).trim().replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^[-.]+|[-.]+$/g, '');
  }

  // The deployment ID for a provider's model ID: Bedrock's cross-region prefix, Vertex AI's
  // "@default" version and Fireworks' account path add nothing to the name, and Fireworks writes
  // a version's dot as "p": accounts/fireworks/models/glm-5p3 is glm-5.3.
  function deploymentId(providerId, modelId) {
    let id = modelId;
    if (providerId === 'bedrock') id = id.replace(/^(us|eu|apac|jp|au|global|us-gov)\./, '');
    if (providerId === 'vertex') id = id.replace(/@default$/, '');
    if (providerId === 'fireworks') id = id.replace(/^accounts\/[^/]+\/models\//, '').replace(/(\d)p(\d)/g, '$1.$2');
    return slug(id);
  }

  function chatInterfaces(options) {
    const interfaces = { openaiChatCompletions: { mode: 'passthrough' } };
    if (options.responses) interfaces.openaiResponses = { mode: 'passthrough' };
    interfaces.anthropicMessages = options.anthropic
      ? { mode: 'passthrough' }
      : { mode: 'translator', translator: TRANSLATOR };
    return interfaces;
  }

  // Fields every model has, in the order Core's documentation lists them.
  function base(type, info, iconBase) {
    const entry = { type: type, displayName: info.name, description: info.description };
    if (info.provider) entry.provider = info.provider;
    const icon = iconBase && iconFor(info.iconHint || info.overrideName);
    if (icon) entry.iconUrl = iconBase + '/' + icon;
    entry.overrideName = info.overrideName;
    return entry;
  }

  // The features that are true for a chat model, from its route and what the model can do, in the
  // order of Core's documentation. Core reads every other feature as its default.
  function chatFeatures(info, route) {
    const on = new Set(['systemPromptSupported', 'accessibleByPerRequestKey', 'maxTokensSupported'].concat(route.features || []));
    if (info.tools) on.add('toolsSupported');
    else on.delete('parallelToolCallsSupported');
    if (!info.vision) on.delete('urlAttachmentsSupported');
    const features = {};
    FEATURES.forEach((name) => {
      if (on.has(name)) features[name] = true;
    });
    if (info.reasoningEfforts && info.reasoningEfforts.length) features.reasoningEfforts = info.reasoningEfforts.slice();
    return features;
  }

  // Builds the Core entry of one model. `info`: {name, description, provider, overrideName,
  // type, tools, vision, reasoningEfforts, dimensions}. `route`: how Model Provider reaches it, see
  // routeFor().
  function entryFor(info, route, iconBase) {
    const entry = base(info.type, info, iconBase);
    entry.baseUrl = MP + route.adapter;
    if (info.type === 'embedding') {
      entry.interfaces = { openaiEmbeddings: { mode: 'passthrough' } };
      if (route.upstream) entry.upstreams = [route.upstream];
      if (info.dimensions) entry.embeddingDimensions = info.dimensions;
      entry.features = { accessibleByPerRequestKey: true };
      return entry;
    }
    entry.interfaces = chatInterfaces({ responses: route.responses, anthropic: route.anthropic });
    if (route.upstream) entry.upstreams = [route.upstream];
    if (isClaude(info.overrideName)) entry.defaults = { max_tokens: CLAUDE_MAX_TOKENS };
    if (info.vision) entry.inputAttachmentTypes = IMAGE_TYPES.slice();
    entry.features = chatFeatures(info, route);
    return entry;
  }

  // An upstream that names the provider's root URL: Core appends each API's own path, for
  // example /v1/chat/completions. `apis` lists the interfaces the upstream serves.
  function rootUpstream(id, baseUrl, key, apis) {
    const interfaces = {};
    apis.forEach((api) => {
      interfaces[api] = {};
    });
    return { id: id, baseUrl: baseUrl, key: key, interfaces: interfaces };
  }

  // An upstream at an OpenAI root for a GPT model: Core sends Chat Completions to the Responses
  // API, and Model Provider converts them, so GPT-6 can call tools; Responses API requests go
  // through as they are.
  function responsesUpstream(id, baseUrl, key) {
    return { id: id, baseUrl: baseUrl, key: key, interfaces: { openaiChatCompletions: { endpoint: baseUrl + '/v1/responses' }, openaiResponses: {} } };
  }

  // Azure AI Foundry's v1 API at <resource>/openai/v1, which serves every deployment of the
  // resource. GPT models go through the Responses API, like OpenAI's; other models, such as
  // DeepSeek, through Chat Completions.
  function foundryRoute(provider, model, url) {
    const root = url.replace(/\/v1$/, '');
    if (model.type === 'embedding') return { adapter: 'openai', upstream: rootUpstream('azure', root, provider.key, ['openaiEmbeddings']) };
    if (W.usesResponses(model.id)) return { adapter: 'openai', responses: true, features: ROUTE_FEATURES.responses, upstream: responsesUpstream('azure', root, provider.key) };
    return { adapter: 'openai', features: ROUTE_FEATURES.foundry, upstream: rootUpstream('azure', root, provider.key, ['openaiChatCompletions']) };
  }

  // How Model Provider reaches a provider's model: the adapter, the upstream, what the way there
  // accepts (`features`, see ROUTE_FEATURES), and whether the model also serves the Responses API
  // and the Anthropic Messages API natively (`anthropic`), without the translator.
  function routeFor(provider, model, settings, ollamaRoot) {
    const embedding = model.type === 'embedding';
    switch (provider.id) {
      case 'ollama':
        return {
          adapter: 'openai',
          responses: !embedding && !model.vision,
          features: ROUTE_FEATURES.ollama,
          upstream: rootUpstream('ollama', ollamaRoot, 'ollama',
            embedding ? ['openaiEmbeddings'] : model.vision ? ['openaiChatCompletions'] : ['openaiChatCompletions', 'openaiResponses']),
        };
      case 'openai':
        if (embedding) return { adapter: 'openai', upstream: rootUpstream('openai', OPENAI_ROOT, provider.key, ['openaiEmbeddings']) };
        return { adapter: 'openai', responses: true, features: ROUTE_FEATURES.responses, upstream: responsesUpstream('openai', OPENAI_ROOT, provider.key) };
      case 'anthropic':
        // The OpenAI adapter serves Claude from the Anthropic API, for Chat Completions and as
        // the native Messages API. Both use the upstream's endpoint. The Anthropic API also caches
        // a whole conversation on its own.
        return {
          adapter: 'openai',
          anthropic: true,
          features: ROUTE_FEATURES.claude.concat(['autoCachingSupported']),
          upstream: { id: 'anthropic', endpoint: 'https://api.anthropic.com/v1/messages', key: provider.key },
        };
      case 'gemini': {
        // The Vertex AI adapter calls the Gemini API itself when the upstream has a key. Its
        // OpenAI-compatible embeddings endpoint goes through the OpenAI adapter.
        if (embedding) {
          return {
            adapter: 'openai',
            upstream: { id: 'gemini', key: provider.key, interfaces: { openaiEmbeddings: { endpoint: 'https://generativelanguage.googleapis.com/v1beta/openai/embeddings' } } },
          };
        }
        const upstream = { id: 'gemini', key: provider.key };
        const reference = W.geminiReference(model.id);
        if (reference) upstream.extraData = { compatible_model_id: reference };
        return { adapter: 'vertexai', features: ROUTE_FEATURES.gemini, upstream: upstream };
      }
      case 'fireworks':
        // Fireworks serves every model through all three APIs at one root, where Core appends
        // each API's path. Model Provider passes each request on: no translator.
        return {
          adapter: 'openai',
          responses: !embedding,
          anthropic: !embedding,
          features: ROUTE_FEATURES.fireworks,
          upstream: rootUpstream('fireworks', FIREWORKS_ROOT, provider.key,
            embedding ? ['openaiEmbeddings'] : ['openaiChatCompletions', 'openaiResponses', 'anthropicMessages']),
        };
      case 'bedrock':
        // Credentials come from Model Provider's environment (AWS_*), so no upstream.
        return { adapter: 'bedrock', anthropic: isClaude(model.id), features: isClaude(model.id) ? ROUTE_FEATURES.claude : ROUTE_FEATURES.converse };
      case 'vertex': {
        // Credentials come from Model Provider's environment too. A Gemini model that Model
        // Provider does not know gets an upstream only to name the model it is served as.
        if (isClaude(model.id)) return { adapter: 'vertexai', anthropic: true, features: ROUTE_FEATURES.claude };
        const reference = !embedding && W.geminiReference(model.id);
        return {
          adapter: 'vertexai',
          features: /^gemini/i.test(model.id) ? ROUTE_FEATURES.gemini : ROUTE_FEATURES.unknown,
          upstream: reference ? { id: 'vertex', extraData: { compatible_model_id: reference } } : undefined,
        };
      }
      case 'openai-compatible': {
        const url = String(settings.values.url || '').trim().replace(/\/+$/, '');
        if (provider.kind === 'azure') return foundryRoute(provider, model, url);
        const api = embedding ? 'openaiEmbeddings' : 'openaiChatCompletions';
        // A URL that ends in /v1 is the server's root plus Core's own /v1 path.
        const upstream = /\/v1$/.test(url)
          ? rootUpstream('server', url.slice(0, -3), provider.key, [api])
          : { id: 'server', key: provider.key, interfaces: { [api]: { endpoint: url + (embedding ? '/embeddings' : '/chat/completions') } } };
        return { adapter: 'openai', features: ROUTE_FEATURES.unknown, upstream: upstream };
      }
      default:
        throw new Error('Unknown provider ' + provider.id);
    }
  }

  // Every model that the chosen components and providers register in Core.
  // Returns [{id, name, provider, providerTitle, type, tools, vision, tag?, memoryGb?, entry}].
  // `iconBase` is the Themes service's public URL, or null when Themes does not run.
  W.buildModels = function (state, components, iconBase) {
    const models = [];
    if (!components.has('model-provider')) return models;
    const takenIds = new Set();
    const takenNames = new Set();
    function unique(id, suffix) {
      let result = id || suffix;
      if (takenIds.has(result)) result = id + '-' + suffix;
      for (let n = 2; takenIds.has(result); n++) result = id + '-' + suffix + '-' + n;
      takenIds.add(result);
      return result;
    }
    function uniqueName(name, providerTitle) {
      const result = takenNames.has(name) ? name + ' (' + providerTitle + ')' : name;
      takenNames.add(result);
      return result;
    }
    function add(provider, model, settings, extra) {
      const route = routeFor(provider, model, settings, extra.ollamaRoot);
      const abilities = W.modelAbilities(provider, model);
      const info = {
        name: uniqueName(model.name || model.id, provider.title),
        description: model.description || (model.name || model.id) + ' from ' + provider.title + ', through DIAL Model Provider',
        provider: provider.hosting,
        overrideName: model.id,
        type: model.type,
        tools: abilities.tools,
        vision: abilities.vision,
        reasoningEfforts: model.reasoningEfforts,
        dimensions: model.dimensions,
      };
      const suffix = provider.kind === 'azure' ? 'azure' : provider.id === 'openai-compatible' ? 'custom' : provider.id;
      const id = unique(extra.id || deploymentId(provider.id, model.id), suffix);
      models.push(Object.assign({
        id: id, name: info.name, provider: provider.id, providerTitle: provider.title, type: model.type,
        tools: info.tools, vision: info.vision, entry: entryFor(info, route, iconBase),
      }, extra.fields || {}));
    }

    if (components.has('ollama')) {
      const host = state.ollama.mode === 'host';
      const ollama = { id: 'ollama', title: 'Ollama', hosting: host ? 'This computer' : 'Ollama in Docker', key: 'ollama' };
      const ollamaRoot = host ? 'http://host.docker.internal:11434' : 'http://ollama:11434';
      const where = host ? 'in Ollama on this computer' : 'locally in Ollama';
      W.OLLAMA_MODELS.filter((model) => state.ollama.models.includes(model.tag)).forEach((model) => {
        add(ollama, {
          id: model.tag, name: model.name, type: model.type, tools: !!model.tools, vision: !!model.vision,
          dimensions: model.dimensions, description: model.description.replace('locally in Ollama', where),
        }, null, { id: model.id, ollamaRoot: ollamaRoot, fields: { tag: model.tag, memoryGb: model.memoryGb } });
      });
      state.ollama.extra.map((tag) => tag.trim()).filter(Boolean).forEach((tag) => {
        if (W.OLLAMA_MODELS.some((model) => model.tag === tag)) return;
        const name = tag.replace(/:latest$/, '');
        const type = W.inferModelType(tag);
        add(ollama, { id: tag, name: name, type: type, tools: false, vision: false, description: 'Ollama ' + (type === 'embedding' ? 'embedding model ' : 'model ') + tag + ' running ' + where },
          null, { id: 'ollama-' + slug(name), ollamaRoot: ollamaRoot, fields: { tag: tag } });
      });
    }

    W.PROVIDERS.forEach((listed) => {
      const settings = state.providers[listed.id];
      if (!settings || !settings.enabled) return;
      if (listed.id === 'openai-compatible' && !String(settings.values.url || '').trim()) return;
      const provider = W.withKind(listed, settings);
      settings.models.forEach((chosen) => {
        const modelId = chosen.id.trim();
        if (!modelId) return;
        const known = provider.models.find((model) => model.id === modelId && model.type === chosen.type) || {};
        // A model added by ID keeps what the user said it can do.
        const said = {};
        if (typeof chosen.tools === 'boolean') said.tools = chosen.tools;
        if (typeof chosen.vision === 'boolean') said.vision = chosen.vision;
        add(provider, Object.assign({}, known, said, { id: modelId, type: chosen.type }), settings, {});
      });
    });
    return models;
  };

  // The translators that the models use, for the `translators` section of core/config.json.
  W.usedTranslators = function (models) {
    const used = {};
    models.forEach((model) => {
      Object.values(model.entry.interfaces || {}).forEach((entry) => {
        if (entry && entry.mode === 'translator' && W.TRANSLATORS[entry.translator]) used[entry.translator] = W.TRANSLATORS[entry.translator];
      });
    });
    return used;
  };
})(typeof window !== 'undefined' ? window : globalThis);
