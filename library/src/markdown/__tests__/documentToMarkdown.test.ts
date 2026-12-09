import { AsyncAPIDocumentInterface } from '@asyncapi/parser';

import { Parser } from '../../helpers/parser';
import { documentToMarkdown, operationToMarkdown } from '..';
import streetlightsMqtt from '../../__tests__/docs/v3/streetlights-mqtt.json';
import streetlightsKafka from '../../__tests__/docs/v3/streetlights-kafka.json';
import krakenMultipleChannels from '../../__tests__/docs/v3/kraken-websocket-request-reply-multiple-channels.json';

const TITLE = '# Streetlights MQTT API 1.0.0';
const OPERATIONS = '## Operations';
const MESSAGES = '## Messages';
const SCHEMAS = '## Schemas';
const SERVERS = '## Servers';

async function parse(document: unknown): Promise<AsyncAPIDocumentInterface> {
  const { asyncapi, error } = await Parser.parse(document, {});
  expect(error).toBeUndefined();
  return asyncapi!;
}

const v2Document = {
  asyncapi: '2.6.0',
  info: { title: 'Account Service', version: '1.0.0' },
  servers: {
    production: { url: 'broker.example.com', protocol: 'mqtt' },
  },
  channels: {
    'user/signedup': {
      publish: {
        operationId: 'onUserSignUp',
        message: {
          name: 'UserSignedUp',
          payload: {
            type: 'object',
            properties: { email: { type: 'string', format: 'email' } },
          },
        },
      },
    },
    'user/welcomed': {
      subscribe: {
        operationId: 'sendWelcome',
        message: {
          name: 'UserWelcomed',
          payload: { type: 'string' },
        },
      },
    },
  },
};

