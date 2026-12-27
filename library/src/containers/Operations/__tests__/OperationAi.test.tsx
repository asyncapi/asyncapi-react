/**
 * @jest-environment jsdom
 */

import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AsyncAPIDocumentInterface } from '@asyncapi/parser';

import AsyncApiComponent from '../../..';
import { Operation } from '../Operation';
import { OperationAskAiMenu } from '../OperationAskAiMenu';
import {
  EXAMPLES_STATUS,
  OperationExamples,
  REPLY_NOTE,
} from '../OperationExamples';
import { STATUS } from '../../AsyncApi/askAiItems';
import { ConfigContext, SpecificationContext } from '../../../contexts';
import { PluginContext } from '../../../contexts/usePlugin';
import { ConfigInterface } from '../../../config';
import { Parser } from '../../../helpers';
import { PluginManager } from '../../../helpers/pluginManager';
import { PayloadType, PluginSlot } from '../../../types';
import * as examplesModule from '../../../examples';
import { operationToMarkdown } from '../../../markdown';
import streetlightsKafka from '../../../__tests__/docs/v3/streetlights-kafka.json';
import streetlightsMqtt from '../../../__tests__/docs/v3/streetlights-mqtt.json';
import websocketGemini from '../../../__tests__/docs/v3/websocket-gemini.json';
import websocketRequestReply from '../../../__tests__/docs/v3/websocket-request-reply.json';

jest.mock('use-resize-observer', () => ({
  __esModule: true,
  useResizeObserver: jest.fn().mockImplementation(() => ({
    observe: jest.fn(),
    unobserve: jest.fn(),
    disconnect: jest.fn(),
  })),
}));

const TURN_ON = 'turnOn';
const TRIGGER = 'Ask AI about turnOn';
const OPEN_CHATGPT = 'Open in ChatGPT';
const VIEW = 'View as Markdown';
const COPY_PROMPT = 'Copy agent prompt';
const CODE_SAMPLES = 'Code';
const MARKDOWN_URL = 'https://example.com/docs/llms-full.txt';
const PRODUCER = 'kafka.producer(';
const AGENT_PROMPT = 'Agent prompt';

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

async function parse(document: unknown): Promise<AsyncAPIDocumentInterface> {
  const { asyncapi } = await Parser.parse(document, {});
  return asyncapi!;
}

function operationById(asyncapi: AsyncAPIDocumentInterface, id: string) {
  return asyncapi
    .operations()
    .all()
    .find((op) => op.id() === id)!;
}

function renderWith(
  asyncapi: AsyncAPIDocumentInterface,
  config: ConfigInterface,
  element: React.ReactElement,
) {
  return render(
    <ConfigContext.Provider value={config}>
      <SpecificationContext.Provider value={asyncapi}>
        {element}
      </SpecificationContext.Provider>
    </ConfigContext.Provider>,
  );
}

function promptOf(link: HTMLElement): string | null {
  return new URL(link.getAttribute('href')!).searchParams.get('q');
}

describe('OperationAskAiMenu', () => {
  let kafka: AsyncAPIDocumentInterface;

  beforeAll(async () => {
    kafka = await parse(streetlightsKafka);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  function open(config: ConfigInterface = {}) {
    renderWith(
      kafka,
      config,
      <OperationAskAiMenu
        operation={operationById(kafka, TURN_ON)}
        channelName="lightTurnOn"
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: TRIGGER }));
  }

  test('offers chats, Markdown and the agent prompt, but no MCP', () => {
    open();
    expect(
      screen.getAllByRole('menuitem').map((item) => item.textContent),
    ).toEqual([
      OPEN_CHATGPT,
      'Open in Claude',
      VIEW,
      'Copy as Markdown',
      COPY_PROMPT,
    ]);
  });

  test('without a hosted URL, chats get the operation pasted in', async () => {
    const writeText = mockClipboard();
    open();
    const chat = screen.getByRole('menuitem', { name: OPEN_CHATGPT });
    expect(promptOf(chat)).toContain('"turnOn" operation of');
    expect(promptOf(chat)).toContain('paste');

    fireEvent.click(chat);
    await waitFor(() => expect(writeText).toHaveBeenCalled());
    expect(writeText.mock.calls[0][0]).toBe(
      operationToMarkdown(kafka, operationById(kafka, TURN_ON), {
        config: {},
      }),
    );
  });

  test('links to the operation file next to the hosted Markdown', () => {
    open({ ai: { markdownUrl: MARKDOWN_URL } });
    const fileUrl = 'https://example.com/docs/operations/turnOn.md';
    expect(
      screen.getByRole('menuitem', { name: VIEW }).getAttribute('href'),
    ).toBe(fileUrl);
    expect(
      promptOf(screen.getByRole('menuitem', { name: OPEN_CHATGPT })),
    ).toContain(fileUrl);
  });

  test('copies the agent prompt', async () => {
    const writeText = mockClipboard();
    open();
    fireEvent.click(screen.getByRole('menuitem', { name: COPY_PROMPT }));
    await waitFor(() =>
      expect(screen.getByText(STATUS.copiedPrompt)).toBeDefined(),
    );
    expect(writeText.mock.calls[0][0]).toBe(
      examplesModule.getOperationExamples(kafka, TURN_ON).agentPrompt,
    );
  });
});

