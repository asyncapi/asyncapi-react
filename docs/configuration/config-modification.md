# Configuration Modification

## Overview

Learn how to use various configuration options available in `ConfigInterface`.

## Definition

See the definition of the object that you must pass to props to modify the component configuration:

```ts
interface ConfigInterface {
  schemaID?: string;
  show?: {
    sidebar?: boolean;
    info?: boolean;
    servers?: boolean;
    operations?: boolean;
    messages?: boolean;
    messageExamples?: boolean;
    schemas?: boolean;
    errors?: boolean;
    askAi?: boolean;
    operationExamples?: boolean;
  };
  expand?: {
    messageExamples?: boolean;
    operationExamples?: boolean;
  },
  sidebar?: {
    showServers?: 'byDefault' | 'bySpecTags' | 'byServersTags';
    showOperations?: 'byDefault' | 'bySpecTags' | 'byOperationsTags';
    useChannelAddressAsIdentifier?: boolean;
  },
  parserOptions?: ParserOptions;
  publishLabel?: string;
  subscribeLabel?: string;
  sendLabel?: string;
  receiveLabel?: string;
  requestLabel?: string;
  replyLabel?: string;
  extensions?: Record<string, React.ComponentType<ExtensionComponentProps>>;
  markdown?: {
    schemaDepth?: number;
  };
  ai?: {
    label?: string;
    markdownUrl?: string;
    llmsTxtUrl?: string;
    chatProviders?: ('chatgpt' | 'claude')[];
    mcpServer?: { name: string; url: string };
  };
  examples?: {
    languages?: string[];
  };
}
```

- **schemaID?: string**

  This field contains a schema name.
  This field is set to `asyncapi` by default.

- **show?: Partial<ShowConfig>**

  This field contains configuration responsible for rendering specific parts of the AsyncAPI component.
  The `sidebar`, `messageExamples` and `askAi` fields are set to `false` by default. The default for all other fields is `true`.

  The examples for messages shown within an operation are always displayed. To also show examples for the
  standalone messages in the "Messages" section, set `messageExamples` to `true`.

  Set `askAi` to `true` to show an "Ask AI" menu above the document. It opens the document in AI chats, adds its MCP server to editors (when `ai.mcpServer` is set), and views or copies it as Markdown. The Markdown has the same sections this config shows. Each operation also gets a small "Ask AI" menu next to its heading, with the same chat and Markdown actions for that operation and a "Copy agent prompt" item. `askAi` is set to `false` by default, because the menus link to third-party AI services.

  `operationExamples` adds a collapsed "Code" section to each operation's Examples box, under Payload and Headers. It has one tab per language with code that implements the operation as the document describes it, and an "Agent prompt" tab with instructions for an AI agent. Code samples come from [asyncsnippet](https://www.npmjs.com/package/asyncsnippet), which currently covers WebSocket and Kafka; for other protocols the section shows only the agent prompt. `operationExamples` is set to `true` by default; set it to `false` to hide the section.

- **sidebar?: Partial<SideBarConfig>**

  This field contains configuration responsible for the way of working of the sidebar.
  `showServers` field is set to `byDefault` by default.
  `showOperations` field is set to `byDefault` by default.
  `useChannelAddressAsIdentifier`: for AsyncAPI v3 documents, use the operation summary or channel address in the sidebar instead of the operationId.
  By default, this behavior is applied only to AsyncAPI v2 documents.
  
- **expand?: Partial<ExpandConfig>**

  This field contains configuration responsible for collapsing and expanding component sections.
  `messageExamples` opens message examples, and `operationExamples` opens the "Code" section of each operation (`show.operationExamples`). Both are set to `false` by default.

