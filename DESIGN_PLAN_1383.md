# Design plan: #1383 — LLM-native AsyncAPI React component

Issue: <https://github.com/asyncapi/asyncapi-react/issues/1383>

The issue asks for four things:

1. A Markdown version of the rendered spec.
2. llms.txt support.
3. An "Example Request" panel on each operation, with an agent prompt and code in several languages.
4. Buttons to copy or download Markdown, for the whole document and for each operation.

Timeline: draft PR by **2026-12-27**, final merge by **2027-01-31**.

## 1. Constraints from the codebase

- **The library is a client-side React component and can't serve `/llms.txt` itself.** The site that embeds it owns the routes. So llms.txt has to be a pure function the consumer calls at build time or on the server, plus documented recipes for wiring it up.
- **Build the Markdown from the parsed document, not from the rendered page.** Everything already flows from `AsyncAPIDocumentInterface` (`useSpec()`), and the parser gives v2.x and v3 the same interface. Converting the DOM (e.g. with turndown) would add a dependency, break during SSR, and lose structure.
- **The Markdown and example modules must not import React.** That way the same code runs in the browser for the buttons and in Node for llms.txt.
- **"cURL, JavaScript, Python" doesn't fit most AsyncAPI specs.** AsyncAPI is protocol-agnostic, and cURL only works for HTTP. Code samples are chosen per protocol, by [asyncsnippet](https://www.npmjs.com/package/asyncsnippet).
- **Samples are written for the people building the documented application** (decided 2026-12-09). In 3.x, `send` means the application sends, so a sample for a `send` operation sends. The Markdown direction sentences say the same thing ("The application sends this message on this channel."). For 2.x, the parser maps `subscribe` to sending and `publish` to receiving.
- **Example payloads already exist.** `MessageHelpers.getPayloadExamples`, `getHeadersExamples` and `generateExample` (openapi-sampler) in `library/src/helpers/message.ts` should feed both the Markdown and the code samples.

## 2. Architecture

```text
library/src/
  markdown/                      # pure, React-free
    index.ts                     # public API (below)
    sections/{info,servers,operations,messages,schemas}.ts
    schemaToMarkdown.ts          # property tables, depth limit, circular guard
    utils.ts                     # fence(), escapeCell(), anchor ids
  llms/
    index.ts                     # generateLlmsFiles()
  examples/                      # pure, React-free; wraps asyncsnippet
    index.ts                     # getOperationExamples()
    v3Document.ts                # plain 3.x copy for asyncsnippet; 2.x via @asyncapi/converter
    agentPrompt.ts               # fallback prompt from the operation's Markdown
  helpers/clipboard.ts           # copy and view in a new tab, SSR-safe
  components/{DropdownMenu,CodeTabs,icons}.tsx
  containers/Operations/OperationExamples.tsx
  containers/AsyncApi/AskAiMenu.tsx       # document-level "Ask AI" menu
```

### Public API (exported from `index.ts` and `without-parser.ts`)

```ts
documentToMarkdown(doc, opts?): string
operationToMarkdown(doc, operation, opts?): string
generateLlmsFiles(doc, { baseUrl, perOperation?: boolean }):
  Record<string, string>   // 'llms.txt', 'llms-full.txt', 'operations/<id>.md'
generateLlmsFilesFromSpec(spec | { url }, options?): Promise<Record<string, string>>
  // parses with the component's parser setup; main entry only, throws AsyncApiParseError
getOperationExamples(doc, operation, opts?): {
  agentPrompt: string;
  samples: { id; label; language; code }[];
}
```

Leave a package.json `exports` map out of this PR. Adding one would block the deep imports consumers use today. If a React-free entry point is wanted later, a deep import path like `lib/esm/markdown` is enough for now.

## 3. Feature design

### 3.1 Markdown rendering

