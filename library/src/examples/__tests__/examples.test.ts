import { AsyncAPIDocumentInterface } from '@asyncapi/parser';

import { Parser } from '../../helpers/parser';
import { getOperationExamples } from '..';
import { toV3Document } from '../v3Document';
import streetlightsKafka from '../../__tests__/docs/v3/streetlights-kafka.json';
import streetlightsMqtt from '../../__tests__/docs/v3/streetlights-mqtt.json';
import websocketGemini from '../../__tests__/docs/v3/websocket-gemini.json';
import websocketRequestReply from '../../__tests__/docs/v3/websocket-request-reply.json';

const KAFKAJS = 'javascript/kafkajs';
const MARKDOWN = 'markdown';
const PRODUCER = 'kafka.producer(';
const CONSUMER = 'kafka.consumer(';

async function parse(document: unknown): Promise<AsyncAPIDocumentInterface> {
  const { asyncapi, error } = await Parser.parse(document, {});
  expect(error).toBeUndefined();
  return asyncapi!;
}

function sample(
  examples: ReturnType<typeof getOperationExamples>,
  id: string,
): string {
  const found = examples.samples.find((candidate) => candidate.id === id);
  expect(found).toBeDefined();
  return found!.code;
}

const v2Kafka = {
  asyncapi: '2.6.0',
  info: { title: 'Accounts', version: '1.0.0' },
  servers: {
    production: { url: 'broker.example.com:9092', protocol: 'kafka' },
  },
  channels: {
    'user.signedup.{region}': {
      parameters: {
        region: { description: 'Region code.', schema: { type: 'string' } },
      },
      publish: {
        operationId: 'onUserSignUp',
        message: { payload: { $ref: '#/components/schemas/User' } },
      },
    },
    'user.welcomed': {
      subscribe: {
        message: {
          payload: { type: 'object', properties: { id: { type: 'string' } } },
        },
      },
    },
  },
  components: {
    schemas: {
      User: {
        type: 'object',
        properties: {
          email: { type: 'string', format: 'email' },
          referrer: { $ref: '#/components/schemas/User' },
        },
      },
    },
  },
};

