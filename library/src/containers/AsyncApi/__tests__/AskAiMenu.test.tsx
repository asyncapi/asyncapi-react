/**
 * @jest-environment jsdom
 */

import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AsyncAPIDocumentInterface } from '@asyncapi/parser';

import AsyncApiComponent from '../../..';
import { AskAiMenu, STATUS } from '../AskAiMenu';
import { ConfigContext, SpecificationContext } from '../../../contexts';
import { ConfigInterface } from '../../../config';
import { Parser } from '../../../helpers';
import { documentToMarkdown } from '../../../markdown';
import streetlightsMqtt from '../../../__tests__/docs/v3/streetlights-mqtt.json';

jest.mock('use-resize-observer', () => ({
  __esModule: true,
  useResizeObserver: jest.fn().mockImplementation(() => ({
    observe: jest.fn(),
    unobserve: jest.fn(),
    disconnect: jest.fn(),
  })),
}));

const TRIGGER = 'Ask AI';
const COPY = 'Copy as Markdown';
const LLMS_TXT_URL = 'https://example.com/llms.txt';
const OPEN_CHATGPT = 'Open in ChatGPT';
const OPEN_CLAUDE = 'Open in Claude';
const VIEW = 'View as Markdown';
const DOWNLOAD = 'Download as Markdown';
const MCP_SERVER = {
  name: 'streetlights-docs',
  url: 'https://example.com/mcp',
};

function mockClipboard() {
  const writeText = jest
    .fn<Promise<void>, [string]>()
    .mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText },
    configurable: true,
  });
  return writeText;
}

function mockBlobUrls() {
  Object.defineProperty(URL, 'createObjectURL', {
    value: jest.fn().mockReturnValue('blob:doc'),
    configurable: true,
  });
  Object.defineProperty(URL, 'revokeObjectURL', {
    value: jest.fn(),
    configurable: true,
  });
}

function itemLabels(): string[] {
  return screen.getAllByRole('menuitem').map((item) => item.textContent ?? '');
}

function promptOf(link: HTMLElement): string | null {
  return new URL(link.getAttribute('href')!).searchParams.get('q');
}