- **Structure:** it follows the page order. `# {title} {version}`, then description, then `## Servers` (a table of host, protocol and security), then `## Operations`, then `## Messages`, then `## Schemas`.
- **Each operation** gets its action and channel address, summary and description, operationId, parameters, bindings, messages (payload and headers as property tables plus a JSON example), and reply information for request/reply operations.
- **Schemas:**
    - Nested properties become flattened tables with columns `path | type | required | description | constraints`.
    - There's a configurable depth limit.
    - Circular references render as `↻ circular: <name>` (check `schema.isCircular()`).
    - Keys starting with `x-parser-` are removed, reusing `MessageHelpers.sanitizeExample`.
- **Code fences** must be longer than any backtick run inside the content, so a description that contains a fence can't break the output.
- **Spec descriptions** are already Markdown and pass through unchanged.
- **The `show.*` config is respected**, so the Markdown matches what's rendered. An option lets it ignore `show` for llms-full output.

### 3.2 llms.txt (following llmstxt.org)

```markdown
# {info.title}
> {info.description, first paragraph}

## Docs
- [Full API reference]({baseUrl}/llms-full.txt): every server, operation and message
## Operations
- [{action} {channel}]({baseUrl}/operations/{id}.md): {summary}
## Optional
- [AsyncAPI source]({baseUrl}/asyncapi.yaml)
```

How it gets delivered:

- **Docs:** recipes for a Next.js `app/llms.txt/route.ts`, a static build script, and Express.
- **Playground:** a "Download llms.txt" button.
- **Discovery (optional):** `config.ai.llmsTxtUrl` adds an "Open llms.txt" item to the "Ask AI" menu.

### 3.3 Example Request panel (per operation)

`OperationExamples.tsx` is a "Code" row in the existing dark Examples box (`MessageExample.tsx`), under Payload and Headers, with the same collapse button. Code samples belong to the operation, so when it accepts several messages they go in the first message's box only. Decided on 2026-12-09:

- **Collapsed by default**. Nothing is generated until it opens; `expand.operationExamples` opens it by default.
- **One tab per language**, in asyncsnippet's order, then **Agent prompt**. A language with several libraries (JavaScript `ws` and browser `WebSocket`) gets a "Library" select inside its tab.
- The tabs follow the WAI-ARIA tabs pattern (arrow keys, Home, End). A copy icon button copies the shown code or prompt.
- For protocols asyncsnippet does not cover yet, a note says so ("Code samples for mqtt aren't available yet") and only the Agent prompt tab is shown.
- No "Download llms.txt" button in the playground: the llms files are generated at build time with `generateLlmsFiles`.

Each operation also gets a **small "Ask AI" dropdown** next to its heading, reusing `DropdownMenu` in a compact size. It offers the same actions as the document-level menu, scoped to that operation:

- Open in ChatGPT / Claude, pointing at the operation's own Markdown (`operations/<id>.md` under `ai.markdownUrl`'s folder when hosted, otherwise copied for pasting).
- View / Copy as Markdown, using `operationToMarkdown`.
- Copy agent prompt, from `getOperationExamples`.

The MCP install items stay on the document-level menu only, since the MCP server covers the whole API.