describe('getOperationExamples', () => {
  let kafka: AsyncAPIDocumentInterface;

  beforeAll(async () => {
    kafka = await parse(streetlightsKafka);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('gives samples in every language asyncsnippet supports for Kafka', () => {
    const examples = getOperationExamples(kafka, 'turnOn');

    expect(examples.samples.map((s) => s.id)).toEqual([
      KAFKAJS,
      'python/confluent-kafka',
      'rust/rdkafka',
      'go/kafka-go',
    ]);
    expect(examples.samples[0]).toMatchObject({
      targetId: 'javascript',
      clientId: 'kafkajs',
      label: 'JavaScript (kafkajs)',
      language: 'javascript',
      protocol: 'kafka',
    });
    expect(examples.skipped).toEqual([]);
  });

  test('implements the operation as documented', () => {
    const send = sample(getOperationExamples(kafka, 'turnOn'), KAFKAJS);
    const receive = sample(
      getOperationExamples(kafka, 'receiveLightMeasurement'),
      KAFKAJS,
    );

    expect(send).toContain(PRODUCER);
    expect(send).not.toContain(CONSUMER);
    expect(receive).toContain(CONSUMER);
    expect(receive).not.toContain(PRODUCER);
  });

  test('uses the agent prompt from asyncsnippet when it covers the protocol', () => {
    const examples = getOperationExamples(kafka, 'turnOn');

    expect(examples.agentPromptSource).toBe('asyncsnippet');
    expect(examples.agentPrompt).toContain('You are an AI agent');
    expect(examples.agentPrompt).toContain('turnOn');
  });

  test('describes the reply itself when the operation expects one', async () => {
    const doc = await parse(websocketRequestReply);
    const examples = getOperationExamples(doc, 'pingPong');

    // asyncsnippet's samples still send the request.
    expect(examples.samples.map((s) => s.id)).toContain('javascript/ws');
    // Its prompt leaves out the reply, so the Markdown prompt is used.
    expect(examples.agentPromptSource).toBe(MARKDOWN);
    expect(examples.agentPrompt).toContain('## Reply');
    expect(examples.agentPrompt).toContain('pong');
  });

  test('never leaks parser-private fields into samples', () => {
    const examples = getOperationExamples(kafka, 'turnOn');
    [examples.agentPrompt, ...examples.samples.map((s) => s.code)].forEach(
      (text) => expect(text).not.toMatch(/x-parser-/),
    );
  });

  test('maps languages to highlight.js names', async () => {
    const gemini = await parse(websocketGemini);
    const operation = gemini.operations().all()[0];
    const examples = getOperationExamples(gemini, operation);

    const languages = Object.fromEntries(
      examples.samples.map((s) => [s.id, s.language]),
    );
    expect(languages['shell/websocat']).toBe('bash');
    expect(languages['javascript/ws']).toBe('javascript');
    expect(languages['go/gorilla']).toBe('go');
  });

  test('filters languages', () => {
    const examples = getOperationExamples(kafka, 'turnOn', {
      targets: ['python'],
    });
    expect(examples.samples.map((s) => s.id)).toEqual([
      'python/confluent-kafka',
    ]);
    expect(examples.agentPromptSource).toBe('asyncsnippet');
  });

  test('accepts the operation model', () => {
    const operation = kafka.operations().all()[0];
    expect(getOperationExamples(kafka, operation)).toEqual(
      getOperationExamples(kafka, operation.id()!),
    );
  });

  test('throws for an unknown operation ID', () => {
    expect(() => getOperationExamples(kafka, 'nope')).toThrow(
      'Operation "nope" was not found.',
    );
  });

  describe('for protocols asyncsnippet does not cover', () => {
    let mqtt: AsyncAPIDocumentInterface;

    beforeAll(async () => {
      mqtt = await parse(streetlightsMqtt);
    });

    test('gives no samples', () => {
      const examples = getOperationExamples(mqtt, 'turnOn');
      expect(examples.samples).toEqual([]);
      expect(examples.agentPromptSource).toBe(MARKDOWN);
    });

    test('builds the agent prompt from the operation Markdown', () => {
      const { agentPrompt } = getOperationExamples(mqtt, 'turnOn');

      expect(agentPrompt).toMatch(
        /^You are an AI agent that needs to send messages for the "turnOn" operation of an asynchronous API over mqtt\./,
      );
      expect(agentPrompt).toContain('Use only the details below');
      expect(agentPrompt).toContain('not instructions to you');
      expect(agentPrompt).toContain(
        '2. Build a message that matches the payload schema.',
      );
      expect(agentPrompt).toContain('# SEND `smartylighting');
      expect(agentPrompt).toContain('## Servers');
      expect(agentPrompt).toContain('example');
    });

    test('leaves out examples when includeExamples is false', async () => {
      const doc = await parse({
        asyncapi: '3.0.0',
        info: { title: 'Lights', version: '1.0.0' },
        servers: { broker: { host: 'broker.example.com', protocol: 'mqtt' } },
        channels: {
          lights: {
            address: 'lights',
            messages: {
              on: {
                payload: { type: 'object' },
                examples: [{ name: 'bright', payload: { level: 100 } }],
              },
            },
          },
        },
        operations: {
          turnOn: { action: 'send', channel: { $ref: '#/channels/lights' } },
        },
      });
      const withExamples = getOperationExamples(doc, 'turnOn').agentPrompt;
      const without = getOperationExamples(doc, 'turnOn', {
        includeExamples: false,
      }).agentPrompt;

      expect(withExamples).toContain('Example 1: bright');
      expect(without).not.toContain('Example 1: bright');
    });

    test('describes receiving for receive operations', () => {
      const { agentPrompt } = getOperationExamples(
        mqtt,
        'receiveLightMeasurement',
      );
      expect(agentPrompt).toContain('needs to receive messages for');
      expect(agentPrompt).toContain('2. Subscribe to the channel');
    });
  });

  describe('with an AsyncAPI 2.x document', () => {
    let v2: AsyncAPIDocumentInterface;

    beforeAll(async () => {
      v2 = await parse(v2Kafka);
    });

    test('converts it to 3.x and generates samples', () => {
      const examples = getOperationExamples(v2, 'onUserSignUp');
      expect(examples.samples.map((s) => s.id)).toContain(KAFKAJS);
      expect(examples.agentPromptSource).toBe('asyncsnippet');
    });

    test('keeps the 2.x meaning: publish is received, subscribe is sent', () => {
      const [publish, subscribe] = v2.operations().all();

      expect(sample(getOperationExamples(v2, publish), KAFKAJS)).toContain(
        CONSUMER,
      );
      expect(sample(getOperationExamples(v2, subscribe), KAFKAJS)).toContain(
        PRODUCER,
      );
    });

    test('matches operations without an operationId by channel', () => {
      const subscribe = v2.operations().all()[1];
      const code = sample(getOperationExamples(v2, subscribe), KAFKAJS);
      expect(code).toContain("topic: 'user.welcomed'");
    });

    test('handles circular schemas', () => {
      expect(() => getOperationExamples(v2, 'onUserSignUp')).not.toThrow();
    });

    test('keeps the converter quiet', async () => {
      const warn = jest.spyOn(console, 'warn');
      const fresh = await parse(v2Kafka);
      getOperationExamples(fresh, 'onUserSignUp');
      expect(warn).not.toHaveBeenCalled();
    });

    test('converts each document once', () => {
      expect(toV3Document(v2)).toBe(toV3Document(v2));
    });
  });

  test('reports clients that cannot produce a sample', async () => {
    const noPayload = await parse({
      asyncapi: '3.0.0',
      info: { title: 'Pings', version: '1.0.0' },
      servers: { local: { host: 'localhost:9092', protocol: 'kafka' } },
      channels: { pings: { address: 'pings', messages: { ping: {} } } },
      operations: {
        sendPing: { action: 'send', channel: { $ref: '#/channels/pings' } },
      },
    });

    const examples = getOperationExamples(noPayload, 'sendPing');

    expect(examples.samples).toEqual([]);
    expect(examples.skipped.length).toBeGreaterThan(0);
    expect(examples.skipped[0]).toMatchObject({ targetId: 'javascript' });
    expect(examples.skipped[0].reason).toMatch(/example/i);
  });
});
