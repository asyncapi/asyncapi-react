import {
  absoluteUrl,
  chatPrompt,
  chatUrl,
  cursorInstallUrl,
  mcpClientConfig,
  siblingUrl,
  vscodeInstallUrl,
} from '../ai';

const PROMPT = 'Read this & that';
const SERVER_NAME = 'streetlights-docs';
const SERVER_URL = 'https://example.com/mcp';
const server = { name: SERVER_NAME, url: SERVER_URL };

describe('chat links', () => {
  test('open ChatGPT with the prompt', () => {
    const url = new URL(chatUrl('chatgpt', PROMPT));
    expect(url.origin).toBe('https://chatgpt.com');
    expect(url.searchParams.get('q')).toBe(PROMPT);
  });

  test('open Claude with the prompt', () => {
    const url = new URL(chatUrl('claude', PROMPT));
    expect(`${url.origin}${url.pathname}`).toBe('https://claude.ai/new');
    expect(url.searchParams.get('q')).toBe(PROMPT);
  });

  test('ask the chat to read the docs when there is a URL', () => {
    expect(
      chatPrompt('Streetlights 1.0.0', 'https://example.com/llms-full.txt'),
    ).toBe(
      'Read https://example.com/llms-full.txt, the AsyncAPI reference for Streetlights 1.0.0, so I can ask questions about it and integrate with it.',
    );
  });

  test('tell the chat the docs will be pasted when there is no URL', () => {
    expect(chatPrompt('Streetlights 1.0.0')).toContain(
      "I'm going to paste the AsyncAPI reference for Streetlights 1.0.0.",
    );
  });
});

describe('MCP install links', () => {
  test('Cursor gets the name and a base64 config', () => {
    const url = new URL(cursorInstallUrl(server));
    expect(url.protocol).toBe('cursor:');
    expect(url.searchParams.get('name')).toBe(SERVER_NAME);
    const config = Buffer.from(
      url.searchParams.get('config')!,
      'base64',
    ).toString('utf8');
    expect(JSON.parse(config)).toEqual({ url: SERVER_URL });
  });

  test('Cursor config survives non-ASCII names and URLs', () => {
    const url = new URL(
      cursorInstallUrl({ name: 'café', url: 'https://example.com/ü' }),
    );
    expect(url.searchParams.get('name')).toBe('café');
    const config = Buffer.from(
      url.searchParams.get('config')!,
      'base64',
    ).toString('utf8');
    expect(JSON.parse(config)).toEqual({ url: 'https://example.com/ü' });
  });

  test('VS Code gets a URL-encoded JSON config', () => {
    const link = vscodeInstallUrl(server);
    expect(link.startsWith('vscode:mcp/install?')).toBe(true);
    expect(
      JSON.parse(decodeURIComponent(link.slice('vscode:mcp/install?'.length))),
    ).toEqual({
      name: SERVER_NAME,
      type: 'http',
      url: SERVER_URL,
    });
  });

  test('other clients get an mcpServers entry', () => {
    expect(JSON.parse(mcpClientConfig(server))).toEqual({
      mcpServers: {
        [SERVER_NAME]: { url: SERVER_URL },
      },
    });
  });
});

describe('siblingUrl', () => {
  const OPERATION_FILE = 'operations/x.md';

  test('replaces the last path segment', () => {
    expect(siblingUrl('https://a.dev/docs/llms-full.txt', OPERATION_FILE)).toBe(
      'https://a.dev/docs/operations/x.md',
    );
  });

  test('drops the query and hash', () => {
    expect(siblingUrl('https://a.dev/docs/llms.txt?v=2#top', 'x.md')).toBe(
      'https://a.dev/docs/x.md',
    );
  });

  test('keeps the host of a URL without a path', () => {
    expect(siblingUrl('https://a.dev', OPERATION_FILE)).toBe(
      'https://a.dev/operations/x.md',
    );
    expect(siblingUrl('https://a.dev?v=2', OPERATION_FILE)).toBe(
      'https://a.dev/operations/x.md',
    );
  });

  test('works with relative URLs', () => {
    expect(siblingUrl('/llms-full.txt', OPERATION_FILE)).toBe(
      '/operations/x.md',
    );
    expect(siblingUrl('llms-full.txt', OPERATION_FILE)).toBe(OPERATION_FILE);
  });
});

describe('absoluteUrl', () => {
  const RELATIVE = '/docs/llms-full.txt';

  test('keeps URLs as they are outside a browser', () => {
    expect(absoluteUrl(RELATIVE)).toBe(RELATIVE);
  });

  test('resolves relative URLs against the page in a browser', () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'document');
    Object.defineProperty(globalThis, 'document', {
      value: { baseURI: 'https://a.dev/api/index.html' },
      configurable: true,
    });
    try {
      expect(absoluteUrl(RELATIVE)).toBe('https://a.dev/docs/llms-full.txt');
      expect(absoluteUrl('llms.txt')).toBe('https://a.dev/api/llms.txt');
      expect(absoluteUrl('https://b.dev/llms.txt')).toBe(
        'https://b.dev/llms.txt',
      );
    } finally {
      if (original) {
        Object.defineProperty(globalThis, 'document', original);
      } else {
        delete (globalThis as { document?: unknown }).document;
      }
    }
  });
});
