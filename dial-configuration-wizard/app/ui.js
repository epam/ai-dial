// The wizard page: renders the catalog, keeps the state, previews and downloads the setup.
//
// The docs page src/pages/configuration-wizard.js holds the markup. It calls
// DialWizard.mountUI(element) when the page is shown, and the function mountUI returns when the
// page goes away. Buttons, badges and alerts use the docs site's Infima classes.
(function (root) {
  'use strict';

  const W = root.DialWizard;
  const STORAGE_KEY = 'dial-configuration-wizard/state';
  const RUN_COMMAND = 'docker compose up --wait --remove-orphans';
  // Infima's alert class for each level of problem.
  const PROBLEM_ALERTS = { error: 'alert alert--danger', warning: 'alert alert--warning' };
  const systemTitle = (id) => (W.SYSTEMS.find((system) => system.id === id) || { title: id }).title;

  // The element the wizard is mounted in, and the system this browser runs on, or null (a phone,
  // for example). mountUI sets both.
  let page = null;
  let DETECTED = null;

  const $ = (id) => page.querySelector('#' + id);
  const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (text) => String(text == null ? '' : text).replace(/[&<>"']/g, (ch) => ESCAPES[ch]);
  const titleOf = (id) => (W.COMPONENTS.find((component) => component.id === id) || { title: id }).title;
  const list = (items) => (items.length <= 1 ? items.join('') : items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1]);

  let state = null;
  let result = null;
  let currentFile = 'docker-compose.yml';

  // --------------------------------------------------------------------------------------------
  // State
  // --------------------------------------------------------------------------------------------

  function loadState() {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const raw = JSON.parse(saved);
        const loaded = W.normalizeState(raw);
        if (!raw.os && DETECTED) loaded.os = DETECTED;
        return loaded;
      }
    } catch (error) {
      // Private windows and blocked storage: start fresh.
    }
    return W.defaultState(DETECTED);
  }

  function saveState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(W.publicState(state)));
    } catch (error) {
      // Not saving is fine; the page still works.
    }
  }

  // Applies a change, then redraws. `parts` limits the redraw, so a text field keeps its focus.
  function update(change, parts) {
    if (change) change(state);
    result = W.generate(state);
    saveState();
    render(parts || ['system', 'components', 'models', 'defaults', 'advanced', 'summary']);
  }

  // --------------------------------------------------------------------------------------------
  // Rendering
  // --------------------------------------------------------------------------------------------

  const RENDERERS = {
    system: () => ($('system').innerHTML = renderSystem()),
    components: () => ($('components').innerHTML = renderComponents()),
    models: () => ($('models').innerHTML = renderModels()),
    defaults: () => {
      const target = $('defaults');
      if (target) target.innerHTML = renderDefaults();
    },
    advanced: () => ($('advanced').innerHTML = renderAdvanced()),
    summary: () => {
      $('summary').innerHTML = renderSummary();
      $('mobile-bar').innerHTML = renderActions();
    },
  };

  function render(parts) {
    // A file read can finish after the page has gone.
    if (!page) return;
    const focused = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.key : null;
    const selection = focused && 'selectionStart' in document.activeElement ? [document.activeElement.selectionStart, document.activeElement.selectionEnd] : null;
    parts.forEach((part) => RENDERERS[part]());
    if (parts.includes('components')) fitChips();
    // Autofill and accessibility tools expect every field to have a name.
    page.querySelectorAll('input:not([name]), select:not([name])').forEach((field) => {
      if (field.dataset.key) field.name = field.dataset.key;
    });
    if (!focused) return;
    const again = page.querySelector('[data-key="' + CSS.escape(focused) + '"]');
    if (again && again !== document.activeElement) {
      again.focus();
      if (selection && typeof again.setSelectionRange === 'function') {
        try {
          again.setSelectionRange(selection[0], selection[1]);
        } catch (error) {
          // Some input types do not support a selection.
        }
      }
    }
  }

  // Cards look like the ones in the DIAL Chat catalog: a tile with two letters, a small type label
  // above the title, a description cut to two lines, and the controls on the right. Components
  // are rows of a list instead, like the catalog's list view, with the same tiles and chips.

  // The letters on a card's tile: the first letters of the first two words, or the first two
  // letters of a single word. A name in brackets is used instead, so "Local models (Ollama)" has
  // the same OL as the Ollama card under Models.
  function initials(title) {
    const named = /\(([^)]+)\)/.exec(title);
    const words = (named ? named[1] : title).split(/\s+/).filter(Boolean);
    return (words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2)).toUpperCase();
  }

  // `tone` colors the tile and the type label: a component group, 'ollama' or 'provider'.
  // `control` is the checkbox, switch, tabs or button on the right of the title.
  function cardHead(tone, label, title, control, tag) {
    const element = tag || 'div';
    return '<' + element + ' class="card-head tone--' + tone + '"><span class="tile" aria-hidden="true">' + esc(initials(title)) + '</span>' +
      '<span class="card-heading"><span class="card-type">' + esc(label) + '</span><span class="card-title">' + esc(title) + '</span></span>' +
      (control || '') + '</' + element + '>';
  }

  // A text cut to two lines on the card. The tooltip has all of it.
  function cardText(text) {
    return '<p class="card-text" title="' + esc(text) + '">' + esc(text) + '</p>';
  }

  // Every service as a chip, whose tooltip says what the service does, and a "+N" chip. fitChips
  // shows at most three, on the title's line, and "+N" for the others.
  const MAX_CHIPS = 3;
  function serviceChips(names) {
    const about = (name) => name + ': ' + (W.SERVICE_INFO[name] || '');
    const chips = names.map((name) => '<li class="chip" data-service="' + esc(name) + '" title="' + esc(about(name)) + '"><code>' + esc(name) + '</code></li>');
    return '<ul class="chips" aria-label="Services">' + chips.join('') + '<li class="chip chip--more" hidden></li></ul>';
  }

  // Chips stay whole and on one line: those that do not fit, and any after the third, go into
  // "+N", whose tooltip lists them. Runs after the components are drawn, and when the page resizes.
  function fitChips() {
    if (!page) return;
    page.querySelectorAll('.component-row .chips').forEach((list) => {
      // Not laid out, so nothing to measure.
      if (!list.clientWidth) return;
      const chips = Array.from(list.querySelectorAll('.chip[data-service]'));
      const more = list.querySelector('.chip--more');
      const show = (count) => {
        chips.forEach((chip, index) => {
          chip.hidden = index >= count;
        });
        const rest = chips.slice(count);
        more.hidden = !rest.length;
        more.title = rest.map((chip) => chip.title).join('\n');
        more.innerHTML = '+' + rest.length + '<span class="visually-hidden">: ' + esc(rest.map((chip) => chip.dataset.service).join(', ')) + '</span>';
      };
      let count = Math.min(MAX_CHIPS, chips.length);
      show(count);
      while (count > 0 && list.scrollWidth > list.clientWidth) show(--count);
    });
  }

  let fitFrame = 0;
  function onResize() {
    cancelAnimationFrame(fitFrame);
    fitFrame = requestAnimationFrame(fitChips);
  }

  function badge(kind, text) {
    return '<span class="badge badge--' + kind + '" title="' + esc(text) + '">' + esc(text) + '</span>';
  }

  function radio(name, value, checked, label, data) {
    return '<label><input type="radio" name="' + name + '" value="' + esc(value) + '" ' + data + ' data-key="' + name + '-' + esc(value) + '"' +
      (checked ? ' checked' : '') + '>' + esc(label) + '</label>';
  }

  function renderSystem() {
    const os = state.os;
    const systems = W.SYSTEMS.map((system) => radio('system', system.id, os === system.id, system.title, 'data-system')).join('');
    const docker = os === 'linux'
      ? '<div class="segmented" role="radiogroup" aria-label="Docker on Linux">' +
        radio('docker', 'engine', state.docker === 'engine', 'Docker Engine', 'data-docker') +
        radio('docker', 'desktop', state.docker === 'desktop', 'Docker Desktop', 'data-docker') + '</div>'
      : '';
    const detected = !DETECTED ? 'Choose the computer you will run DIAL on.'
      : DETECTED === os ? 'Detected from this browser.'
      : 'This browser runs on ' + systemTitle(DETECTED) + '.';
    const effects = {
      mac: 'The README of your setup gives Terminal commands and Docker Desktop settings. Ollama is best installed on the Mac itself, where it uses the GPU.',
      windows: 'The README of your setup gives PowerShell commands, and the memory settings of Docker Desktop on WSL 2.',
      linux: state.docker === 'engine'
        ? 'The README of your setup gives shell commands for Docker Engine. Containers reach this computer through <code>host-gateway</code>, for Ollama or LM Studio installed on it.'
        : 'The README of your setup gives shell commands and Docker Desktop settings.',
    }[os];
    return '<div class="system-row"><div class="segmented" role="radiogroup" aria-label="Your computer">' + systems + '</div>' + docker + '</div>' +
      '<p class="help">' + esc(detected) + ' ' + effects + '</p>';
  }

  // The services a component brings: those that run when it is on (Ollama on this computer has no
  // ollama container, for example), or all of them when it is off.
  function servicesOf(component, on) {
    const names = Array.from(new Set(component.services));
    return on ? names.filter((name) => result.services[name]) : names;
  }

  function renderComponents() {
    const running = result.components.running;
    const neededBy = result.components.neededBy;
    return W.GROUPS.map((group) => {
      const rows = W.COMPONENTS.filter((component) => component.group === group.id).map((component) => {
        const id = component.id;
        const on = running.has(id);
        const chosen = state.components.includes(id);
        const needers = (neededBy[id] || []).filter((other) => running.has(other));
        const locked = !!component.required || needers.length > 0;
        const added = on && !chosen && !component.required;
        let status = '';
        if (component.required) status = badge('secondary', 'Always included');
        else if (needers.length) status = badge('success', (added ? 'Added for ' : 'Needed by ') + list(needers.map(titleOf)));
        else if (component.recommended && !on) status = badge('primary', 'Recommended');
        const requires = (component.requires || []).filter((other) => other !== 'core');
        const adds = requires.length ? '<span class="row-note">Adds ' + esc(list(requires.map(titleOf))) + '</span>' : '';
        const check = '<input type="checkbox" class="row-check" data-component="' + id + '" data-key="component-' + id + '"' +
          (on ? ' checked' : '') + (locked ? ' disabled' : '') + ' aria-label="' + esc(component.title) + '">';
        // Not "row": Infima's grid .row has negative side margins.
        const classes = ['component-row', 'tone--' + group.id, on ? (added ? 'added' : 'on') : '', locked ? 'locked' : ''].filter(Boolean).join(' ');
        // One row per component: the tile; the title with its services, and the description under
        // them; the badge and what it adds; the checkbox.
        return '<label class="' + classes + '">' +
          '<span class="tile" aria-hidden="true">' + esc(initials(component.title)) + '</span>' +
          '<span class="row-main"><span class="row-title"><span class="card-title">' + esc(component.title) + '</span>' +
          serviceChips(servicesOf(component, on)) + '</span>' +
          '<span class="row-text" title="' + esc(component.description) + '">' + esc(component.description) + '</span></span>' +
          '<span class="row-status">' + status + adds + '</span>' +
          check +
          '</label>';
      }).join('');
      return '<section class="group"><div class="group-head"><h3>' + esc(group.title) + '</h3>' +
        (group.note ? '<p>' + esc(group.note) + '</p>' : '') + '</div><div class="row-list">' + rows + '</div></section>';
    }).join('');
  }

  function renderOllama() {
    const running = result.components.running;
    if (!running.has('ollama')) {
      return '<div class="card card--wide">' +
        cardHead('ollama', 'Local models', 'Ollama',
          '<button type="button" class="button button--secondary button--outline button--sm" data-enable="ollama" data-key="enable-ollama">Add Ollama</button>') +
        cardText('Run open-source models on your computer, with no API keys.') + '</div>';
    }
    const mode = state.ollama.mode;
    const macHint = state.os === 'mac' && mode === 'docker'
      ? '<div class="alert alert--info">On a Mac, choose <strong>On this computer</strong>: Ollama installed on the Mac uses the GPU, while Ollama in Docker can use only the CPU and is much slower.</div>'
      : '';
    const modeHelp = mode === 'host'
      ? 'DIAL uses Ollama installed on this computer, at <code>localhost:11434</code>, and downloads the models into it. Install Ollama from <a href="https://ollama.com" target="_blank" rel="noopener">ollama.com</a> and start it before DIAL.' +
        (W.mapsHostGateway(state) ? ' On Docker Engine, Ollama must listen on <code>0.0.0.0</code>; the README of your setup shows how.' : '')
      : 'Ollama runs in Docker, on the CPU. Models are kept in a Docker volume.' +
        (state.os === 'mac' ? '' : ' Ollama installed on this computer uses an NVIDIA or AMD graphics card, for bigger models.');
    const options = W.OLLAMA_MODELS.map((model) => {
      const checked = state.ollama.models.includes(model.tag);
      const kind = model.type === 'embedding' ? 'Embeddings' : model.vision ? 'Pictures' : model.tools ? 'Chat, tools' : 'Chat';
      return '<label class="model-option"><input type="checkbox" data-ollama-model="' + esc(model.tag) + '" data-key="ollama-' + esc(model.tag) + '"' + (checked ? ' checked' : '') + '>' +
        '<span><code>' + esc(model.tag) + '</code><small>' + kind + ' · ' + model.memoryGb + ' GB memory</small></span></label>';
    }).join('');
    // Tags added by hand, checked; unchecking one removes it. Their size is unknown.
    const extra = state.ollama.extra.map((tag) =>
      '<label class="model-option" title="Added by tag. Uncheck to remove it."><input type="checkbox" checked data-ollama-remove="' + esc(tag) + '" data-key="ollama-extra-' + esc(tag) + '">' +
      '<span><code>' + esc(tag) + '</code><small>' + (W.inferModelType(tag) === 'embedding' ? 'Embeddings' : 'Chat') + ' · added by tag</small></span></label>'
    ).join('');
    const tabs = '<div class="segmented" role="radiogroup" aria-label="Where Ollama runs">' +
      '<label><input type="radio" name="ollama-mode" value="docker" data-ollama-mode data-key="ollama-mode-docker"' + (mode === 'docker' ? ' checked' : '') + '>In Docker</label>' +
      '<label><input type="radio" name="ollama-mode" value="host" data-ollama-mode data-key="ollama-mode-host"' + (mode === 'host' ? ' checked' : '') + '>On this computer</label>' +
      '</div>';
    return '<div class="card card--wide card--open">' + cardHead('ollama', 'Local models', 'Ollama', tabs) +
      '<div class="card-body">' + macHint + '<p class="help">' + modeHelp + '</p>' +
      '<div class="model-list">' + options + extra + '</div>' +
      '<div class="field">' + renderAdder('ollama', 'mistral:7b') + '</div>' +
      '</div></div>';
  }

  // The field for a model ID that is not listed. Always open: a model the page does not list is
  // as welcome as a listed one. `id` is a provider ID, or 'ollama'.
  function renderAdder(id, placeholder) {
    const ollama = id === 'ollama';
    const input = ollama
      ? '<input type="text" placeholder="' + esc(placeholder) + '" aria-label="Other Ollama model" data-add-ollama-input data-key="add-ollama-input" spellcheck="false" autocomplete="off">' +
        '<button type="button" class="button button--secondary button--outline" data-add-ollama data-key="add-ollama">Add</button>'
      : '<input type="text" placeholder="' + esc(placeholder) + '" aria-label="Other model ID" data-add-model-input="' + id + '" data-key="add-model-' + id + '" spellcheck="false" autocomplete="off">' +
        '<button type="button" class="button button--secondary button--outline" data-add-model="' + id + '" data-key="add-model-button-' + id + '">Add</button>';
    return '<span class="add-label">' + (ollama ? 'Other Ollama model' : 'Other model ID') + '</span>' +
      '<div class="inline-add">' + input + '</div>' +
      '<span class="add-hint" data-model-hint="' + id + '">' + esc(ollama ? OLLAMA_HINT : MODEL_HINT) + '</span>';
  }

  // A provider with kinds, such as the OpenAI-compatible server and Azure AI Foundry, chooses one at
  // the top of its card. The kind's note says what its fields take.
  function renderKinds(listed, provider) {
    if (!listed.kinds) return '';
    const name = 'kind-' + listed.id;
    return '<div class="segmented" role="radiogroup" aria-label="Kind of ' + esc(listed.title) + '">' +
      listed.kinds.map((kind) => '<label><input type="radio" name="' + name + '" value="' + kind.id + '" data-provider-kind="' + listed.id + '" data-key="' + name + '-' + kind.id + '"' +
        (kind.id === provider.kind ? ' checked' : '') + '>' + esc(kind.title) + '</label>').join('') +
      '</div>' + (provider.note ? '<p class="help">' + esc(provider.note) + '</p>' : '');
  }

  // Where a secret goes instead of a field: the page never asks for one. `name` is the .env
  // variable, or a file in the setup's folder.
  function keySlot(label, name, where, optional) {
    return '<div class="field"><span>' + esc(label) + (optional ? ' <span class="optional">(optional)</span>' : '') + '</span>' +
      '<div class="key-slot"><code>' + esc(name) + '</code><span>' + esc(where) + '</span></div></div>';
  }

  function renderProvider(listed) {
    const settings = state.providers[listed.id];
    const provider = W.withKind(listed, settings);
    const on = settings.enabled;
    let body = '';
    if (on) {
      const fields = provider.fields.map((field) => {
        const name = field.env || field.name;
        if (field.secret) {
          const info = W.providerField(provider, field, settings);
          return keySlot(field.label, name, info.fallback ? 'in .env, after the download; leave ' + info.fallback + ' if the server needs no key' : 'in .env, after the download', field.optional);
        }
        const value = settings.values[name] || '';
        // The label and its "(optional)" stay on one line, so fields side by side line up.
        return '<label class="field"><span>' + esc(field.label) + (field.optional ? ' <span class="optional">(optional)</span>' : '') + '</span>' +
          '<input type="text" value="' + esc(value) + '" placeholder="' + esc(field.placeholder || '') + '"' +
          ' data-provider-field="' + provider.id + '" data-field="' + esc(name) + '" data-key="field-' + provider.id + '-' + esc(name) + '" autocomplete="off" spellcheck="false"></label>';
      }).join('');
      const credentials = provider.credentialsFile ? keySlot('Service account key file', 'credentials/google.json', 'save it there, after the download') : '';
      // The provider's listed models, with their types: the user only picks.
      const option = (model, checked) => {
        const abilities = W.modelAbilities(provider, model);
        const kind = model.type === 'embedding' ? 'Embeddings'
          : ['Chat'].concat(abilities.tools ? ['tools'] : [], abilities.vision ? ['pictures'] : []).join(', ');
        return '<label class="model-option">' +
          '<input type="checkbox" data-model-toggle="' + provider.id + '" data-model-id="' + esc(model.id) + '" data-model-type="' + model.type + '" data-key="model-' + provider.id + '-' + esc(model.id) + '"' + (checked ? ' checked' : '') + '>' +
          '<span><code>' + esc(model.id) + '</code><small>' + kind + '</small></span></label>';
      };
      const listedOptions = provider.models.map((model) => option(model, settings.models.some((item) => item.id === model.id))).join('');
      // Models added by ID: one row each, with what the model can do, which the user says.
      const added = settings.models.filter((model) => !provider.models.some((item) => item.id === model.id)).map((model) => {
        const key = 'added-' + provider.id + '-' + model.id;
        const abilities = W.modelAbilities(provider, model);
        const ability = (name, label, checked) => '<label class="role-option"><input type="checkbox" data-model-ability="' + name + '" data-provider="' + provider.id + '" data-model-id="' + esc(model.id) + '" data-key="' + esc(key) + '-' + name + '"' +
          (checked ? ' checked' : '') + '>' + label + '</label>';
        const can = model.type === 'chat'
          ? '<span class="user-roles" role="group" aria-label="What ' + esc(model.id) + ' can do">' + ability('tools', 'Calls tools', abilities.tools) + ability('vision', 'Reads pictures', abilities.vision) + '</span>'
          : '<span></span>';
        return '<div class="added-model"><code>' + esc(model.id) + '</code>' +
          '<span class="muted">' + (model.type === 'chat' ? 'Chat' : 'Embeddings') + '</span>' + can +
          '<button type="button" class="icon-button" data-model-remove="' + provider.id + '" data-model-id="' + esc(model.id) + '" data-key="' + esc(key) + '-remove" aria-label="Remove ' + esc(model.id) + '" title="Remove">&times;</button></div>';
      }).join('');
      // What the list holds, and where to find any other model ID: the provider's own list.
      const where = provider.modelsUrl ? ' <a href="' + esc(provider.modelsUrl) + '" target="_blank" rel="noopener">' + esc(provider.title) + '\'s model list</a> has the others.' : '';
      const status = provider.models.length
        ? 'Check the listed models, or add any other ID that ' + esc(provider.title) + ' serves.' + where
        : 'Add the ID of each model the server serves.';
      // A Fireworks AI ID starts with its account path: the placeholder shows it.
      const path = provider.models.length ? (/^.*\//.exec(provider.models[0].id) || [''])[0] : '';
      body = '<div class="card-body"><p class="help">' + esc(listed.help) + '</p>' + renderKinds(listed, provider) +
        (fields || credentials ? '<div class="fields">' + fields + credentials + '</div>' : '') +
        '<div class="field">Models<p class="help models-status">' + status + '</p>' +
        (listedOptions ? '<div class="model-list">' + listedOptions + '</div>' : '') +
        (added ? '<div class="added-models">' + added + '</div>' : '') + '</div>' +
        '<div class="field">' + renderAdder(provider.id, path ? path + '…' : 'Model ID') + '</div></div>';
    }
    // The type label above the name: how many models the provider lists, and that any other ID works.
    const count = provider.models.length;
    const label = count ? count + (count === 1 ? ' model' : ' models') + ' · any ID' : 'Any model ID';
    const toggle = '<span class="switch"><input type="checkbox" data-provider-toggle="' + listed.id + '" data-key="provider-' + listed.id + '"' +
      (on ? ' checked' : '') + ' aria-label="' + esc(listed.title) + '"><span></span></span>';
    // Off, the provider is a card in the grid, and a click anywhere on it turns it on. On, it takes
    // the whole row for its fields and models, and its head turns it off.
    if (!on) return '<label class="card provider">' + cardHead('provider', label, listed.title, toggle) + cardText(listed.help) + '</label>';
    return '<div class="card card--wide card--open provider">' + cardHead('provider', label, listed.title, toggle, 'label') + body + '</div>';
  }

  function renderModels() {
    if (!result.components.running.has('model-provider')) {
      return '<div class="alert alert--secondary models-off">Models connect to Core through Model Provider. ' +
        '<button type="button" class="button button--secondary button--outline button--sm" data-enable="model-provider" data-key="enable-model-provider">Add Model Provider</button></div>';
    }
    // Providers that are on come first, each across the whole row; the others follow as a grid.
    const enabled = W.PROVIDERS.filter((provider) => state.providers[provider.id].enabled);
    const others = W.PROVIDERS.filter((provider) => !state.providers[provider.id].enabled);
    return renderOllama() +
      '<p class="alert alert--secondary models-note">Every chat model also serves the Anthropic Messages API, so Claude Code can use any of them. The README of your setup shows how.</p>' +
      '<section class="group"><div class="group-head"><h3>Providers</h3><p>Their keys never go into this page: you add them to the setup after the download.</p></div>' +
      renderKeysNotice('alert alert--warning keys-notice') +
      (enabled.length ? '<div class="provider-list">' + enabled.map(renderProvider).join('') + '</div>' : '') +
      (others.length ? '<div class="card-grid">' + others.map(renderProvider).join('') + '</div>' : '') +
      '</section>' +
      '<div id="defaults">' + renderDefaults() + '</div>';
  }

  // What to add after the download, before the first start (W.keysToAdd): a yellow notice, above
  // the providers and in the summary. Nothing when no key is needed.
  function renderKeysNotice(classes) {
    if (!result.keys.length) return '';
    const items = result.keys.map((item) => '<li>' + (item.env
      ? '<code>' + esc(item.env) + '</code> in <code>.env</code>: your ' + esc(item.label)
      : 'Your ' + esc(item.label) + ', saved as <code>' + esc(item.file) + '</code>') + '</li>').join('');
    return '<div class="' + classes + '"><strong>Add after the download.</strong> This page never asks for keys. Before the first start, add:' +
      '<ul>' + items + '</ul>' + (result.keys.some((item) => item.env) ? 'While a key is empty, <code>docker compose up</code> stops and names it.' : '') + '</div>';
  }

  function modelSelect(role, label, models, help) {
    const current = result.defaults[role];
    const options = models.map((model) =>
      '<option value="' + esc(model.id) + '"' + (model.id === current ? ' selected' : '') + '>' + esc(model.id) + ' (' + esc(model.providerTitle) + ')</option>').join('');
    return '<label class="field">' + esc(label) + '<select data-default="' + role + '" data-key="default-' + role + '">' + options + '</select>' +
      (help ? '<span class="field-help">' + esc(help) + '</span>' : '') + '</label>';
  }

  function renderDefaults() {
    const chat = result.models.filter((model) => model.type === 'chat');
    const embedding = result.models.filter((model) => model.type === 'embedding');
    if (!chat.length && !embedding.length) return '';
    const has = (id) => result.components.running.has(id);
    const selects = [];
    if (chat.length) {
      // The default can be a model of any provider, Ollama's or another. These run on it.
      const users = W.defaultModelUsers(result.components);
      let help = users.length ? 'Used by ' + list(users) + '. In the setup, it is DEFAULT_DEPLOYMENT in .env.' : 'Used in the examples of the setup\'s README.';
      const agent = result.defaults.agent;
      if (has('agent-sample') && agent && agent !== result.defaults.chat) help += ' It cannot call tools, so the AI Agent Sample uses ' + agent + '.';
      selects.push(modelSelect('chat', 'Default model', chat, help));
    }
    if (has('evaluation') && chat.length) selects.push(modelSelect('judge', 'Evaluation judge', chat));
    if (has('evaluation') && embedding.length) selects.push(modelSelect('embedding', 'Evaluation embeddings', embedding));
    const vision = chat.filter((model) => model.vision);
    if (has('agent-sample') && vision.length) selects.push(modelSelect('vision', 'Picture model for the AI Agent Sample', vision));
    return selects.length ? '<section class="group"><div class="group-head"><h3>Default models</h3></div><div class="defaults">' + selects.join('') + '</div></section>' : '';
  }

  function renderAdvanced() {
    const running = result.components.running;
    const ports = W.PORTS.filter((port) => [].concat(port.component).some((id) => running.has(id))).map((port) =>
      '<label class="field">' + esc(port.label) +
      '<input type="number" min="1" max="65535" value="' + esc(state.ports[port.key] || port.port) + '" data-port="' + port.key + '" data-key="port-' + port.key + '"></label>'
    ).join('');
    return renderUsers() +
      '<section class="group"><div class="group-head"><h3>Ports on localhost</h3></div><div class="fields">' + ports + '</div></section>';
  }

  // The "can" texts are written for the setup's README: `code` becomes <code>.
  const markdown = (text) => esc(text).replace(/`([^`]+)`/g, '<code>$1</code>');
  const roleInfo = (id) => (W.USER_ROLES.find((role) => role.id === id) || { description: '' }).description;
  const roleBadges = (roles) => roles.map((role) => '<span class="badge badge--secondary" title="' + esc(roleInfo(role)) + '">' + esc(role) + '</span>').join('');

  // Keycloak's users: the default ones, which every setup with Keycloak has, as Core is in every
  // setup, and the ones added here, each with a name, a password and roles.
  function renderUsers() {
    const running = result.components.running;
    const head = '<div class="group-head"><h3>Users</h3><p>Who signs in to the web interfaces.</p></div>';
    if (!running.has('keycloak')) {
      return '<section class="group">' + head + '<div class="alert alert--secondary models-off">Users sign in through Keycloak. Without it, DIAL takes API keys only. ' +
        '<button type="button" class="button button--secondary button--outline button--sm" data-enable="keycloak" data-key="enable-keycloak">Add Keycloak</button></div></section>';
    }
    const password = state.password || 'dial';
    const defaults = W.defaultUsers().filter((user) => !user.component || running.has(user.component)).map((user) =>
      '<div class="user-row"><code>' + esc(user.name) + '</code><code data-default-password>' + esc(password) + '</code>' +
      '<span class="user-roles">' + roleBadges(user.roles) + '</span><span class="muted">' + markdown(user.can) + '</span></div>').join('');
    const added = state.users.map((user, index) => {
      const key = 'user-' + index;
      const roles = W.USER_ROLES.map((role) =>
        '<label class="role-option" title="' + esc(role.description) + '"><input type="checkbox" data-user-role="' + role.id + '" data-user="' + index + '" data-key="' + key + '-role-' + role.id + '"' +
        (user.roles.includes(role.id) ? ' checked' : '') + '>' + esc(role.id) + '</label>').join('');
      return '<div class="user-row">' +
        '<input type="text" value="' + esc(user.name) + '" placeholder="User name" aria-label="User name" data-user-field="name" data-user="' + index + '" data-key="' + key + '-name" spellcheck="false" autocomplete="off">' +
        '<input type="text" value="' + esc(user.password) + '" placeholder="Password" aria-label="Password" data-user-field="password" data-user="' + index + '" data-key="' + key + '-password" spellcheck="false" autocomplete="off">' +
        '<span class="user-roles" role="group" aria-label="Roles">' + roles + '</span>' +
        '<button type="button" class="icon-button" data-user-remove="' + index + '" data-key="' + key + '-remove" aria-label="Remove this user" title="Remove this user">&times;</button>' +
        '</div>';
    }).join('');
    const legend = 'A user has each role in every interface that defines it. ' +
      W.USER_ROLES.map((role) => '<code>' + esc(role.id) + '</code>: ' + esc(role.description.charAt(0).toLowerCase() + role.description.slice(1)) + '.').join(' ');
    return '<section class="group">' + head +
      '<div class="user-blocks">' +
      '<div class="card card--wide"><div class="user-block-head"><span class="card-title">Default users</span>' + badge('secondary', 'Always included') + '</div>' +
      '<div class="user-table"><div class="user-row user-row--head" aria-hidden="true"><span>User</span><span>Password</span><span>Roles</span><span>Can</span></div>' + defaults + '</div>' +
      '<div class="fields"><label class="field">Password of the default users<input type="text" value="' + esc(state.password) + '" data-setting="password" data-key="setting-password" spellcheck="false" autocomplete="off">' +
      '<span class="field-help">Keycloak reads it on its first start.</span></label></div></div>' +
      '<div class="card card--wide"><div class="user-block-head"><span class="card-title">Added users</span></div>' +
      (added ? '<div class="user-table user-table--added"><div class="user-row user-row--head" aria-hidden="true"><span>User</span><span>Password</span><span>Roles</span><span></span></div>' + added + '</div>' : '') +
      '<div><button type="button" class="link-button" data-action="add-user" data-key="add-user">+ Add a user</button></div>' +
      '<p class="help">' + legend + '</p></div>' +
      '</div></section>';
  }

  function renderActions() {
    const blocked = result.problems.some((problem) => problem.level === 'error');
    return '<button type="button" class="button button--secondary button--outline" data-action="explore">Explore</button>' +
      '<button type="button" class="button button--primary" data-action="download"' + (blocked ? ' disabled title="Fix the errors above first"' : '') + '>Download ZIP</button>';
  }

  function renderSummary() {
    const estimate = result.estimate;
    const services = Object.keys(result.services);
    const problems = result.problems.map((problem) => '<li class="' + PROBLEM_ALERTS[problem.level] + '">' + esc(problem.text) + '</li>').join('');
    // An address wraps before a slash, not in the middle of a host name or port.
    const urls = result.urls.map(([label, url, where]) => '<li><span>' + esc(label) + '</span>' + (url
      ? '<a href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(url.replace(/^https?:\/\//, '')).replace(/\//g, '<wbr>/') + '</a>'
      : '<small>' + esc(where) + '</small>') + '</li>').join('');
    // The default model, from any provider, and a link to where it is chosen.
    const chosen = result.models.find((model) => model.id === result.defaults.chat);
    const defaultModel = chosen
      ? '<div class="summary-section"><h3>Default model</h3><ul class="summary-list"><li><span>' + esc(chosen.providerTitle) + '</span>' +
        '<a href="#defaults" data-key="summary-default" title="Choose another default model">' + esc(chosen.id) + '</a></li></ul></div>'
      : '';
    return '<div class="summary-card">' +
      '<h2>Your setup</h2>' +
      '<div class="stats">' +
      '<div class="stat"><b>' + services.length + '</b><span>services</span></div>' +
      '<div class="stat" title="About ' + estimate.memoryGb.toFixed(1) + ' GB in use, and room for peaks"><b>' + estimate.dockerMemoryGb + ' GB</b><span>memory for Docker</span></div>' +
      '</div>' +
      (problems ? '<ul class="problems">' + problems + '</ul>' : '') +
      renderKeysNotice('alert alert--warning keys-notice keys-notice--summary') +
      '<div class="actions">' + renderActions() + '</div>' +
      '<div class="summary-section"><h3>Then, in the unzipped folder, ' + (result.keys.length ? 'add the keys, and ' : '') + 'run in ' + ({ mac: 'Terminal', windows: 'PowerShell', linux: 'a terminal' })[state.os] + '</h3>' +
      // Each word stays whole when the command wraps: no break inside --remove-orphans.
      '<div class="command">' + RUN_COMMAND.split(' ').map((word) => '<span>' + esc(word) + '</span>').join(' ') + '</div></div>' +
      defaultModel +
      '<div class="summary-section"><h3>Opens at</h3><ul class="summary-list">' + urls + '</ul></div>' +
      '<p class="privacy">Everything happens in this page: nothing is uploaded, and it never asks for keys. Your choices are kept in this browser.</p>' +
      '</div>';
  }

  // --------------------------------------------------------------------------------------------
  // Files: explore and download
  // --------------------------------------------------------------------------------------------

  function formatSize(bytes) {
    return bytes < 1024 ? bytes + ' B' : (bytes / 1024).toFixed(bytes < 10240 ? 1 : 0) + ' KB';
  }

  function renderExplore() {
    const encoder = new TextEncoder();
    if (!result.files.some((file) => file.path === currentFile)) currentFile = result.files[0].path;
    // A header row, as in the DIAL Chat file manager, then one row per file.
    $('file-list').innerHTML = '<div class="file-list-head" aria-hidden="true"><span>Name</span><span>Size</span></div>' + result.files.map((file) =>
      '<button type="button" data-file="' + esc(file.path) + '"' + (file.path === currentFile ? ' aria-current="true"' : '') + '>' +
      '<span>' + esc(file.path) + '</span><span>' + formatSize(encoder.encode(file.content).length) + '</span></button>').join('');
    const file = result.files.find((item) => item.path === currentFile);
    $('file-name').textContent = file.path;
    $('file-content').textContent = file.content;
  }

  function saveBlob(blob, name) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  function downloadZip() {
    if (result.problems.some((problem) => problem.level === 'error')) return;
    const folder = result.state.project;
    const bytes = W.zip.build(result.files.map((file) => ({ path: folder + '/' + file.path, content: file.content })));
    saveBlob(new Blob([bytes], { type: 'application/zip' }), folder + '.zip');
    toast('Downloaded ' + folder + '.zip. Unzip it, ' + (result.keys.length ? 'add your keys as its README says, ' : '') + 'then run ' + RUN_COMMAND + ' in the folder.');
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    document.execCommand('copy');
    area.remove();
    return Promise.resolve();
  }

  let toastTimer = null;
  function toast(text) {
    const element = $('toast');
    element.textContent = text;
    element.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => element.classList.remove('show'), 3500);
  }

  // --------------------------------------------------------------------------------------------
  // Events
  // --------------------------------------------------------------------------------------------

  // Whether a model is a chat or an embedding model is told by its ID: the user never chooses.
  const MODEL_HINT = 'Any model ID the provider serves. Chat or embeddings is detected from the ID.';
  const OLLAMA_HINT = 'Any tag from ollama.com/library. Chat or embeddings is detected from the tag.';

  function modelHint(id) {
    const trimmed = id.trim();
    if (!trimmed) return MODEL_HINT;
    return 'Detected: ' + (W.inferModelType(trimmed) === 'embedding' ? 'embedding model.' : 'chat model.');
  }

  const adderInput = (id) => page.querySelector(id === 'ollama' ? '[data-add-ollama-input]' : '[data-add-model-input="' + id + '"]');

  function focusAdder(id) {
    const input = adderInput(id);
    if (input) input.focus();
  }

  // Adds a model by ID. An ID the provider lists is checked in the list instead. The field stays
  // open for the next one.
  function addProviderModel(providerId) {
    const input = adderInput(providerId);
    const id = input.value.trim();
    if (!id) {
      input.focus();
      return;
    }
    const provider = W.withKind(W.PROVIDERS.find((item) => item.id === providerId), state.providers[providerId]);
    const listed = provider.models.find((model) => model.id === id);
    const type = listed ? listed.type : W.inferModelType(id);
    update((s) => {
      const models = s.providers[providerId].models;
      if (!models.some((model) => model.id === id)) models.push({ id: id, type: type });
    });
    toast((listed ? 'Chose ' : 'Added ') + id + ', ' + (type === 'embedding' ? 'an embedding model.' : 'a chat model.'));
    focusAdder(providerId);
  }

  function addOllamaModel() {
    const input = adderInput('ollama');
    const tag = input.value.trim();
    if (!tag) {
      input.focus();
      return;
    }
    const listed = W.OLLAMA_MODELS.some((model) => model.tag === tag);
    update((s) => {
      if (listed) {
        if (!s.ollama.models.includes(tag)) s.ollama.models.push(tag);
      } else if (!s.ollama.extra.includes(tag)) {
        s.ollama.extra.push(tag);
      }
    });
    toast((listed ? 'Chose ' : 'Added ') + tag + ', ' + (W.inferModelType(tag) === 'embedding' ? 'an embedding model.' : 'a chat model.'));
    focusAdder('ollama');
  }

  // Start over takes two clicks, not window.confirm: some browsers answer a confirm with "Cancel"
  // without showing it, such as an editor's built-in preview, or one told to stop this site's
  // dialogs, and then nothing would be cleared. The first click arms the button for a few seconds;
  // a click anywhere else disarms it.
  const RESET_LABEL = 'Start over';
  const RESET_ARMED_LABEL = 'Click again to clear all';
  let resetTimer = null;

  function resetButton() {
    return page.querySelector('[data-action="reset"]');
  }

  function disarmReset() {
    clearTimeout(resetTimer);
    const button = page && resetButton();
    if (!button || !('armed' in button.dataset)) return;
    delete button.dataset.armed;
    button.textContent = RESET_LABEL;
  }

  function armReset(button) {
    button.dataset.armed = '';
    button.textContent = RESET_ARMED_LABEL;
    toast('Click again to clear every choice, or anywhere else to keep them.');
    clearTimeout(resetTimer);
    resetTimer = setTimeout(disarmReset, 5000);
  }

  // Everything back to a first visit: the choices, their saved copy in the browser, and what the
  // page shows besides them.
  function startOver() {
    disarmReset();
    currentFile = 'docker-compose.yml';
    const details = $('advanced-details');
    if (details) details.open = false;
    update(() => {
      state = W.defaultState(DETECTED);
    });
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      // Blocked storage held nothing to clear.
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
    toast('Started over: every choice is back to its default.');
  }

  function onClick(event) {
    // A click on the backdrop closes the dialog.
    if (event.target === $('explore')) {
      $('explore').close();
      return;
    }
    const target = event.target.closest('button, [data-action]');
    if (!target || target.dataset.action !== 'reset') disarmReset();
    if (!target) return;
    const data = target.dataset;
    if (data.enable) {
      update((s) => {
        if (!s.components.includes(data.enable)) s.components.push(data.enable);
      });
    } else if (data.addModel) {
      addProviderModel(data.addModel);
    } else if ('addOllama' in data) {
      addOllamaModel();
    } else if (data.modelRemove) {
      update((s) => {
        s.providers[data.modelRemove].models = s.providers[data.modelRemove].models.filter((model) => model.id !== data.modelId);
      });
      focusAdder(data.modelRemove);
    } else if (data.file) {
      currentFile = data.file;
      renderExplore();
    } else if (data.action === 'add-user') {
      // A new user starts with the user role; the name field gets the focus.
      update((s) => {
        s.users.push({ name: '', password: '', roles: ['user'] });
      }, ['advanced', 'summary']);
      const input = page.querySelector('[data-key="user-' + (state.users.length - 1) + '-name"]');
      if (input) input.focus();
    } else if ('userRemove' in data) {
      update((s) => {
        s.users.splice(Number(data.userRemove), 1);
      }, ['advanced', 'summary']);
    } else if (data.action === 'explore') {
      renderExplore();
      $('explore').showModal();
    } else if (data.action === 'close-explore') {
      $('explore').close();
    } else if (data.action === 'download') {
      downloadZip();
    } else if (data.action === 'copy-file') {
      const file = result.files.find((item) => item.path === currentFile);
      copyText(file.content).then(() => toast('Copied ' + file.path));
    } else if (data.action === 'download-file') {
      const file = result.files.find((item) => item.path === currentFile);
      saveBlob(new Blob([file.content], { type: 'text/plain' }), file.path.split('/').pop());
    } else if (data.action === 'reset') {
      if ('armed' in data) startOver();
      else armReset(target);
    }
  }

  function onChange(event) {
    const target = event.target;
    const data = target.dataset;
    if (data.userRole) {
      // Roles stay in the catalog's order.
      update((s) => {
        const user = s.users[Number(data.user)];
        const chosen = user.roles.filter((role) => role !== data.userRole).concat(target.checked ? [data.userRole] : []);
        user.roles = W.USER_ROLES.map((role) => role.id).filter((id) => chosen.includes(id));
      }, ['advanced', 'summary']);
    } else if (data.component) {
      update((s) => {
        s.components = s.components.filter((id) => id !== data.component);
        if (target.checked) s.components.push(data.component);
      });
    } else if (data.providerToggle) {
      update((s) => {
        s.providers[data.providerToggle].enabled = target.checked;
      });
    } else if (data.providerKind) {
      // Another kind lists other models: the previous kind's go, models added by ID stay, and with
      // none left, the new kind's suggested ones are chosen.
      update((s) => {
        const settings = s.providers[data.providerKind];
        const listed = W.PROVIDERS.find((item) => item.id === data.providerKind);
        const before = W.withKind(listed, settings).models;
        settings.values.kind = target.value;
        const after = W.withKind(listed, settings).models;
        settings.models = settings.models.filter((model) => !before.some((item) => item.id === model.id));
        if (!settings.models.length) {
          settings.models = after.filter((model) => model.selected).map((model) => ({ id: model.id, type: model.type }));
        }
      });
    } else if (data.modelToggle) {
      // A listed model is chosen or not.
      update((s) => {
        const settings = s.providers[data.modelToggle];
        settings.models = settings.models.filter((model) => model.id !== data.modelId);
        if (target.checked) settings.models.push({ id: data.modelId, type: data.modelType });
      });
    } else if (data.modelAbility) {
      // What a model added by ID can do: call tools, read pictures.
      update((s) => {
        const model = s.providers[data.provider].models.find((item) => item.id === data.modelId);
        if (model) model[data.modelAbility] = target.checked;
      });
    } else if (data.ollamaRemove) {
      update((s) => {
        s.ollama.extra = s.ollama.extra.filter((tag) => tag !== data.ollamaRemove);
      });
    } else if (data.ollamaModel) {
      update((s) => {
        s.ollama.models = s.ollama.models.filter((tag) => tag !== data.ollamaModel);
        if (target.checked) s.ollama.models.push(data.ollamaModel);
      });
    } else if ('system' in data) {
      update((s) => {
        s.os = target.value;
      });
    } else if ('docker' in data) {
      update((s) => {
        s.docker = target.value;
      });
    } else if ('ollamaMode' in data) {
      update((s) => {
        s.ollama.mode = target.value;
      });
    } else if (data.default) {
      update((s) => {
        s.defaults[data.default] = target.value;
      });
    } else if (target.id === 'load-file' && target.files && target.files[0]) {
      const file = target.files[0];
      file.text().then((content) => {
        let loaded;
        try {
          loaded = W.normalizeState(JSON.parse(content));
        } catch (error) {
          toast(file.name + ' is not a setup from this wizard.');
          return;
        }
        // The computer stays this one, whichever computer the setup was made on.
        loaded.os = state.os;
        loaded.docker = state.docker;
        update(() => {
          state = loaded;
        });
        toast('Opened ' + file.name);
      });
      target.value = '';
    }
  }

  function onInput(event) {
    const target = event.target;
    const data = target.dataset;
    if (data.addModelInput || 'addOllamaInput' in data) {
      const id = data.addModelInput || 'ollama';
      const hint = page.querySelector('[data-model-hint="' + id + '"]');
      if (hint) hint.textContent = target.value.trim() ? modelHint(target.value) : id === 'ollama' ? OLLAMA_HINT : MODEL_HINT;
    } else if (data.providerField) {
      // The OpenAI-compatible server's URL decides whether its models exist: redraw the
      // default-model choices too, but not the field being typed in.
      update((s) => {
        s.providers[data.providerField].values[data.field] = target.value;
      }, ['defaults', 'summary']);
    } else if (data.userField) {
      // Not the field being typed in: the summary shows what is missing.
      update((s) => {
        s.users[Number(data.user)][data.userField] = target.value;
      }, ['summary']);
    } else if (data.setting) {
      update((s) => {
        s[data.setting] = target.value.trim();
      }, ['summary']);
      // The default users' table shows their password as it is typed.
      if (data.setting === 'password') {
        page.querySelectorAll('[data-default-password]').forEach((cell) => {
          cell.textContent = state.password || 'dial';
        });
      }
    } else if (data.port) {
      const value = Number(target.value);
      update((s) => {
        const port = W.PORTS.find((item) => item.key === data.port);
        if (Number.isInteger(value) && value > 0 && value < 65536 && value !== port.port) s.ports[data.port] = value;
        else delete s.ports[data.port];
      }, ['summary']);
    }
  }

  function onKeydown(event) {
    const data = event.target.dataset || {};
    if (event.key === 'Escape') disarmReset();
    if (event.key !== 'Enter') return;
    if (data.addModelInput) {
      event.preventDefault();
      addProviderModel(data.addModelInput);
    } else if ('addOllamaInput' in data) {
      event.preventDefault();
      addOllamaModel();
    }
  }

  // --------------------------------------------------------------------------------------------
  // Mounting
  // --------------------------------------------------------------------------------------------

  // Shows the wizard in `element`, which holds the page's markup: the panels, the summary, the
  // Explore dialog and the toast. The events are listened to on `element`, so nothing is left
  // behind on the document. Returns the function that takes the wizard down.
  W.mountUI = function mountUI(element) {
    page = element;
    DETECTED = W.detectSystem((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform, navigator.userAgent);
    state = loadState();
    result = W.generate(state);
    currentFile = 'docker-compose.yml';
    element.addEventListener('click', onClick);
    element.addEventListener('change', onChange);
    element.addEventListener('input', onInput);
    element.addEventListener('keydown', onKeydown);
    window.addEventListener('resize', onResize);
    render(['system', 'components', 'models', 'advanced', 'summary']);

    return function unmountUI() {
      element.removeEventListener('click', onClick);
      element.removeEventListener('change', onChange);
      element.removeEventListener('input', onInput);
      element.removeEventListener('keydown', onKeydown);
      window.removeEventListener('resize', onResize);
      cancelAnimationFrame(fitFrame);
      clearTimeout(toastTimer);
      disarmReset();
      const dialog = element.querySelector('#explore');
      if (dialog && dialog.open) dialog.close();
      if (page === element) page = null;
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