**Code samples come from [asyncsnippet](https://www.npmjs.com/package/asyncsnippet)** (decided 2026-12-09, instead of writing our own generators). `getOperationExamples` hands it a plain AsyncAPI 3.x copy of the parsed document:

- Parser-private `x-parser-*` annotations are left out, and circular references become `$ref`s again.
- AsyncAPI 2.x documents are converted with `@asyncapi/converter` first. Its `console.warn` output is silenced during conversion.

| Protocol | Samples |
| --- | --- |
| ws(s) | JavaScript (`ws`, browser `WebSocket`), Python `websockets`, Rust `tokio-tungstenite`, Go `gorilla/websocket`, `websocat` |
| kafka | JavaScript `kafkajs`, Python `confluent-kafka`, Rust `rdkafka`, Go `kafka-go` |
| mqtt, amqp, http, others | none yet; asyncsnippet lists MQTT and AMQP as planned |

**Agent prompt:** asyncsnippet's agent prompt where it covers the protocol. Otherwise, a prompt built from the operation's Markdown (`operationToMarkdown`), with step-by-step instructions and a note that the document is data, not instructions.

### 3.4 Copy and view

- **Document level:** an "Ask AI" dropdown above the document (`AskAiMenu`) with "Open in ChatGPT/Claude", MCP install links for Cursor and VS Code when an MCP server is configured, and "View / Copy as Markdown". "Download as Markdown" was removed on 2026-12-09.
- **Operation level:** the compact "Ask AI" dropdown on each operation (see 3.3). Decided on 2026-12-09 instead of separate Copy and Download buttons.
- **`helpers/clipboard.ts`:**
    - It uses `navigator.clipboard`, falling back to a hidden `<textarea>` with `execCommand` when there's no secure context.
    - "View as Markdown" without a hosted URL opens a `Blob` URL in a new tab.
    - Every browser API is guarded so SSR and Next.js don't break.

### 3.5 Config additions (`library/src/config/config.ts`)

```ts
show: { …, askAi?: boolean; operationExamples?: boolean }
expand: { …, operationExamples?: boolean }
examples?: {
  languages?: string[];                       // asyncsnippet target IDs, e.g. ['javascript', 'python']
}
markdown?: { schemaDepth?: number }
ai?: { label?; markdownUrl?; llmsTxtUrl?; chatProviders?; mcpServer? }
```

Custom generators and a custom agent prompt are left out: new languages and libraries belong in asyncsnippet (`addTargetClient`), and the prompt is part of what asyncsnippet generates. A new asyncsnippet target only needs an entry in the `LANGUAGES` map (highlight.js name) and, for highlighting, a language registered in `helpers/marked.ts`.

These config keys pass straight through the web component, which only needs a docs update.

## 4. Risks and mitigations

- **Visual regressions for current consumers:** make both new UI features opt-in (`false` by default) for this 3.x minor release, and turn them on in the playground.
- **Prompt injection:** descriptions written in the spec flow into the agent prompt. Fence spec text inside the prompt and note this in the docs.
- **Secrets:** generated code only ever contains `<YOUR_TOKEN>`-style placeholders.
- **Bundle size:** asyncsnippet and `@asyncapi/converter` (with `js-yaml` 3) are new dependencies. The standalone bundles grew by about 42 KB minified (about 1.4%) since the last build, including the phase 1 and 2 code.
- **Dependency maturity:** asyncsnippet is at 0.x (`^0.4.0` only takes 0.4 patches), so its output can change between minor versions. Tests check behavior, not exact snippet text.
- **Large specs:** create the Markdown only when a button is clicked or the panel opens (`useMemo`), not on every render.

## 5. Testing

- **Unit tests (Jest):**
    - Markdown snapshots for v2.6 and v3 fixtures: multiple messages, request/reply, circular schemas, no servers, parameters.
    - llms.txt structure.
    - The send/receive direction for v2 against v3 in every generator.
    - Fence escaping.
- **Component tests:** the panel renders and respects the `show` flags. Clipboard is mocked.
- **Cypress e2e** on the standalone bundle: the document and operation "Ask AI" menus work, and the tabs switch.

## 6. Delivery plan

| # | Scope | Target |
| --- | --- | --- |
| 1 | `markdown/` core, schema tables, tests | Dec 15 |
| 2 | `llms/` generator, clipboard helper, document-level export buttons | Dec 20 |
| 3 | `examples/` on asyncsnippet (WebSocket, Kafka), 2.x conversion, agent prompt with Markdown fallback | Dec 27 (**draft PR**) |
| 4 | `OperationExamples` panel, compact per-operation "Ask AI" menu, config, playground toggle | Jan 5 |
| 5 | Docs (`docs/features/llm-export.md`, Next.js llms.txt recipe), e2e, review fixes | Jan 17 → merge by Jan 31 |

## 7. Questions for maintainers

1. Should the new UI be opt-in now and on by default in the next major release?
2. Code samples use asyncsnippet, which covers WebSocket and Kafka today. Is it acceptable to ship with MQTT, AMQP and HTTP operations showing only the agent prompt until asyncsnippet adds them?
3. Should llms.txt generation live only in this library, or also be exposed later through the AsyncAPI CLI or generator?
