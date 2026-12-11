# DIAL configuration wizard: what it is and what it does

The DIAL configuration wizard is a web page that turns a few choices into a folder that starts a
working DIAL with one command. You choose your computer, the DIAL components and the models,
and you download a ZIP. Local models need no keys. A provider's key never goes into the page: you
add it to the setup's `.env` after the download. In the unzipped folder,
`docker compose up --wait --remove-orphans` starts DIAL with every service already connected to
the others, and the models already registered.

It works like [start.spring.io](https://start.spring.io) does for Spring Boot projects. The page
is part of the DIAL docs site, at
[docs.dialx.ai/configuration-wizard](https://docs.dialx.ai/configuration-wizard). It runs
entirely in your browser: it installs nothing and sends nothing anywhere.

This document says what the wizard is for and what it does. [README.md](README.md) says how to
use it, test it and change it.

## Why it exists

DIAL is a set of up to 31 services: Core, Model Provider, Keycloak, Chat, Admin, Analytics and
others. Putting them together by hand is where people got stuck:

- **Wiring between services.** Chat needs a Keycloak client, Themes and Core's address. Admin
  needs Analytics' and Evaluation's addresses, but only when they run. Core needs an identity
  provider even when nobody signs in. A setting missed in one service gives a setup that starts,
  then fails at sign-in or on the first request.
- **Registering models.** A model in Core is a JSON entry: the Model Provider adapter, the
  upstream with its key, the APIs it serves and its features. Each provider needs a different
  entry, and keys must not end up in files that get shared.
- **The computer.** On an Apple Silicon Mac, some DIAL images have no ARM build, and Ollama in
  Docker can use only the CPU, which makes local models unusably slow. On Linux with Docker
  Engine, containers cannot reach the computer through `host.docker.internal`. On Windows,
  PowerShell has no `export`, `rm -rf` or the usual `curl`, so copied commands fail.

The wizard knows these rules, so the user only makes choices.

## Who it is for

- Developers who want DIAL on their own computer, to try it, demo it or build applications for it.
- Teams who want a DIAL with their own provider keys: OpenAI, Anthropic, Google, AWS Bedrock or
  Vertex AI, next to local models in Ollama.
- Developers who want Claude Code, or other tools, to use models through DIAL.

The setups are for local development, not for production: see [Limits](#limits).

## How it works

```mermaid
flowchart LR
    you([You]) --> choices["Choices<br>computer, components,<br>models"]
    choices --> resolve["Add what each<br>component needs"]
    resolve --> models["Build Core's<br>model entries"]
    models --> services["Build the<br>Compose services"]
    services --> files["Write the files<br>compose, .env, README, ..."]
    files --> explore["Explore<br>each file"]
    files --> zip["Download ZIP"]
    zip --> keys["Add the providers'<br>keys to .env"]
    keys --> up["docker compose up<br>--wait --remove-orphans"]
    up --> dial([DIAL running])
```

Every change in the page builds the whole setup again, in a few milliseconds, so the summary,
the warnings and **Explore** always show exactly what the ZIP will hold. The wizard is plain
JavaScript with no libraries: it has its own YAML and ZIP writers, and carries the files it
copies into setups inside the page, so it builds a setup without asking any server.

## What you choose

### Your computer

The page detects the system the browser runs on, from `navigator.userAgentData.platform`,
`navigator.platform` and the user agent. On a phone, or when the setup will run on another
computer, you choose it. The choice changes the setup's README and, on Linux, one setting in
`docker-compose.yml`:

| Computer | Docker | Commands in the README | Memory advice | `host.docker.internal` |
| --- | --- | --- | --- | --- |
| macOS | Docker Desktop, Rancher Desktop or OrbStack | Terminal (`sh`) | Docker Desktop **Settings → Resources** | Docker resolves it |
| Windows | Docker Desktop on WSL 2 | PowerShell (`Invoke-RestMethod`, `$env:`, `Remove-Item`) | `memory=` in `%UserProfile%\.wslconfig` | Docker resolves it |
| Linux, Docker Engine | Docker Engine with the Compose plugin | `sh`, with `sudo` where containers wrote files as root | Free memory on the computer | Mapped with `host-gateway` |
| Linux, Docker Desktop | Docker Desktop | `sh` | Docker Desktop **Settings → Resources** | Docker resolves it |

The README also follows the computer for Ollama. On a Mac, it explains that Ollama installed on
the Mac uses the GPU. On Linux with Docker Engine, it explains how to make Ollama listen on
`0.0.0.0` so containers can reach it. The Apple Silicon advice, Rosetta emulation, appears only
on macOS.

### Components

Core is always included. The page starts with Core, Model Provider, Ollama and Chat. Choosing a
component adds the components it needs, marked
**Added for …**; a component that another one needs cannot be turned off until that one is.

| Component | What it does | Services | Adds |
| --- | --- | --- | --- |
| Core | The API gateway in front of every model and application | `core`, `valkey`, `core-config-apply` | |
| Model Provider | Connects Core to OpenAI, Anthropic, Google, Fireworks AI, AWS, Azure AI Foundry, Ollama and OpenAI-compatible models | `model-provider` | Core |
| Local models (Ollama) | Open-source models, in Docker or installed on the computer | `ollama`, `ollama-init` | Model Provider |
| Keycloak | Sign-in, with three ready users | `keycloak` | Core |
| Chat | The chat web interface, with Themes for colors, logos and model icons | `chat`, `themes` | Keycloak |
| Admin | Manage models, applications, keys and roles | `admin-frontend`, `themes` | Keycloak |
| Quick Apps | Build agents without code | `quickapps-backend`, `quickapps-frontend` | Chat, Model Provider |
| Scheduler | Scheduled tasks in Chat, with a REST and MCP API | `scheduler`, `scheduler-worker`, `scheduler-postgres` | Chat |
| MCP Gateway | Lets MCP clients, such as Claude Code or Cursor, sign in and use DIAL | `mcp-gateway-init`, `mcp-signin-gateway`, `mcp-signin-router` | Keycloak |
| Analytics | Usage dashboards in Admin, from Core's request logs | `logger`, `analytics`, `analytics-enrichment-runner`, `analytics-init`, `analytics-clickhouse`, `analytics-postgres`, `analytics-blob` | Admin |
| Evaluation | Test suites and quality metrics for models and applications | `evaluation-backend`, `evaluation-metrics`, `evaluation-postgres` | Admin, Model Provider |
| Essay Assistant, AI Agent Sample, Pre/post interceptor | Sample applications, built from Python source in the setup | one service each | Model Provider |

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

### Models

- **Ollama**: four listed models (`qwen2.5:0.5b`, `llama3.2:1b`, `all-minilm` for embeddings
  and `llava` for pictures), and any other tag under **Other Ollama model**. Ollama runs in Docker, or is the one installed on
  the computer.
- **Providers**: OpenAI, Anthropic, the Google Gemini API and Fireworks AI take an API key. AWS
  Bedrock takes an access key and a region. Google Vertex AI takes a project, a region and a
  service account key file. An OpenAI-compatible server, such as LM Studio, vLLM or OpenRouter,
  takes a URL and an optional key; its **Azure AI Foundry** kind takes the resource's
  `/openai/v1` URL and its key. The page asks only for what is not secret, such as a region or a
  URL: in place of a key or a key file, it names the `.env` line or the file where it goes, and
  lists them in a yellow notice, above the providers and in the summary.
- **Models of a provider**: each provider lists its current models to check: GPT-6 Luna,
  GPT-6.1 Terra and Sol; Claude 5.5; Gemini 4 Hydrogen, Neon and Carbon; GLM-5.3, GLM-5.3 Flash
  and DeepSeek V4.1 Flash on Fireworks; and an embedding model each. Under them, **Other model ID**
  is always open for any other ID the provider serves, and the card links to the provider's own
  list of models. A model added by ID gets a row, with **Calls tools** and **Reads pictures**
  switches: they start from what the provider's models can do (an OpenAI-compatible server's:
  neither), and decide the model's Core features.
- **Model types are never chosen.** Each listed model shows whether it is a chat or an embedding
  model, and what it can do. For an ID you type, the name tells (`embed`, `minilm`, `bge`, `e5`,
  `gte`, ...): everything else is a chat model. The page shows what it detected as you type.
- **The default model**: the chat model that Chat selects, and that Quick Apps, the Essay
  Assistant and the AI Agent Sample use. It can come from Ollama or from any provider; without
  Ollama, it is the first provider's first model that can call tools, until you choose another. It
  is `DEFAULT_DEPLOYMENT` in `.env`, so changing it later takes one line and
  `docker compose up --wait`. Chat gets it pinned (`DEFAULT_DEPLOYMENT_PINNED`): without that,
  Chat 1.3.6 opens a new chat with another entry, such as an application. The AI Agent Sample
  follows it when it can call tools, and uses it as its picture model when it reads pictures;
  otherwise it runs on another model. The page's sidebar shows which model it is.
- **Other default models**, when the components need them: the Evaluation judge and embedding
  models and the AI Agent Sample's picture model.

The page warns about anything that would fail or lose a feature: Evaluation without an
embedding model, the AI Agent Sample without a model that calls tools, two ports that clash. An
error blocks the download until it is fixed. Keys are not problems: they are what the user adds
after the download.

### Users and ports

- **Default users.** Keycloak always creates `dial`, `user` and `dial-admin`, with one password,
  `dial` unless you change it. The page lists each user with its roles, read from
  `keycloak/realm-config.json`, and what it can do. It lists `dial-admin` when Admin runs.
- **Added users.** Add users with a name, a password, and one or more of the roles the realm
  already has: `user`, `admin` and `ConfigAdmin`. A role applies in every interface (Keycloak
  client) that defines it. Each password goes into `.env` as `DIAL_USER_<NAME>_PASSWORD`.
- **Ports.** The port of each web interface and API on `localhost`.

Keycloak creates users only on its first start. To add a user after that, use the Keycloak
admin console.

## What you get

| File | What it is |
| --- | --- |
| `docker-compose.yml` | The services, with a comment on each, and how they connect |
| `.env` | The provider keys, at the top, empty until you add them; ports, passwords, model choices and image versions |
| `README.md` | Addresses, users, API and Claude Code examples, troubleshooting, all for the chosen computer |
| `core/config.json` | Models, applications, API keys and roles to register in Core |
| `core/settings.json`, `core/gflog.xml`, `core/admin-key.json` | Core's server settings, logging, and Admin's key |
| `core/config-apply/` | The importer that registers `config.json` in Core: a shell script and its Dockerfile |
| `keycloak/`, `analytics/`, `evaluation/`, `mcp-gateway/` | Each component's own files, when it runs |
| `samples/` | Source of the chosen sample applications |
| `credentials/google.json` | The Vertex AI key file, which you save there after the download |
| `dial-wizard.json` | The choices, without keys. **Open a setup** loads it back into the wizard |
| `.gitignore` | Keeps `.env`, credentials and Core's data out of Git |

## How a setup runs

### The first start

```mermaid
flowchart LR
    valkey[valkey] --> core[core]
    core --> apply["core-config-apply<br>registers the models,<br>then exits"]
    ollama[ollama] --> init["ollama-init<br>downloads the models,<br>then exits"]
    apply --> mp[model-provider]
    init --> mp
    keycloak[keycloak] --> core
    core --> uis["chat, admin,<br>other services"]
    mp --> uis
```

1. Valkey and Keycloak start; Keycloak creates the DIAL realm and its users.
2. Core starts, and `core-config-apply` registers every model, application, key and role from
   `core/config.json` in Core's storage. It fills each `${NAME}`, such as
   `${OPENAI_UPSTREAM_KEY}`, from `.env`, so keys never sit in `config.json`. It logs each key
   masked (its first 4 characters and its length), and stops when one is empty.
3. `ollama-init` downloads the Ollama models, into Ollama in Docker or the one on the computer.
4. Model Provider starts once the models exist, so the first request to them works.
5. The web interfaces and the other services start as the services they need become healthy.
6. `docker compose up --wait` returns when every service is healthy, or reports the one that is
   not.

Later starts skip step 2 for files already applied, so changes made in Admin are kept, with one
exception: the importer keeps a SHA-256 fingerprint of each key, never the key, and when a key
changes in `.env`, it applies again the entities that use it, and only those. So fixing a wrong
key takes one line in `.env` and `docker compose up --wait`. The README says how to apply
`config.json` again.

The importer is a shell script, `core/config-apply/apply-config.sh`, in an Alpine image with
`curl` and `jq`. It ships in the ZIP, and the setup's README says what it does, step by step.

### How models reach their providers

Every model goes through Model Provider, which has one adapter per family of APIs:

| Provider | Model Provider adapter | Where the key lives |
| --- | --- | --- |
| Ollama, OpenAI, Azure AI Foundry, OpenAI-compatible servers | `/compat/openai` | Core's upstream, filled from `.env` |
| Fireworks AI | `/compat/openai`, passing every API on | Core's upstream, filled from `.env` |
| Anthropic | `/compat/openai`, calling the Anthropic Messages API | Core's upstream, filled from `.env` |
| Google Gemini API | `/compat/vertexai` (embeddings: `/compat/openai`) | Core's upstream, filled from `.env` |
| AWS Bedrock, Google Vertex AI | `/compat/bedrock`, `/compat/vertexai` | Model Provider's environment, from `.env` |

Each model also lists the Core features that are true for it: tools, pictures, `seed`,
`max_completion_tokens`, custom temperature, prompt caching, and the reasoning efforts its
provider documents. A feature that is false is left out. When Themes runs, each model gets its
icon, such as `anthropic.svg`.

**GPT models answer Chat Completions through the Responses API**, because GPT-6 calls tools
only there: Core sends them to `/v1/responses`, and Model Provider converts both ways. That works
the same on OpenAI and on Azure AI Foundry.

**Every chat model serves the Anthropic Messages API.** Claude and Fireworks AI serve it
natively. For every other model, Model Provider's translator turns a Messages request into a
Chat Completions request to Core. So Claude Code can use any chat model in the setup, local ones
included, and the setup's README gives the exact settings. OpenAI, Fireworks AI and Ollama models
also serve the OpenAI Responses API.

### Rules built into every setup

- **A setting that connects two components is added only when both run.** For example, Chat
  gets the Scheduler settings only with Scheduler.
- **Without Keycloak, Core takes API keys only.** Core needs an identity provider, so the setup
  gives it one that matches no token.
- **Without Model Provider and Scheduler, nothing needs registering**: Core reads
  `core/config.json` itself, and the importer is left out.
- **Every one-shot service has a service that waits for it.** `docker compose up --wait` fails
  when a service exits that nothing waits for.
- **Images without an ARM build get `platform: linux/amd64`**: native on Intel and AMD
  computers, emulated on Apple Silicon. The same files work on every computer.
- **Ports are published on `127.0.0.1` only**, so other computers on the network cannot reach
  DIAL.

## Keys and privacy

- **The page never asks for a key or a key file.** A secret field of a provider is a read-only
  slot that names its `.env` variable; the Vertex AI key file is a slot that names
  `credentials/google.json`. The browser keeps the choices for the next visit, and
  `dial-wizard.json` holds them for **Open a setup**: neither ever holds a key, and a key in a
  saved or opened state is dropped (`W.normalizeState`).
- **The setup asks for each key it needs.** `.env` starts with the keys, empty, each with a
  comment that says where to get it, and the README's first steps list them. A required key reads
  `${NAME:?add your … to .env}` in `docker-compose.yml`, so while it is empty, every
  `docker compose` command stops and names it. Nothing starts with a missing key.
- **The names are the setup's own**: `ANTHROPIC_UPSTREAM_KEY`, `BEDROCK_ACCESS_KEY_ID`,
  `VERTEXAI_PROJECT_ID`, never the names that SDKs and tools read, such as `ANTHROPIC_API_KEY`
  or `AWS_ACCESS_KEY_ID`. Docker Compose prefers the shell's variables over `.env`, and the
  setup's own README tells Claude Code users to export `ANTHROPIC_API_KEY` with DIAL's key: with
  the same name, that value would become the Anthropic upstream's key.
- **Core never shows a stored key**, not even in DIAL Admin (`Upstream.key` is write-only in
  Core), so the README checks keys by calling each model, and lists what each answer means.
- Passwords are not keys: the browser and `dial-wizard.json` keep the users' passwords.
- In the setup, keys are only in `.env` and `credentials/`, which `.gitignore` leaves out of Git.
  The README says to run `chmod 600 .env` on macOS and Linux.
- The setup's passwords and secrets are local development defaults, listed in `.env` with a
  command to generate your own.

## Memory

The page shows the memory to give Docker, and the setup's README repeats it with the way to set
it on the chosen computer. The figure adds:

- each service's memory in use, measured on Docker on an Apple Silicon Mac. Core and Model
  Provider count about 1 GB each, their use under load; idle, each uses about 0.5 GB.
- the largest chosen Ollama model, when Ollama runs in Docker.
- a quarter on top for peaks, with 4 GB as the least.

The page does not estimate the download size: images and models are downloaded once, and their
sizes change with every release.

## Limits

- **Local development only.** Plain HTTP, default secrets, one computer.
- **Ollama in Docker uses the CPU only.** For a GPU, use Ollama installed on the computer.
- **Pinned versions.** The images are versions tested together.
  Model Provider is a release candidate, `0.1.0-rc.0`, and Scheduler uses its `development`
  tag. `.env` can override each version.
- **Suggested model IDs can go out of date** as providers retire models; any ID can be added.
- **Gemini 4 runs as Gemini 3.8 Flash in Model Provider `0.1.0-rc.0`**, which does not know it
  yet: Google gets the Gemini 4 ID, but the adapter uses 3.8 Flash's settings.
- **OpenAI-compatible servers claim neither tools nor pictures**, because the wizard cannot
  know what the server supports. Azure AI Foundry deployments claim tools, and GPT ones pictures.
- **`keycloak.localhost` must resolve to the computer** for sign-in. Most systems do this
  themselves; the README says how to add it to the hosts file when they do not.

## How it is checked

- `node --test 'tests/*.test.mjs'` builds all 8,192 combinations of components, with Ollama in
  Docker and on the computer. It checks dependencies, one-shot waiters, mounts, `.env`
  variables, model entries and their types, the default model in every service that uses it, the
  README of each computer, browser detection, and the ZIP. It checks that no key ever reaches a
  generated file, the saved state or `dial-wizard.json`. It reads generated setups back through
  `docker compose config`, with the keys a user would add, and checks that Compose refuses to
  start while a key is empty, and that a key exported in the shell for another tool, such as
  `ANTHROPIC_API_KEY`, never replaces the one in `.env`.
- `node tests/integration.mjs` starts three setups in Docker and checks every web interface,
  sign-in, the APIs, Ollama models, translated and native Anthropic Messages, the Responses API
  and model icons. It checks that a key added to `.env` reaches the provider, that the importer
  logs it masked, and that after a key changes in `.env`, `docker compose up --wait` applies
  again only the model that uses it, which then sends the new key. Three more scenarios check a setup without Ollama, whose OpenAI is a stand-in
  that names the model that answered, so the default model is seen in Chat, Quick Apps and the
  samples; Ollama on the computer; and Gemini and Bedrock with fake credentials, which the
  providers themselves reject.

The README commands for Windows and Linux are checked by the unit tests. The Docker runs so far
have been on macOS.

## Where to go next

- [README.md](README.md): use the wizard, its files, and how to change it.
- [DIAL documentation](https://docs.dialx.ai).
