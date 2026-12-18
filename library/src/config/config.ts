import { ExtensionComponentProps } from '../types';
import { ChatProvider, McpServerConfig } from '../helpers/ai';

export interface ConfigInterface {
  schemaID?: string;
  show?: ShowConfig;
  expand?: ExpandConfig;
  sidebar?: SideBarConfig;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  parserOptions?: any;
  publishLabel?: string;
  subscribeLabel?: string;
  sendLabel?: string;
  receiveLabel?: string;
  requestLabel?: string;
  replyLabel?: string;
  extensions?: Record<string, React.ComponentType<ExtensionComponentProps>>;
  markdown?: MarkdownConfig;
  ai?: AiConfig;
  examples?: ExamplesConfig;
}

export interface ShowConfig {
  sidebar?: boolean;
  info?: boolean;
  servers?: boolean;
  operations?: boolean;
  messages?: boolean;
  messageExamples?: boolean;
  schemas?: boolean;
  errors?: boolean;
  /**
   * The "Ask AI" menu: open the document in AI chats, add its MCP server to
   * editors, and view, copy or download it as Markdown.
   */
  askAi?: boolean;
  /**
   * A collapsed panel under each operation with code samples and an agent
   * prompt that implement it.
   */
  operationExamples?: boolean;
}

export interface ExpandConfig {
  messageExamples?: boolean;
  /** Open the operation examples panel by default. */
  operationExamples?: boolean;
}

export interface ExamplesConfig {
  /**
   * Languages to show code samples for, by asyncsnippet target ID, e.g.
   * `['javascript', 'python']`. Defaults to every language that applies.
   */
  languages?: string[];
}

export interface SideBarConfig {
  showServers?: 'byDefault' | 'bySpecTags' | 'byServersTags';
  showOperations?: 'byDefault' | 'bySpecTags' | 'byOperationsTags';
  useChannelAddressAsIdentifier?: boolean;
}

export interface MarkdownConfig {
  /** How many levels of nested schema properties to list. Defaults to 5. */
  schemaDepth?: number;
}

export interface AiConfig {
  /** Label of the menu trigger. Defaults to `Ask AI`. */
  label?: string;
  /**
   * URL where this document's Markdown is served, e.g. the `llms-full.txt`
   * from `generateLlmsFiles`. "View as Markdown" opens it, and chats are asked
   * to read it. Without it, "View as Markdown" shows the Markdown built in the
   * browser in a temporary tab, and chats (unless `llmsTxtUrl` is set) get the
   * Markdown copied for the user to paste.
   */
  markdownUrl?: string;
  /**
   * URL of the llms.txt generated for this document. Adds an "Open llms.txt"
   * item, and chats read it when `markdownUrl` is not set.
   */
  llmsTxtUrl?: string;
  /** Chats to offer. Defaults to `['chatgpt', 'claude']`. */
  chatProviders?: ChatProvider[];
  /**
   * A remote MCP server for this API's docs. Adds "Add to Cursor",
   * "Add to VS Code" and "Add to other AI tools (MCP)".
   */
  mcpServer?: McpServerConfig;
}