- **parserOptions?: ParserOptions**

  This field contains configuration for [`asyncapi-parser`](https://github.com/asyncapi/parser). See available options [here](https://github.com/asyncapi/parser-js/blob/master/API.md#module_@asyncapi/parser..parse).
  This field is set to `null` by default.

- **publishLabel?: string**

  This field contains configuration responsible for customizing the label for publish operations.This take effect for AsyncAPI v2 documents.
  This field is set to `PUB` by default. 

- **subscribeLabel?: string**

  This field contains configuration responsible for customizing the label for subscribe operations. This take effect for AsyncAPI v2 documents.
  This field is set to `SUB` by default.

- **sendLabel?: string**

  This field contains configuration responsible for customizing the label for send operation. This takes effect when rendering AsyncAPI v3 documents.
  This field is set to `SEND` by default.

- **receiveLabel?: string**

  This field contains configuration responsible for customizing the label for receive operation. This takes effect when rendering AsyncAPI v3 documents.
  This field is set to `RECEIVE` by default.

- **requestLabel?: string**

  This field contains configuration responsible for customizing the label for request operation. This takes effect when rendering AsyncAPI v3 documents.
  This field is set to `REQUEST` by default.

- **replyLabel?: string**

  This field contains configuration responsible for customizing the label for response operation. This takes effect when rendering AsyncAPI v3 documents.
  This field is set to `REPLY` by default.

- **extensions?: Record<string, React.ComponentType<ExtensionComponentProps>>**

  This field contains configuration responsible for adding custom extension components.
  This field will contain default components.

- **markdown?: MarkdownConfig**

  This field configures the Markdown that the "Ask AI" menu (`show.askAi`) views and copies.
  `schemaDepth` sets how many levels of nested schema properties are listed. It is set to `5` by default.

- **ai?: AiConfig**

  This field configures the "Ask AI" menu enabled by `show.askAi`. The component cannot serve files, so every URL here points to files you host yourself, for example the ones `generateLlmsFiles` creates.

    - `label`: the menu label. It is set to `Ask AI` by default.
    - `markdownUrl`: the URL of this document's Markdown, for example `llms-full.txt`. "View as Markdown" opens it, and "Open in ChatGPT" and "Open in Claude" ask the assistant to read it. Without `markdownUrl`, "View as Markdown" shows the Markdown built in the browser in a temporary tab. Without `markdownUrl` or `llmsTxtUrl`, the chat items copy the Markdown so the user can paste it into the chat. The hosted file is whatever you generated, so keep it in sync with the spec; "Copy as Markdown" always uses the Markdown built in the browser.
    - `llmsTxtUrl`: the URL of this document's [llms.txt](https://llmstxt.org/). It adds an "Open llms.txt" item, and chats read it when `markdownUrl` is not set.
    - `chatProviders`: the chats to offer. It is set to `['chatgpt', 'claude']` by default.
    - `mcpServer`: the name and URL of a remote MCP server for this API's docs. It adds "Add to Cursor", "Add to VS Code" and "Add to other AI tools (MCP)". The last one copies an `mcpServers` config entry.

  The operation menus link to `operations/<operation-id>.md` in the same folder as `markdownUrl` (or `llmsTxtUrl`), where `generateLlmsFiles` puts each operation's file.

- **examples?: ExamplesConfig**

  This field configures the "Code" section enabled by `show.operationExamples`.

    - `languages`: the languages to show, by [asyncsnippet target ID](https://github.com/catosaurusrex2003/asyncsnippet#supported-targets) for example `['javascript', 'python']`. By default every language that supports the operation's protocol is shown.

## Examples

See exemplary component configuration in TypeScript and JavaScript.

### TypeScript

```tsx
import * as React from "react";
import { render } from "react-dom";
import AsyncAPIComponent, { ConfigInterface } from "@asyncapi/react-component";
import CustomExtension from "./CustomExtension";

import { schema } from "./mock";

const config: ConfigInterface = {
  schemaID: 'custom-spec',
  show: {
    operations: false,
    errors: false,
  },
  sidebar: {
    showServers: 'byServersTags',
    showOperations: 'bySpecTags',
  },
  expand: {
    messageExamples: false,
  },
  extensions: {
    'x-custom-extension': CustomExtension
  }
};

const App = () => <AsyncAPIComponent schema={schema} config={config} />;

render(<App />, document.getElementById("root"));
```

```tsx
// CustomExtension.tsx
import { ExtensionComponentProps } from '@asyncapi/react-component/lib/types/components/Extensions';

export default function CustomExtension(props: ExtensionComponentProps<string>) {
  return <div>
    <h1>{props.propertyName}</h1>
    <p>{props.propertyValue}</p>
  </div>
}
```

### JavaScript

```jsx
import * as React from "react";
import { render } from "react-dom";
import AsyncAPIComponent from "@asyncapi/react-component";

import { schema } from "./mock";

const config = {
  schemaID: 'custom-spec',
  show: {
    operations: false,
    errors: false,
  },
  sidebar: {
    showServers: 'byServersTags',
    showOperations: 'bySpecTags',
  },
  expand: {
    messageExamples: true,
  },
};

const App = () => <AsyncAPIComponent schema={schema} config={config} />;

render(<App />, document.getElementById("root"));
```

```jsx
// CustomExtension.jsx
export default function CustomExtension(props) {
  return <div>
    <h1>{props.propertyName}</h1>
    <p>{props.propertyValue}</p>
  </div>
}
```

In the above examples, after concatenation with the default configuration, the resulting configuration looks as follows:

```js
{
  schemaID: 'custom-spec',
  show: {
    sidebar: false,
    info: true,
    servers: true,
    operations: false,
    messages: true,
    schemas: true,
    errors: false,
  },
  expand: {
    messageExamples: true,
  },
  sidebar: {
    showServers: 'byServersTags',
    showOperations: 'bySpecTags',
  },
  publishLabel: 'PUB',
  subscribeLabel: 'SUB',
  sendLabel: 'SEND',
  receiveLabel: 'RECEIVE',
  requestLabel: 'REQUEST',
  replyLabel: 'REPLY', 
  extensions: {
    // default extensions...
    'x-custom-extension': CustomExtension
  }
}
```