describe('OperationExamples', () => {
  let kafka: AsyncAPIDocumentInterface;
  let mqtt: AsyncAPIDocumentInterface;
  let gemini: AsyncAPIDocumentInterface;

  beforeAll(async () => {
    [kafka, mqtt, gemini] = await Promise.all([
      parse(streetlightsKafka),
      parse(streetlightsMqtt),
      parse(websocketGemini),
    ]);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  function show(
    asyncapi: AsyncAPIDocumentInterface,
    id: string,
    config: ConfigInterface = {},
  ) {
    return renderWith(
      asyncapi,
      config,
      <OperationExamples operation={operationById(asyncapi, id)} />,
    );
  }

  function tabNames(): string[] {
    return screen.getAllByRole('tab').map((tab) => tab.textContent ?? '');
  }

  function panelText(): string {
    return screen.getByRole('tabpanel').textContent ?? '';
  }

  test('is collapsed, and generates nothing until opened', () => {
    const spy = jest.spyOn(examplesModule, 'getOperationExamples');
    show(kafka, TURN_ON);
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(spy).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: CODE_SAMPLES }));
    expect(spy).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('tablist')).toBeDefined();
  });

  test('opens by default with expand.operationExamples', () => {
    show(kafka, TURN_ON, { expand: { operationExamples: true } });
    expect(screen.getByRole('tablist')).toBeDefined();
  });

  test('has one tab per language, then the agent prompt', () => {
    show(kafka, TURN_ON, { expand: { operationExamples: true } });
    expect(tabNames()).toEqual([
      'JavaScript',
      'Python',
      'Rust',
      'Go',
      AGENT_PROMPT,
    ]);
    expect(
      screen
        .getByRole('tab', { name: 'JavaScript' })
        .getAttribute('aria-selected'),
    ).toBe('true');
    expect(panelText()).toContain(PRODUCER);
  });

  test('limits languages with examples.languages', () => {
    show(kafka, TURN_ON, {
      expand: { operationExamples: true },
      examples: { languages: ['python'] },
    });
    expect(tabNames()).toEqual(['Python', AGENT_PROMPT]);
  });

  test('moves between tabs with the arrow keys', () => {
    show(kafka, TURN_ON, { expand: { operationExamples: true } });
    const first = screen.getByRole('tab', { name: 'JavaScript' });
    fireEvent.keyDown(first, { key: 'ArrowRight' });
    const python = screen.getByRole('tab', { name: 'Python' });
    expect(python.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(python);

    fireEvent.keyDown(python, { key: 'End' });
    expect(document.activeElement).toBe(
      screen.getByRole('tab', { name: AGENT_PROMPT }),
    );
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(first);
  });

  test('copies the code of the open tab', async () => {
    const writeText = mockClipboard();
    show(kafka, TURN_ON, { expand: { operationExamples: true } });
    fireEvent.click(screen.getByRole('button', { name: 'Copy code' }));
    await waitFor(() =>
      expect(screen.getByText(EXAMPLES_STATUS.copied)).toBeDefined(),
    );
    expect(writeText.mock.calls[0][0]).toContain(PRODUCER);
  });

  test('copies the agent prompt from its tab', async () => {
    const writeText = mockClipboard();
    show(kafka, TURN_ON, { expand: { operationExamples: true } });
    fireEvent.click(screen.getByRole('tab', { name: AGENT_PROMPT }));
    fireEvent.click(screen.getByRole('button', { name: 'Copy agent prompt' }));
    await waitFor(() => expect(writeText).toHaveBeenCalled());
    expect(writeText.mock.calls[0][0]).toBe(
      examplesModule.getOperationExamples(kafka, TURN_ON).agentPrompt,
    );
  });

  test('picks a library when a language has several', () => {
    const operation = gemini.operations().all()[0];
    renderWith(
      gemini,
      { expand: { operationExamples: true } },
      <OperationExamples operation={operation} />,
    );
    const library = screen.getByLabelText<HTMLSelectElement>('Library');
    expect(library.value).toBe('ws');
    const before = panelText();

    fireEvent.change(library, { target: { value: 'websocket' } });
    expect(library.value).toBe('websocket');
    expect(panelText()).not.toBe(before);

    fireEvent.click(screen.getByRole('tab', { name: 'Python' }));
    expect(screen.queryByLabelText('Library')).toBeNull();
  });

  test('says when the code does not handle the reply', async () => {
    const requestReply = await parse(websocketRequestReply);
    show(requestReply, 'pingPong', { expand: { operationExamples: true } });
    expect(screen.getByText(REPLY_NOTE)).toBeDefined();
  });

  test('has no reply note for one-way operations', () => {
    show(kafka, TURN_ON, { expand: { operationExamples: true } });
    expect(screen.queryByText(REPLY_NOTE)).toBeNull();
  });

  test('explains when the protocol has no samples yet', () => {
    show(mqtt, TURN_ON, { expand: { operationExamples: true } });
    expect(
      screen.getByText(/Code samples for mqtt aren't available yet/),
    ).toBeDefined();
    expect(tabNames()).toEqual([AGENT_PROMPT]);
    expect(panelText()).toContain('turnOn');
  });

  test('keeps the panel open when rerendered with the same expand.operationExamples value', () => {
    const ariaExpanded = 'aria-expanded';
    const config: ConfigInterface = { expand: { operationExamples: false } };
    const { rerender } = show(kafka, TURN_ON, config);
    const button = screen.getByRole('button', { name: CODE_SAMPLES });
    fireEvent.click(button);
    expect(screen.getByRole('tablist')).toBeDefined();
    expect(button.getAttribute(ariaExpanded)).toBe('true');

    rerender(
      <ConfigContext.Provider value={{ expand: { operationExamples: false } }}>
        <SpecificationContext.Provider value={kafka}>
          <OperationExamples operation={operationById(kafka, TURN_ON)} />
        </SpecificationContext.Provider>
      </ConfigContext.Provider>,
    );
    expect(screen.getByRole('tablist')).toBeDefined();
    expect(button.getAttribute(ariaExpanded)).toBe('true');
  });

  test('updates expanded state when expand.operationExamples changes false -> true -> false', () => {
    const ariaExpanded = 'aria-expanded';
    const renderWithExpand = (operationExamples: boolean) => (
      <ConfigContext.Provider value={{ expand: { operationExamples } }}>
        <SpecificationContext.Provider value={kafka}>
          <OperationExamples operation={operationById(kafka, TURN_ON)} />
        </SpecificationContext.Provider>
      </ConfigContext.Provider>
    );

    const { rerender } = render(renderWithExpand(false));
    const button = screen.getByRole('button', { name: CODE_SAMPLES });
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(button.getAttribute(ariaExpanded)).toBe('false');

    rerender(renderWithExpand(true));
    expect(screen.getByRole('tablist')).toBeDefined();
    expect(button.getAttribute(ariaExpanded)).toBe('true');

    rerender(renderWithExpand(false));
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(button.getAttribute(ariaExpanded)).toBe('false');
  });
});

