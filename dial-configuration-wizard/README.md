# DIAL configuration wizard

Choose the DIAL components and models you want, and download a setup that runs with one
command. It works like [start.spring.io](https://start.spring.io): you pick, it puts together a
folder with a `docker-compose.yml` whose services are already connected to each other.

The wizard is a page of the DIAL docs site, at
[docs.dialx.ai/configuration-wizard](https://docs.dialx.ai/configuration-wizard). It runs in your
browser, installs nothing, and sends nothing anywhere: the setup is built in the page.

[OVERVIEW.md](OVERVIEW.md) describes what the wizard is for and everything it does. This README
says how to use it, test it and change it.

## Use it

1. Open [docs.dialx.ai/configuration-wizard](https://docs.dialx.ai/configuration-wizard), or the
   wand icon in the docs navbar. To run it from this repository, run
   `npm run start` at the repository root and open `http://localhost:3000/configuration-wizard`.
2. Under **Your computer**, check the system: the page detects macOS, Windows or Linux. On
   Linux, also choose Docker Engine or Docker Desktop.
3. Under **Components**, turn components on or off. Anything a component needs is added for
   you, and marked **Added for …**.
4. Under **Models**, choose local Ollama models, and turn on the providers you want. The page
   never asks for their keys: a yellow notice lists the `.env` lines to fill after the download.
5. Under **Users and ports**, if you need to, change the default users' password, add users
   with roles, or change ports.
6. Click **Download ZIP**, and unzip it. Add the keys the page listed to `.env` in the unzipped
   folder, at its top, then run:

   ```sh
   docker compose up --wait --remove-orphans
   ```

The folder has its own `README.md` with the addresses, users and commands for that setup, for
the chosen system: PowerShell on Windows, a shell on macOS and Linux. The page shows how much
memory to give Docker, and the README says how to on that system. **Explore** shows every file
before you download it.

## Components

| Component | Services | Adds |
| --- | --- | --- |
| Core (always) | `core`, `valkey`, `core-config-apply` | |
| Model Provider | `model-provider` | Core |
| Local models (Ollama) | `ollama`, `ollama-init` | Model Provider |
| Keycloak | `keycloak` | Core |
| Chat | `chat`, `themes` | Keycloak |
| Admin | `admin-frontend`, `themes` | Keycloak |
| Quick Apps | `quickapps-backend`, `quickapps-frontend` | Chat, Model Provider |
| Scheduler | `scheduler`, `scheduler-worker`, `scheduler-postgres` | Chat |
| MCP Gateway | `mcp-gateway-init`, `mcp-signin-gateway`, `mcp-signin-router` | Keycloak |
| Analytics | `logger`, `analytics`, `analytics-enrichment-runner`, `analytics-init`, `analytics-clickhouse`, `analytics-postgres`, `analytics-blob` | Admin |
| Evaluation | `evaluation-backend`, `evaluation-metrics`, `evaluation-postgres` | Admin, Model Provider |
| Essay Assistant, AI Agent Sample, Pre/post interceptor | built from `samples/` | Model Provider |

```mermaid
flowchart RL
    mp[Model Provider] --> core[Core]
    ollama[Ollama] --> mp
    kc[Keycloak] --> core
    chat[Chat] --> kc
    admin[Admin] --> kc
    qa[Quick Apps] --> chat & mp
    sched[Scheduler] --> chat
    mcp[MCP Gateway] --> kc
    an[Analytics] --> admin
    ev[Evaluation] --> admin & mp
    samples[Samples] --> mp
```

Every setting that connects two components is added only when both run. For example, Chat gets
the Scheduler settings only with Scheduler, and Admin shows Analytics only with Analytics.

### Models

- **Ollama** runs in Docker, or uses **Ollama installed on this computer**. On a Mac, choose
  the second: Ollama on the Mac uses the GPU, while Ollama in Docker has only the CPU.
- **OpenAI, Anthropic, Google Gemini API, Fireworks AI**: an API key, in `.env`.
- **AWS Bedrock**: an access key, in `.env`, and a region. **Google Vertex AI**: a project and a
  region, and a service account key file saved as `credentials/google.json`. Model Provider
  reads them.
- **OpenAI-compatible server**: LM Studio, vLLM, OpenRouter, or any server with the OpenAI API.
  Its **Azure AI Foundry** kind takes the resource's `/openai/v1` URL and key, and suggests
  deployments.

Each provider lists its current models: the model ID and whether it is a chat or an embedding
model, with what it can do (tools, pictures).

| Provider | Models |
| --- | --- |
| OpenAI | `gpt-6-luna`, `gpt-6.1-terra`, `gpt-6.1-sol`, `text-embedding-3-small` |
| Anthropic | `claude-sonnet-5-5`, `claude-haiku-5-5`, `claude-opus-5-5` |
| Google Gemini API | `gemini-4-hydrogen`, `gemini-4-neon`, `gemini-4-carbon`, `gemini-embedding-2` |
| Fireworks AI | `glm-5p3`, `glm-5p3-flash`, `deepseek-v4p1-flash-1017` (under `accounts/fireworks/models/`) |
| AWS Bedrock | Claude Sonnet and Haiku 5.5, `amazon.nova-pro-v1:0`, `amazon.titan-embed-text-v2:0` |
| Google Vertex AI | The three Gemini 4 models, `claude-sonnet-5-5@default`, `gemini-embedding-2` |
| Azure AI Foundry | The three GPT-6 models, `DeepSeek-V4-Pro`, `text-embedding-3-small` |

You only check the ones you want. Under them, **Other model ID** is always open, for any ID the
provider serves; the card links to the provider's own list of models (`modelsUrl` in
`app/catalog.js`). A model added by ID gets a row with **Calls tools** and **Reads pictures**
switches. They start from what the provider's models can do (an OpenAI-compatible server's:
neither), and set the model's tools and pictures features (`W.modelAbilities` in
`app/models.js`). You never choose the type: for an ID you type, the name tells (`embed`,
`minilm`, `bge`, `e5`, `gte`, ...), so `text-embedding-3-large` or `bge-m3` are embedding models,
and the rest chat models (`W.inferModelType` in `app/models.js`). The same goes for Ollama tags
under **Other Ollama model**.

