/**
 * Links that hand a document to AI tools: chat apps, and MCP install links
 * for editors. Pure functions, safe to use during server-side rendering.
 */

export type ChatProvider = 'chatgpt' | 'claude';

export const CHAT_PROVIDERS: Record<ChatProvider, { label: string }> = {
  chatgpt: { label: 'ChatGPT' },
  claude: { label: 'Claude' },
};

export interface McpServerConfig {
  /** Name the server is installed under, e.g. `streetlights-docs`. */
  name: string;
  /** URL of a remote (HTTP) MCP server. */
  url: string;
}

/**
 * Opens a new chat with `prompt` already filled in.
 */
export function chatUrl(provider: ChatProvider, prompt: string): string {
  const q = encodeURIComponent(prompt);
  if (provider === 'claude') {
    return `https://claude.ai/new?q=${q}`;
  }
  return `https://chatgpt.com/?hints=search&q=${q}`;
}

/**
 * The prompt for a chat about the document. With a URL the assistant can read
 * the docs itself; without one, the user pastes them in.
 */
export function chatPrompt(documentName: string, markdownUrl?: string): string {
  if (markdownUrl) {
    return `Read ${markdownUrl}, the AsyncAPI reference for ${documentName}, so I can ask questions about it and integrate with it.`;
  }
  return `I'm going to paste the AsyncAPI reference for ${documentName}. Use it to answer my questions about the API and help me integrate with it.`;
}

function base64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary);
}

/**
 * Cursor's one-click MCP install link.
 */
export function cursorInstallUrl(server: McpServerConfig): string {
  const config = base64Utf8(JSON.stringify({ url: server.url }));
  return `cursor://anysphere.cursor-deeplink/mcp/install?name=${encodeURIComponent(
    server.name,
  )}&config=${encodeURIComponent(config)}`;
}

/**
 * VS Code's one-click MCP install link.
 */
export function vscodeInstallUrl(server: McpServerConfig): string {
  const config = JSON.stringify({
    name: server.name,
    type: 'http',
    url: server.url,
  });
  return `vscode:mcp/install?${encodeURIComponent(config)}`;
}

/**
 * The `mcpServers` JSON most other MCP clients accept in their config file.
 */
export function mcpClientConfig(server: McpServerConfig): string {
  return JSON.stringify(
    { mcpServers: { [server.name]: { url: server.url } } },
    null,
    2,
  );
}

/**
 * The URL of `path` in the same folder as `url`, e.g. the operation file
 * `operations/turnOn.md` next to `https://example.com/docs/llms-full.txt`
 * becomes `https://example.com/docs/operations/turnOn.md`. Works for
 * absolute and relative URLs.
 */
export function siblingUrl(url: string, path: string): string {
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) {
    // `URL` keeps the host of an origin-only URL like `https://example.com`.
    return new URL(path, url).href;
  }
  const base = url.split(/[?#]/)[0];
  return `${base.slice(0, base.lastIndexOf('/') + 1)}${path}`;
}

/**
 * `url` as an absolute URL, resolved against the current page in a browser,
 * so that a chat in another site can open it. Returned unchanged outside a
 * browser or when it cannot be resolved.
 */
export function absoluteUrl(url: string): string {
  if (typeof document === 'undefined') {
    return url;
  }
  try {
    return new URL(url, document.baseURI).href;
  } catch {
    return url;
  }
}