describe('Operation with AI features', () => {
  test('puts code in the first message only when there are several', async () => {
    const result = render(
      <AsyncApiComponent
        schema={{
          asyncapi: '3.0.0',
          info: { title: 'Two messages', version: '1.0.0' },
          channels: {
            events: {
              address: 'events',
              messages: {
                created: { payload: { type: 'string' } },
                deleted: { payload: { type: 'string' } },
              },
            },
          },
          operations: {
            sendEvent: {
              action: 'send',
              channel: { $ref: '#/channels/events' },
            },
          },
        }}
        config={{ show: { operationExamples: true } }}
      />,
    );
    await waitFor(
      () =>
        expect(result.container.querySelector('#introduction')).not.toBeNull(),
      { timeout: 5000 },
    );
    expect(screen.getAllByRole('button', { name: 'Payload' })).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: CODE_SAMPLES })).toHaveLength(
      1,
    );
  });

  async function renderDocument(
    config: ConfigInterface,
    schema: Record<string, unknown> = streetlightsKafka,
  ) {
    const result = render(
      <AsyncApiComponent schema={schema} config={config} />,
    );
    await waitFor(
      () =>
        expect(result.container.querySelector('#introduction')).not.toBeNull(),
      { timeout: 5000 },
    );
    return result;
  }

  test('can turn both off', async () => {
    await renderDocument({ show: { askAi: false, operationExamples: false } });
    expect(screen.queryByRole('button', { name: TRIGGER })).toBeNull();
    expect(screen.queryAllByRole('button', { name: CODE_SAMPLES })).toEqual([]);
  });

  test('hides the operation menus by default', async () => {
    await renderDocument({});
    expect(screen.queryByRole('button', { name: TRIGGER })).toBeNull();
  });

  test('shows a menu per operation with show.askAi', async () => {
    await renderDocument({ show: { askAi: true } });
    expect(screen.getByRole('button', { name: TRIGGER })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Ask AI' })).toBeDefined();
  });

  test('adds code to the message examples by default', async () => {
    await renderDocument({});
    const buttons = screen.getAllByRole('button', { name: CODE_SAMPLES });
    expect(buttons).toHaveLength(4);
    buttons.forEach((button) => {
      const box = button.closest('.examples');
      expect(box).not.toBeNull();
      expect(box!.textContent).toContain('Payload');
    });
  });

  const zeroMessageSchema = {
    asyncapi: '3.0.0',
    info: { title: 'ZeroMsg', version: '1.0.0' },
    servers: {
      ws: { host: 'ws.example.com', protocol: 'ws' },
    },
    channels: {
      ping: { address: 'ping' },
    },
    operations: {
      sendPing: {
        action: 'send',
        channel: { $ref: '#/channels/ping' },
      },
    },
  };

  test('omits message heading and still renders Code / Agent prompt when an operation has no messages', async () => {
    await renderDocument({}, zeroMessageSchema);

    expect(screen.queryByText(/Accepts the following message/i)).toBeNull();
    const codeButton = screen.getByRole('button', { name: CODE_SAMPLES });
    expect(codeButton.closest('.examples')).not.toBeNull();

    fireEvent.click(codeButton);
    expect(screen.getByRole('tab', { name: AGENT_PROMPT })).toBeDefined();
    expect(screen.getByRole('tabpanel').textContent).toContain('sendPing');
  });

  test('omits Examples panel on message-less operations when operationExamples is disabled', async () => {
    const result = await renderDocument(
      { show: { operationExamples: false } },
      zeroMessageSchema,
    );

    expect(screen.queryByText(/Accepts the following message/i)).toBeNull();
    expect(screen.queryByRole('button', { name: CODE_SAMPLES })).toBeNull();
    expect(result.container.querySelector('.examples')).toBeNull();
  });

  test('keeps operation details and plugin components mounted when toggling operationExamples on message-less operations', async () => {
    const asyncapi = await parse(zeroMessageSchema);
    const operation = operationById(asyncapi, 'sendPing');
    const channel = asyncapi.channels().get('ping')!;
    const onMount = jest.fn<void, []>();
    const onUnmount = jest.fn<void, []>();
    const probeTestId = 'operation-plugin-probe';

    const ProbePluginComponent: React.FC = () => {
      React.useEffect(() => {
        onMount();
        return () => {
          onUnmount();
        };
      }, []);
      return <div data-testid={probeTestId}>probe</div>;
    };

    const pluginManager = new PluginManager({
      schema: zeroMessageSchema,
    });
    await pluginManager.register({
      name: 'operation-probe-plugin',
      version: '1.0.0',
      install: (api) => {
        api.registerComponent(PluginSlot.OPERATION, ProbePluginComponent);
      },
    });

    const renderOperation = (showOperationExamples: boolean) => (
      <ConfigContext.Provider
        value={{ show: { operationExamples: showOperationExamples } }}
      >
        <SpecificationContext.Provider value={asyncapi}>
          <PluginContext.Provider value={pluginManager}>
            <Operation
              type={PayloadType.SEND}
              operation={operation}
              channelName={channel.address()!}
              channel={channel}
            />
          </PluginContext.Provider>
        </SpecificationContext.Provider>
      </ConfigContext.Provider>
    );

    const { rerender } = render(renderOperation(true));
    const initialProbe = screen.getByTestId(probeTestId);
    expect(screen.getByRole('button', { name: CODE_SAMPLES })).toBeDefined();
    expect(onMount).toHaveBeenCalledTimes(1);
    expect(onUnmount).toHaveBeenCalledTimes(0);

    rerender(renderOperation(false));
    expect(screen.queryByRole('button', { name: CODE_SAMPLES })).toBeNull();
    expect(screen.getByTestId(probeTestId)).toBe(initialProbe);
    expect(onMount).toHaveBeenCalledTimes(1);
    expect(onUnmount).toHaveBeenCalledTimes(0);

    rerender(renderOperation(true));
    expect(screen.getByRole('button', { name: CODE_SAMPLES })).toBeDefined();
    expect(screen.getByTestId(probeTestId)).toBe(initialProbe);
    expect(onMount).toHaveBeenCalledTimes(1);
    expect(onUnmount).toHaveBeenCalledTimes(0);
  });
});