**The default model** is a model of any provider, Ollama's or another: it is what Chat selects,
and what Quick Apps, the Essay Assistant and the AI Agent Sample use. In the setup it is
`DEFAULT_DEPLOYMENT` in `.env`; change it there, then run `docker compose up --wait`. Chat 1.3.6
opens a new chat with it only when it is pinned, so Chat also gets `DEFAULT_DEPLOYMENT_PINNED=true`.
The page shows it in the sidebar too.
Until you choose one, it is Ollama's first model that can call tools, or the first one of the
provider you turned on when there is no Ollama. The AI Agent Sample follows it when it can call
tools, and reads pictures with it when it can; otherwise `AGENT_MODEL` and `VISION_MODEL` in
`.env` name other models (`W.pickDefaults` in `app/generator.js`).

Every model goes through DIAL Model Provider, configured the way Core's `interfaces` routing
expects (`app/models.js`):

| Provider | Adapter | Upstream |
| --- | --- | --- |
| Ollama, OpenAI-compatible | `/compat/openai` | The provider's root URL as `baseUrl`; Core appends `/v1/chat/completions`, `/v1/responses` or `/v1/embeddings` |
| OpenAI, Azure AI Foundry | `/compat/openai` | The root URL, and Chat Completions sent to `<root>/v1/responses` for GPT models |
| Fireworks AI | `/compat/openai` | `https://api.fireworks.ai/inference` for Chat Completions, the Responses API and the Anthropic Messages API |
| Anthropic | `/compat/openai` | `https://api.anthropic.com/v1/messages` with the key |
| Google Gemini API | `/compat/vertexai` | The key only: the adapter calls the Gemini API itself. Embeddings use Gemini's OpenAI-compatible endpoint |
| AWS Bedrock, Google Vertex AI | `/compat/bedrock`, `/compat/vertexai` | None: credentials come from Model Provider's environment |