describe('AskAiMenu', () => {
  let parsed: AsyncAPIDocumentInterface;

  beforeAll(async () => {
    const { asyncapi } = await Parser.parse(streetlightsMqtt, {});
    parsed = asyncapi!;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  function open(config: ConfigInterface = {}) {
    render(
      <ConfigContext.Provider value={config}>
        <SpecificationContext.Provider value={parsed}>
          <AskAiMenu />
        </SpecificationContext.Provider>
      </ConfigContext.Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: TRIGGER }));
  }

  test('offers chats and Markdown by default', () => {
    open();
    expect(itemLabels()).toEqual([
      OPEN_CHATGPT,
      OPEN_CLAUDE,
      VIEW,
      COPY,
      DOWNLOAD,
    ]);
  });

  test('adds editor items and llms.txt when configured', () => {
    open({
      ai: { mcpServer: MCP_SERVER, llmsTxtUrl: LLMS_TXT_URL },
    });
    expect(itemLabels()).toEqual([
      'Add to Cursor',
      'Add to VS Code',
      'Add to other AI tools (MCP)',
      OPEN_CHATGPT,
      OPEN_CLAUDE,
      VIEW,
      COPY,
      DOWNLOAD,
      'Open llms.txt',
    ]);
  });

  test('uses the configured label and chats', () => {
    render(
      <ConfigContext.Provider
        value={{ ai: { label: 'Use with AI', chatProviders: ['claude'] } }}
      >
        <SpecificationContext.Provider value={parsed}>
          <AskAiMenu />
        </SpecificationContext.Provider>
      </ConfigContext.Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Use with AI' }));
    expect(itemLabels()).not.toContain(OPEN_CHATGPT);
    expect(itemLabels()).toContain(OPEN_CLAUDE);
  });

  test('copies the Markdown of the document, following the config', async () => {
    const writeText = mockClipboard();
    const config: ConfigInterface = { show: { schemas: false } };
    open(config);

    fireEvent.click(screen.getByRole('menuitem', { name: COPY }));

    await waitFor(() => expect(screen.getByText(STATUS.copied)).toBeDefined());
    expect(writeText).toHaveBeenCalledWith(
      documentToMarkdown(parsed, { config }),
    );
    expect(writeText.mock.calls[0][0]).not.toContain('## Schemas');
  });

  test('says so when copying fails', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: jest.fn().mockRejectedValue(new Error('no')) },
      configurable: true,
    });
    Object.defineProperty(document, 'execCommand', {
      value: jest.fn().mockReturnValue(false),
      configurable: true,
    });
    open();

    fireEvent.click(screen.getByRole('menuitem', { name: COPY }));

    await waitFor(() =>
      expect(screen.getByText(STATUS.copyFailed)).toBeDefined(),
    );
  });

  test('asks the chat to read the hosted Markdown when there is a URL', () => {
    const writeText = mockClipboard();
    open({ ai: { markdownUrl: 'https://example.com/llms-full.txt' } });

    const chat = screen.getByRole('menuitem', { name: OPEN_CLAUDE });
    expect(chat.getAttribute('href')).toMatch(/^https:\/\/claude\.ai\/new\?q=/);
    expect(promptOf(chat)).toContain('Read https://example.com/llms-full.txt');

    fireEvent.click(chat);
    expect(writeText).not.toHaveBeenCalled();
  });

  test('falls back to llms.txt for the chat prompt', () => {
    open({ ai: { llmsTxtUrl: LLMS_TXT_URL } });
    const chat = screen.getByRole('menuitem', { name: OPEN_CHATGPT });
    expect(promptOf(chat)).toContain('Read https://example.com/llms.txt');
  });

  test('copies the Markdown for pasting when there is no URL', async () => {
    const writeText = mockClipboard();
    open();

    const chat = screen.getByRole('menuitem', { name: OPEN_CHATGPT });
    expect(promptOf(chat)).toContain("I'm going to paste");
    fireEvent.click(chat);

    expect(writeText).toHaveBeenCalledWith(
      documentToMarkdown(parsed, { config: {} }),
    );
    await waitFor(() =>
      expect(screen.getByText(STATUS.copiedForChat)).toBeDefined(),
    );
  });

  test('links editors to the MCP server and copies config for others', async () => {
    const writeText = mockClipboard();
    open({ ai: { mcpServer: MCP_SERVER } });

    expect(
      screen
        .getByRole('menuitem', { name: 'Add to Cursor' })
        .getAttribute('href'),
    ).toMatch(/^cursor:\/\/anysphere\.cursor-deeplink\/mcp\/install\?/);
    const vscode = screen.getByRole('menuitem', { name: 'Add to VS Code' });
    expect(vscode.getAttribute('href')).toMatch(/^vscode:mcp\/install\?/);
    expect(vscode.getAttribute('target')).toBeNull();

    fireEvent.click(
      screen.getByRole('menuitem', { name: 'Add to other AI tools (MCP)' }),
    );
    await waitFor(() =>
      expect(screen.getByText(STATUS.copiedMcp)).toBeDefined(),
    );
    expect(JSON.parse(writeText.mock.calls[0][0])).toEqual({
      mcpServers: { [MCP_SERVER.name]: { url: MCP_SERVER.url } },
    });
  });

  test('views the hosted Markdown when markdownUrl is set', () => {
    const openWindow = jest.spyOn(window, 'open').mockReturnValue(null);
    const markdownUrl = 'https://example.com/llms-full.txt';
    open({ ai: { markdownUrl } });

    const view = screen.getByRole('menuitem', { name: VIEW });
    expect(view.tagName).toBe('A');
    expect(view.getAttribute('href')).toBe(markdownUrl);
    expect(view.getAttribute('target')).toBe('_blank');
    fireEvent.click(view);
    expect(openWindow).not.toHaveBeenCalled();
  });

  test('does not view llms.txt as the document', () => {
    mockBlobUrls();
    const openWindow = jest.spyOn(window, 'open').mockReturnValue(null);
    open({ ai: { llmsTxtUrl: LLMS_TXT_URL } });

    fireEvent.click(screen.getByRole('menuitem', { name: VIEW }));

    expect(openWindow).toHaveBeenCalledWith('blob:doc', '_blank', 'noopener');
  });

  test('views the Markdown in a temporary tab without markdownUrl', () => {
    mockBlobUrls();
    const openWindow = jest.spyOn(window, 'open').mockReturnValue(null);
    open();

    fireEvent.click(screen.getByRole('menuitem', { name: VIEW }));

    expect(openWindow).toHaveBeenCalledWith('blob:doc', '_blank', 'noopener');
  });

  test('downloads a file named after the document', () => {
    mockBlobUrls();
    const click = jest
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    open();

    fireEvent.click(screen.getByRole('menuitem', { name: DOWNLOAD }));

    const anchor = click.mock.contexts[0] as HTMLAnchorElement;
    expect(anchor.download).toBe('streetlights-mqtt-api-1.0.0.md');
  });

  test('uses the configured file name', () => {
    mockBlobUrls();
    const click = jest
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    open({ markdown: { filename: (doc) => `${doc.info().title()}.md` } });

    fireEvent.click(screen.getByRole('menuitem', { name: DOWNLOAD }));

    const anchor = click.mock.contexts[0] as HTMLAnchorElement;
    expect(anchor.download).toBe('Streetlights MQTT API.md');
  });
});

describe('AsyncApiComponent with askAi', () => {
  test('hides the menu by default', async () => {
    const result = render(<AsyncApiComponent schema={streetlightsMqtt} />);
    await waitFor(() =>
      expect(result.container.querySelector('#introduction')).not.toBeNull(),
    );
    expect(screen.queryByRole('button', { name: TRIGGER })).toBeNull();
  });

  test('shows it when show.askAi is true', async () => {
    const result = render(
      <AsyncApiComponent
        schema={streetlightsMqtt}
        config={{ show: { askAi: true } }}
      />,
    );
    await waitFor(() =>
      expect(result.container.querySelector('#introduction')).not.toBeNull(),
    );
    expect(screen.getByRole('button', { name: TRIGGER })).toBeDefined();
  });
});
