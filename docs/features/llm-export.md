# AI and LLM features

## Overview

The component can make your AsyncAPI documentation easy to use with AI chats, coding agents and editors:

- An **"Ask AI" menu** above the document and next to each operation opens the docs in ChatGPT or Claude, shows or copies them as Markdown, and copies a prompt for an AI agent.
- A **"Code" section** in each operation's examples shows code that implements the operation, in several languages, and an agent prompt.
- **Markdown and [llms.txt](https://llmstxt.org/) generators** turn a document into files you can host next to your docs, so AI tools can read them by URL.

The Code section is shown by default; hide it with [`show.operationExamples`](../configuration/config-modification.md) set to `false`. The "Ask AI" menus link to third-party AI services, so they are off by default; turn them on with [`show.askAi`](../configuration/config-modification.md).

## The "Ask AI" menus

Set `show.askAi` to `true`:

```js
const config = {
  show: { askAi: true },
};
```

The menu above the document has these items:

| Item                                                       | What it does                                                                                                                                                                                      |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Open in ChatGPT, Open in Claude                            | Opens a new chat that asks the assistant to read your hosted Markdown (`ai.markdownUrl` or `ai.llmsTxtUrl`). Without a hosted URL, it copies the Markdown so the user can paste it into the chat. |
| View as Markdown                                           | Opens `ai.markdownUrl`. Without it, shows the Markdown built in the browser in a new tab.                                                                                                         |
| Copy as Markdown                                           | Copies the Markdown built in the browser.                                                                                                                                                         |
| Open llms.txt                                              | Shown when `ai.llmsTxtUrl` is set.                                                                                                                                                                |
| Add to Cursor, Add to VS Code, Add to other AI tools (MCP) | Shown when `ai.mcpServer` is set. See [MCP servers](#mcp-servers).                                                                                                                                |

Each operation gets a smaller "Ask AI" menu next to its heading with the same chat and Markdown items for that operation only, plus **Copy agent prompt**. When `ai.markdownUrl` (or `ai.llmsTxtUrl`) is set, the operation items point to `operations/<operation-id>.md` in the same folder, which is where [`generateLlmsFiles`](#generate-the-files) puts it.

The Markdown has the same sections as the rendered docs: it follows the `show` options of your config.

> **NOTE**: AI chats cannot read `localhost` URLs. To try the chat items with hosted files, put the files on a public URL.

## Code samples and agent prompts

The Code section is shown by default. Hide it with `show.operationExamples: false`, or limit the languages:

```js
const config = {
  examples: { languages: ['javascript', 'python'] },
};
```

Each operation's **Examples** box gets a collapsed **Code** section under Payload and Headers. It has:

- One tab per language. When a language has several libraries, for example `ws` and the browser `WebSocket` for JavaScript, a **Library** select chooses between them.
- An **Agent prompt** tab with instructions an AI agent can follow to implement the operation.
- A copy button for the code or prompt that is shown.

Code is generated only when the section is opened. Set `expand.operationExamples` to `true` to open it by default. When an operation accepts several messages, the Code section is shown in the first message's examples only.

### What the code does

Code samples come from [asyncsnippet](https://www.npmjs.com/package/asyncsnippet). They implement the operation **as the document describes your application**: for a `send` operation the code sends the message, for a `receive` operation it subscribes and handles messages. AsyncAPI 2.x documents are converted to 3.x first, so `publish` and `subscribe` follow the same rule.

For an operation that expects a reply, the code sends the request but does not handle the reply yet, and the Code section says so. The agent prompt for those operations is built from the operation's Markdown, which describes the reply.

Values the document does not define, such as credentials or channel parameters without examples, are filled with placeholders like `<streetlightId>`, and a comment at the top of the code lists them.

| Protocol                                  | Languages and libraries                                                                                                                 |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `ws`, `wss`                               | JavaScript (`ws`, browser `WebSocket`), Python (`websockets`), Rust (`tokio-tungstenite`), Go (`gorilla/websocket`), Shell (`websocat`) |
| `kafka`, `kafka-secure`                   | JavaScript (`kafkajs`), Python (`confluent-kafka`), Rust (`rdkafka`), Go (`kafka-go`)                                                   |
| Others, such as `mqtt`, `amqp` and `http` | No code samples yet. The section shows the agent prompt only.                                                                           |

`examples.languages` takes asyncsnippet target IDs: `javascript`, `python`, `rust`, `go` and `shell`. See [asyncsnippet's supported targets](https://github.com/catosaurusrex2003/asyncsnippet#supported-targets) for the libraries and protocols each one covers.

The component registers `highlight.js` support for these languages. See [Highlight markdown's code blocks](./highlight.md) to add others.

## Host Markdown and llms.txt files

The component runs in the browser and cannot serve files. For AI tools to read your docs by URL, generate the files when you build your site and host them next to your docs.

### Generate the files

`generateLlmsFilesFromSpec` parses a spec with the same parser setup as the component and returns every file, keyed by its path:

| File                           | Content                                                                                                                            |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| `llms.txt`                     | An index in the [llms.txt](https://llmstxt.org/) format: title, summary, servers, and a link to each file below.                   |
| `llms-full.txt`                | The whole document as Markdown.                                                                                                    |
| `operations/<operation-id>.md` | One operation as Markdown. Operations without an ID are named after their action and channel, for example `send-user-signedup.md`. |

This Node.js script writes them to `public/<docs-path>`, where `<docs-path>` is the path you serve them under, for example `docs`. It first removes the old `operations/` folder, so files of deleted or renamed operations do not stay online. Pass the same `config` as the component, so the Markdown has the same sections as the page. Run the script before you build your site, for example from a `prebuild` script in `package.json`:

```js
// scripts/generate-llms.mjs
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { generateLlmsFilesFromSpec } from '@asyncapi/react-component';
// The config you pass to the component.
import { config } from '../asyncapi.config.mjs';

const outDir = path.join('public', '<docs-path>');
const spec = await readFile('asyncapi.yaml', 'utf8');
const files = await generateLlmsFilesFromSpec(spec, {
  baseUrl: 'https://example.com/<docs-path>',
  sourceUrl: 'https://example.com/asyncapi.yaml',
  config,
});

await rm(path.join(outDir, 'operations'), { recursive: true, force: true });
for (const [file, content] of Object.entries(files)) {
  const target = path.join(outDir, file);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, content);
}
```

Then point the component at the hosted files:

```js
const config = {
  show: { askAi: true },
  ai: {
    markdownUrl: 'https://example.com/<docs-path>/llms-full.txt',
    llmsTxtUrl: 'https://example.com/<docs-path>/llms.txt',
  },
};
```

Regenerate the files whenever the spec changes. "View as Markdown" and the chat items use the hosted files, while "Copy as Markdown" always uses the Markdown built in the browser from the current spec.

The llms.txt proposal suggests serving `llms.txt` at the root of your site, for example `https://example.com/llms.txt`, so that tools can find it without a link. Any path works for the component's config.

For Next.js, see [Serve llms.txt from Next.js](../usage/nextjs.md#serve-llmstxt-and-markdown-for-ai-tools).

### Options

`generateLlmsFilesFromSpec(spec, options)` takes the spec as YAML or JSON text, as an object, or as `{ url, requestOptions }` to fetch it. It throws `AsyncApiParseError` when the spec is invalid; its `details` property holds the validation errors.

| Option            | Description                                                                                                                                            |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `baseUrl`         | Where the files are served from. Links in `llms.txt` are built from it. Without it, links are relative to `llms.txt`.                                  |
| `sourceUrl`       | URL of the AsyncAPI document, listed in the "Optional" section of `llms.txt`.                                                                          |
| `perOperation`    | Set to `false` to skip the `operations/` files. Defaults to `true`. The operation menus link to these files, so keep them if you use `ai.markdownUrl`. |
| `config`          | The component config. Its `show` options decide which sections the Markdown has. Without it, every section is included.                                |
| `schemaDepth`     | How many levels of nested schema properties to list. Defaults to `5`.                                                                                  |
| `includeExamples` | Whether to include message examples. Defaults to `true`.                                                                                               |
| `parserOptions`   | Passed to the AsyncAPI parser, like the component's `parserOptions`.                                                                                   |

## Use the generators in your own code

If you already have a parsed document (an `AsyncAPIDocumentInterface` from `@asyncapi/parser`), these functions work on it directly. They are exported from `@asyncapi/react-component` and from the `without-parser` bundle.

| Function                                                  | Returns                                                                          |
| --------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `documentToMarkdown(document, options?)`                  | The whole document as Markdown.                                                  |
| `operationToMarkdown(document, operationOrId, options?)`  | One operation as Markdown, with its servers.                                     |
| `schemaToMarkdown(schema, { depth }?)`                    | A schema as a Markdown table of fields. `schemaToRows` returns the rows instead. |
| `generateLlmsTxt(document, options?)`                     | The `llms.txt` index.                                                            |
| `generateLlmsFiles(document, options?)`                   | Every file, as `generateLlmsFilesFromSpec` does.                                 |
| `getOperationExamples(document, operationOrId, options?)` | `{ agentPrompt, agentPromptSource, samples, skipped }` for one operation.        |

`documentToMarkdown`, `operationToMarkdown` and `generateLlmsFiles` take the `config`, `schemaDepth` and `includeExamples` options above. `getOperationExamples` also takes `targets`, the languages to include, like `examples.languages`.

```js
import { Parser } from '@asyncapi/parser';
import { getOperationExamples } from '@asyncapi/react-component';

const { document } = await new Parser().parse(spec);
const { samples, agentPrompt } = getOperationExamples(document, 'turnOn', {
  targets: ['javascript'],
});

console.log(samples[0].label); // "JavaScript (kafkajs)"
console.log(samples[0].code);
```

Each sample has `id` (for example `javascript/kafkajs`), `label`, `language` (the `highlight.js` name), `protocol` and `code`. `skipped` lists libraries that apply to the operation but could not produce code, with the reason. `agentPromptSource` is `asyncsnippet`, or `markdown` when the protocol is not supported and the prompt is built from the operation's Markdown.

## MCP servers

`ai.mcpServer` adds install items for a remote [MCP](https://modelcontextprotocol.io/) server to the document's "Ask AI" menu:

```js
const config = {
  show: { askAi: true },
  ai: {
    mcpServer: { name: 'streetlights-docs', url: 'https://example.com/mcp' },
  },
};
```

- **Add to Cursor** and **Add to VS Code** open the editor's install prompt for the server.
- **Add to other AI tools (MCP)** copies an `mcpServers` config entry to paste into other clients.

The component does not provide an MCP server. Use this option only if you already host one for your API. The install links only work when the user has the editor installed.

## Security notes

- Text from the AsyncAPI document, such as descriptions, ends up in the Markdown and in agent prompts, and an AI tool may follow instructions written there. Only publish prompts and llms files for specs you trust.
- Generated code never contains real credentials. Where the document has none, it uses placeholders for you to replace.