- **Every chat model serves the Anthropic Messages API**, so Claude Code can use any of them.
  Claude and Fireworks AI serve it natively. The other models get it through the
  `anthropicMessagesToOpenaiChatCompletions` translator in Model Provider, which turns a
  Messages request into Chat Completions and calls Core back. The setup's README shows the
  Claude Code settings.
- **GPT models answer Chat Completions through the Responses API.** GPT-6 calls tools only
  there, so Core sends their Chat Completions to `/v1/responses`, and Model Provider converts
  both ways. That route takes no `seed`, `stop`, `logprobs` or `presence_penalty`.
- **OpenAI, Azure AI Foundry GPT, Fireworks AI and Ollama** models also serve the OpenAI
  Responses API.
- **Gemini 4** is newer than Model Provider `0.1.0-rc.0`, which knows Gemini up to 3.8. Its
  upstream names `gemini-3.8-flash` in `extraData.compatible_model_id`: the adapter sends the
  Gemini 4 ID to Google, and treats it as Gemini 3.8 Flash (`W.geminiReference`).
- **Features**: each model lists the Core `features` that are true for it, in camel case, from
  what its route takes (`ROUTE_FEATURES` in `app/models.js`) and what the model can do:
  tools, pictures (`urlAttachmentsSupported`), `seed`, `max_completion_tokens`, custom
  temperature, prompt caching, and the `reasoningEfforts` its provider documents. A feature that
  is false is left out, so Core reads its default. Core's default is `true` for
  `customTemperatureSupported` and `parallelToolCallsSupported`, so leaving them out does not
  turn them off.
- **Fireworks AI** IDs lose `accounts/fireworks/models/` in the deployment ID, and a
  version's `p` becomes a dot: `accounts/fireworks/models/glm-5p3` is `glm-5.3`.
- **Bedrock** Claude IDs carry a cross-region prefix (`us.`, `eu.`, `apac.`). The deployment
  ID drops it, as does Vertex AI's `@default`.
- **Claude** gets a default `max_tokens` of 4096, which Claude requires and Chat Completions
  clients often leave out.
- **Icons**: when Themes runs, models get an `iconUrl` from it, such as `anthropic.svg`.

## How the setup works

- **The page never asks for a key.** A provider's secret field is a read-only slot that names
  its `.env` variable, and `W.keysToAdd` (`app/generator.js`) lists what to add: the page shows
  it in a yellow notice, and the setup's README as its first steps. No generated file, saved
  state or `dial-wizard.json` ever holds a key: `W.normalizeState` drops any.
- **Keys live in `.env`, under the setup's own names**, such as `ANTHROPIC_UPSTREAM_KEY` and
  `BEDROCK_ACCESS_KEY_ID`, never `ANTHROPIC_API_KEY` or `AWS_ACCESS_KEY_ID`. Docker Compose
  prefers the shell's variables over `.env`, and tools such as Claude Code read those names: the
  setup's own README exports `ANTHROPIC_API_KEY` with DIAL's key.
- **Compose requires each key.** A required key reads `${NAME:?add your … to .env}`
  (`Context.required` in `app/services.js`): while it is empty, every `docker compose` command
  stops and names it.
- **The importer fills and updates keys.** `core/config.json` names them as
  `${OPENAI_UPSTREAM_KEY}`, and `core-config-apply` fills them when it registers the models in
  Core. It logs each key masked, stops when one is empty, and keeps a SHA-256 fingerprint of each
  in `core-data/core-config-apply.json`. When a key changes in `.env`, `docker compose up --wait`
  applies again the entities that use it, and only those.