describe('documentToMarkdown', () => {
  let mqtt: AsyncAPIDocumentInterface;
  let kraken: AsyncAPIDocumentInterface;

  beforeAll(async () => {
    mqtt = await parse(streetlightsMqtt);
    kraken = await parse(krakenMultipleChannels);
  });

  test('renders the streetlights MQTT document', () => {
    expect(documentToMarkdown(mqtt)).toMatchSnapshot();
  });

  test('renders every section in order without a config', () => {
    const markdown = documentToMarkdown(mqtt);
    const order = [TITLE, SERVERS, OPERATIONS, MESSAGES, SCHEMAS].map(
      (title) => markdown.indexOf(`\n${title}\n`) + 1 || -1,
    );

    expect(markdown.startsWith(`${TITLE}\n`)).toBe(true);
    order.slice(1).forEach((position) => expect(position).toBeGreaterThan(0));
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  test('keeps headings from descriptions below the document title', () => {
    const markdown = documentToMarkdown(mqtt);
    expect(markdown).toContain('\n### Check out its awesome features:\n');
    expect(markdown.match(/^# /gm)).toHaveLength(1);
  });

  test('never leaks parser-private extensions', () => {
    const markdown = documentToMarkdown(kraken);
    expect(markdown).not.toMatch(/x-parser-|x-schema-private-/);
  });

  test('respects the show flags of a config', () => {
    const markdown = documentToMarkdown(mqtt, {
      config: {
        show: { servers: false, messages: false, schemas: false },
      },
    });

    expect(markdown).toContain(OPERATIONS);
    expect(markdown).not.toContain(SERVERS);
    expect(markdown).not.toContain(MESSAGES);
    expect(markdown).not.toContain(SCHEMAS);
  });

  test('keeps the title when info is hidden', () => {
    const markdown = documentToMarkdown(mqtt, {
      config: { show: { info: false } },
    });
    expect(markdown.startsWith(`${TITLE}\n\n## `)).toBe(true);
  });

  test('follows show.messageExamples for the messages section only', () => {
    const withConfig = documentToMarkdown(mqtt, {
      config: { show: { messageExamples: false } },
    });
    const messagesSection = withConfig.slice(
      withConfig.indexOf(`\n${MESSAGES}\n`),
      withConfig.indexOf(`\n${SCHEMAS}\n`),
    );
    const operationsSection = withConfig.slice(
      withConfig.indexOf(`\n${OPERATIONS}\n`),
      withConfig.indexOf(`\n${MESSAGES}\n`),
    );

    expect(messagesSection).not.toContain('Payload example');
    expect(operationsSection).toContain('Payload example');
  });

  test('leaves out examples when includeExamples is false', () => {
    const markdown = documentToMarkdown(mqtt, { includeExamples: false });
    expect(markdown).not.toMatch(/Payload examples?\n/);
  });

  test('uses the config labels for operation headings', () => {
    const markdown = documentToMarkdown(mqtt, {
      config: { sendLabel: 'PUBLISHES', receiveLabel: 'CONSUMES' },
    });
    expect(markdown).toContain('### PUBLISHES `smartylighting');
    expect(markdown).toContain('### CONSUMES `smartylighting');
  });

  test('describes Kafka security settings', async () => {
    const kafka = await parse(streetlightsKafka);
    const markdown = documentToMarkdown(kafka);
    expect(markdown).toContain('security.protocol: `SASL_SSL`');
    expect(markdown).toContain('sasl.mechanism: `SCRAM-SHA-256`');
  });

  test('lists anonymous access as a security option', async () => {
    const doc = await parse({
      ...v2Document,
      servers: {
        production: {
          url: 'broker.example.com',
          protocol: 'mqtt',
          security: [{}, { user: [] }],
        },
      },
      components: {
        securitySchemes: { user: { type: 'userPassword' } },
      },
    });
    const markdown = documentToMarkdown(doc);

    expect(markdown).toContain('Any one of the following options is accepted:');
    expect(markdown).toContain('**Option 1**\n\n- No authentication');
  });

  test('includes the reply channel messages of a request', () => {
    const markdown = documentToMarkdown(kraken);
    const pingPong = markdown.slice(
      markdown.indexOf('### REQUEST `/` (pingPong)'),
      markdown.indexOf('### RECEIVE `/` (heartbeat)'),
    );

    expect(pingPong).toContain(
      'The application sends a request on this channel and waits for a reply.',
    );
    expect(pingPong).toContain('#### Reply');
    expect(pingPong).toContain('##### pong');
  });

  describe('with an AsyncAPI 2.x document', () => {
    let v2: AsyncAPIDocumentInterface;

    beforeAll(async () => {
      v2 = await parse(v2Document);
    });

    test('labels publish and subscribe the 2.x way', () => {
      const markdown = documentToMarkdown(v2);
      expect(markdown).toContain('### PUB `user/signedup` (onUserSignUp)');
      expect(markdown).toContain('### SUB `user/welcomed` (sendWelcome)');
    });

    test('explains what the application does', () => {
      const markdown = documentToMarkdown(v2);
      const publish = markdown.slice(
        markdown.indexOf('### PUB'),
        markdown.indexOf('### SUB'),
      );
      const subscribe = markdown.slice(markdown.indexOf('### SUB'));

      expect(publish).toContain(
        'The application receives this message on this channel.',
      );
      expect(subscribe).toContain(
        'The application sends this message on this channel.',
      );
    });
  });
});

describe('operationToMarkdown', () => {
  let mqtt: AsyncAPIDocumentInterface;

  beforeAll(async () => {
    mqtt = await parse(streetlightsMqtt);
  });

  test('renders one operation as its own document, with its servers', () => {
    const markdown = operationToMarkdown(mqtt, 'turnOn');

    expect(markdown).toMatch(
      /^# SEND `smartylighting\/streetlights\/1\/0\/action\/\{streetlightId\}\/turn\/on` \(turnOn\)\n/,
    );
    expect(markdown).toContain(
      '_Operation from the Streetlights MQTT API 1.0.0 AsyncAPI document._',
    );
    expect(markdown).toContain('## Message');
    expect(markdown).toContain(SERVERS);
    expect(markdown).toContain('- URL: `mqtt://test.mosquitto.org:{port}/`');
    expect(markdown).not.toContain('(receiveLightMeasurement)');
    expect(markdown.match(/^# /gm)).toHaveLength(1);
  });

  test('lists the servers of the reply channel too', async () => {
    const doc = await parse({
      asyncapi: '3.0.0',
      info: { title: 'Split', version: '1.0.0' },
      servers: {
        requests: { host: 'requests.example.com', protocol: 'ws' },
        replies: { host: 'replies.example.com', protocol: 'ws' },
        unrelated: { host: 'other.example.com', protocol: 'ws' },
      },
      channels: {
        ask: {
          address: 'ask',
          servers: [{ $ref: '#/servers/requests' }],
          messages: { question: { payload: { type: 'string' } } },
        },
        answer: {
          address: 'answer',
          servers: [{ $ref: '#/servers/replies' }],
          messages: { answer: { payload: { type: 'string' } } },
        },
      },
      operations: {
        ask: {
          action: 'send',
          channel: { $ref: '#/channels/ask' },
          reply: { channel: { $ref: '#/channels/answer' } },
        },
      },
    });
    const markdown = operationToMarkdown(doc, 'ask');

    expect(markdown).toContain('requests.example.com');
    expect(markdown).toContain('replies.example.com');
    expect(markdown).not.toContain('other.example.com');
  });

  test('accepts the operation model', () => {
    const operation = mqtt.operations().all()[0];
    expect(operationToMarkdown(mqtt, operation)).toBe(
      operationToMarkdown(mqtt, operation.id()!),
    );
  });

  test('throws for an unknown operation ID', () => {
    expect(() => operationToMarkdown(mqtt, 'nope')).toThrow(
      'Operation "nope" was not found.',
    );
  });
});
