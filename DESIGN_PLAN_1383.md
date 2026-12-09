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
- **"cURL, JavaScript, Python" doesn't fit most AsyncAPI specs.** AsyncAPI is protocol-agnostic, and cURL only works for HTTP. Code samples need to be chosen per protocol (`server.protocol()`).
- **Who sends and who receives is easy to get backwards.** In v2, `publish` means the client publishes. In v3, `send` means the application sends, so the client subscribes. The samples should reuse `CommonHelpers.getOperationType` and the `isAsyncAPIv2` logic in `getOperationDesignInformation` (`library/src/containers/Operations/Operation.tsx`) rather than work this out again.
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
  examples/                      # pure, React-free
    types.ts                     # CodeSampleGenerator, OperationExampleContext
    context.ts                   # buildOperationContext(doc, op)
    agentPrompt.ts
    registry.ts                  # protocol → generators, user overrides
    generators/{http,ws,mqtt,kafka,amqp,generic}.ts
  helpers/clipboard.ts           # copy and download, SSR-safe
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

`OperationExamples.tsx` sits after the messages block in `Operation`. It uses the dark right-hand panel style that `MessageExample.tsx` already uses, with tabs for **Agent prompt** and one per **language**. Copying the shown code is a single icon button on the tab.

Each operation also gets a **small "Ask AI" dropdown** next to its heading, reusing `DropdownMenu` in a compact size. It offers the same actions as the document-level menu, scoped to that operation:

- Open in ChatGPT / Claude, pointing at the operation's own Markdown (`operations/<id>.md` under `ai.markdownUrl`'s folder when hosted, otherwise copied for pasting).
- View / Copy / Download as Markdown, using `operationToMarkdown`.
- Copy agent prompt, from `getOperationExamples`.

The MCP install items stay on the document-level menu only, since the MCP server covers the whole API.

**`OperationExampleContext`** (built once per operation and shared by every generator) contains:

- the action from the client's side (`publish`, `subscribe` or `request`)
- the protocol and server URL
- the channel address, with parameters turned into `{placeholders}`
- an example payload and headers
- binding hints (HTTP method, Kafka key and groupId, MQTT QoS, AMQP exchange)
- the security scheme types, using placeholder credentials only

**Generator registry:**

| Protocol | Samples |
| --- | --- |
| http(s) | cURL, JS `fetch`, Python `requests` |
| ws(s) | `websocat`, JS `ws`, Python `websockets` |
| mqtt | `mosquitto_pub/sub`, `mqtt.js`, `paho-mqtt` |
| kafka | `kcat`, `kafkajs`, `confluent-kafka` |
| amqp | `amqplib`, `pika` |
| other | commented pseudocode |

Generators are plain string templates, so no new runtime dependencies. Users can add or replace them through config.

**Agent prompt template:** it states the goal (for example, publish to `{address}` on `{server}` over `{protocol}`), the required fields from the payload schema, an example payload, auth requirements as placeholders, and the reply expectations. Users can override it with a function.

### 3.4 Copy and download

- **Document level:** an "Ask AI" dropdown above the document (`AskAiMenu`) with "Open in ChatGPT/Claude", MCP install links for Cursor and VS Code when an MCP server is configured, and "View / Copy / Download as Markdown".
- **Operation level:** the compact "Ask AI" dropdown on each operation (see 3.3). Decided on 2026-12-09 instead of separate Copy and Download buttons.
- **`helpers/clipboard.ts`:**
    - It uses `navigator.clipboard`, falling back to a hidden `<textarea>` with `execCommand` when there's no secure context.
    - Downloads use a `Blob` with an `<a download>` link.
    - Every browser API is guarded so SSR and Next.js don't break.

### 3.5 Config additions (`library/src/config/config.ts`)

```ts
show: { …, askAi?: boolean; operationExamples?: boolean }
examples?: {
  languages?: string[];                       // filter by generator id
  generators?: CodeSampleGenerator[];         // add or override
  agentPrompt?: boolean | ((ctx) => string);
}
markdown?: { schemaDepth?: number; filename?: (doc) => string }
ai?: { label?; markdownUrl?; llmsTxtUrl?; chatProviders?; mcpServer? }
```

These config keys pass straight through the web component, which only needs a docs update.

## 4. Risks and mitigations

- **Visual regressions for current consumers:** make both new UI features opt-in (`false` by default) for this 3.x minor release, and turn them on in the playground.
- **Prompt injection:** descriptions written in the spec flow into the agent prompt. Fence spec text inside the prompt and note this in the docs.
- **Secrets:** generated code only ever contains `<YOUR_TOKEN>`-style placeholders.
- **Bundle size:** generators are lazy-built strings and add no dependencies. Check the UMD/standalone size before and after.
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
| 3 | `examples/` context and registry, HTTP/WS/MQTT/Kafka/AMQP generators, agent prompt | Dec 27 (**draft PR**) |
| 4 | `OperationExamples` panel, compact per-operation "Ask AI" menu, config, playground toggle | Jan 5 |
| 5 | Docs (`docs/features/llm-export.md`, Next.js llms.txt recipe), e2e, review fixes | Jan 17 → merge by Jan 31 |

## 7. Questions for maintainers

1. Should the new UI be opt-in now and on by default in the next major release?
2. Should the code samples be chosen per protocol as above, or limited to the cURL/JS/Python set in the issue?
3. Should llms.txt generation live only in this library, or also be exposed later through the AsyncAPI CLI or generator?