- **Without Keycloak**, DIAL takes API keys only. Core needs at least one identity provider,
  so the setup gives it one that matches no token.
- **Users**: Keycloak creates them from `keycloak/realm-config.json`, on its first start only.
  The default `dial`, `user` and `dial-admin` share `DIAL_USER_PASSWORD`. A user added under
  **Users and ports** gets `DIAL_USER_<NAME>_PASSWORD` in `.env`, and each of its roles in every
  Keycloak client that defines that role. Unlike keys, the users' passwords are kept in the
  browser and in `dial-wizard.json`.
- **Without Model Provider and Scheduler**, there is nothing to register, so Core reads
  `core/config.json` (API keys and roles) itself and the importer is left out.
- **Apple Silicon**: images without an ARM build (Chat, Admin, Quick Apps, Scheduler, MCP
  Gateway, Evaluation) get `platform: linux/amd64`, and run through emulation. The other images
  run natively. The same setup works on Windows, Linux and Intel Macs.
- **Every one-shot service has a service that waits for it**, because
  `docker compose up --wait` fails when a one-shot service exits that nothing waits for.
- **`host.docker.internal`**: Docker Desktop, Rancher Desktop and OrbStack resolve it to your
  computer themselves. For **Docker Engine on Linux** (under **Your computer**), the setup maps
  it with `host-gateway`. Mapping it on the desktop apps would break it.
- **Changes in `.env` need no Core restart.** `docker compose up --wait` recreates the services
  whose settings changed, and Docker can give them other addresses, even each other's. Core
  caches an address for the TTL of Docker's DNS, 600 seconds, and answered `502` for an
  application meanwhile. So Core looks names up again after 5 seconds
  (`aidial.vertx.addressResolverOptions.cacheMaxTimeToLive`).
- **Memory**: each service's memory in use, measured on Docker, plus the largest Ollama model
  when Ollama runs in Docker, plus a quarter for peaks. Core and Model Provider count about
  1 GB each, their use under load (`W.MEMORY_MB` in `app/catalog.js`).
- **`dial-wizard.json`** in the download holds your choices without keys. **Open a setup**
  loads it back into the wizard, so you can change the setup later.

## Files

```text
dial-configuration-wizard/
├── OVERVIEW.md              What the wizard is for and what it does
├── app/
│   ├── catalog.js           Systems, components, providers, versions, ports, memory
│   ├── models.js            How each provider's models are registered in Core
│   ├── services.js          The Docker Compose service of each component
│   ├── generator.js         State, models, validation, and the files of a setup
│   ├── ui.js                The page's behavior: DialWizard.mountUI(element)
│   ├── yaml.js, zip.js      YAML and ZIP writers, so the page needs no libraries
│   ├── styles.css           The page's styles, on the docs site's Infima classes and variables
│   └── templates.js         templates/, packed into a script (generated)
├── templates/               Files copied into setups: Core, Keycloak, Analytics, samples, ...
├── tools/
│   ├── bundle_templates.py  Packs templates/ into app/templates.js
│   └── write_setup.mjs      Writes a setup from a dial-wizard.json, without a browser;
│                            --os=mac|windows|linux picks the system
└── tests/
```

The page's markup is [`src/pages/configuration-wizard.js`](../src/pages/configuration-wizard.js)
in the docs site. It loads the scripts in `app/` in the order above, from `templates.js` to
`ui.js`, and calls `DialWizard.mountUI` with its root element. The wand icon in the navbar, which
opens the wizard, is set in `docusaurus.config.js`, and styled in `src/css/custom.css`.

### Styles

The page's blocks follow DIAL Chat, as the Chat User Guide shows it. Each section is a white
container on a tinted page, as in the file manager. Components are one list, a row each: a tile
with two letters, the title with up to three services as tags on its line (**+N** holds the
others, and the tags that do not fit), the description on one line (its tooltip has all of it),
the status, and a checkbox. A chosen row
is tinted, with a bar on its left. Providers are cards of one size, as in the catalog: a tile, a
small label, the title, and the description cut to two lines. A provider that is on spans the
whole width, with its fields. Users are two tables: the default users, and the added users with
their fields and role toggles. Choices are round tabs, and fields have a bold label over a
bordered box, as in the conversation settings.

Buttons, badges and alerts use Infima's classes: `button--primary` for **Download ZIP**,
`button--secondary button--outline` for the other buttons, `badge--success` for **Added for …**,
`alert--danger` and `alert--warning` for problems. Every other color in `app/styles.css` comes
from an Infima variable, such as `--ifm-color-primary` or `--ifm-background-surface-color`, so
dark mode follows the docs' theme toggle; only the shadows and the violet of the web interfaces
are fixed. Every rule is scoped to `.dial-wizard`, or to `.dial-wizard-page`, the page's wrapper,
so nothing reaches the docs pages.

## Change the wizard

- **Files that go into setups** live in `templates/`. After changing one, run
  `python3 tools/bundle_templates.py`. `templates/core/config-apply/apply-config.sh` also fills
  `${NAME}` placeholders from the environment.
- **Image versions** are in `W.VERSIONS` in `app/catalog.js`.
- **A provider** is an entry of `W.PROVIDERS` in `app/catalog.js`. Give each key a field with
  `secret: true`, and an `env` name of the setup's own, such as `<PROVIDER>_UPSTREAM_KEY`, never
  a name that SDKs or tools read. The page shows it as a slot, `.env` and the README ask for it,
  and Compose requires it unless it is `optional`.
- **A new component**: add it to `W.COMPONENTS` in `app/catalog.js`, with what it `requires`.
  Add its services in `app/services.js`, and any settings it adds to other services, behind
  `c.has('<id>')`. Then run the tests.

## Test

```sh
node --test 'tests/*.test.mjs'   # every combination of components; YAML read back by docker compose
node tests/integration.mjs       # starts three setups in Docker and checks them (slow)
```

The first command checks all 8,192 combinations of components. It checks that every
dependency exists, that there are no cycles, and that every one-shot service has a service
waiting for it. It also checks mounts, `.env` variables, ports, the ZIP, the system detection,
the README's commands on each system, the type detected for each model ID, and that every chat
model, from Ollama or any provider, works as the default model in every service that uses it.
It checks that no key reaches a generated file, the saved state or `dial-wizard.json`. When
Docker is available, it reads generated setups back through `docker compose config`, with the
keys a user would add to `.env`, and checks that Compose stops while a key is empty, and that a
key the shell exports for another tool, such as `ANTHROPIC_API_KEY`, never replaces it.

`tests/integration.mjs` starts setups under their own project names, on ports 10000 above the
usual ones, so a DIAL setup that is already running is not touched. It covers every component
with Ollama models, the Anthropic Messages API (native and translated), the Responses API, and
model icons. The Anthropic API is replaced by a local stand-in that answers with the key it
got: the test adds the key to `.env`, checks that it reaches the provider and that the importer
logs it masked, then changes it in `.env` and checks that `up --wait` applies again only the
model that uses it. Each scenario adds the keys it needs to `.env` (`KEYS` in the test), as a
user would. Three scenarios are not in the default run:

- `node tests/integration.mjs default-model` starts a setup without Ollama, whose OpenAI is
  `tests/mock_openai.py`: each answer names the model that gave it. It checks that Chat and every
  application run on the default model, that a model added by ID is an embedding model when its
  name says so, and that changing `DEFAULT_DEPLOYMENT` in `.env` and running `up --wait` moves
  them all, as the setup's README says. Then it makes the two applications swap addresses and
  checks that Core still reaches both, without a restart.
- `node tests/integration.mjs host-ollama` checks Ollama on this computer; it needs Ollama
  listening on port 11434.
- `node tests/integration.mjs providers` calls the Gemini API and AWS Bedrock once each with
  fake credentials, and checks that the provider itself rejects them.
