import { AsyncAPIDocumentInterface } from '@asyncapi/parser';

import { Parser } from '../../helpers/parser';
import { documentToMarkdown, operationToMarkdown } from '../../markdown';
import {
  generateLlmsFiles,
  generateLlmsTxt,
  joinUrl,
  operationFilePath,
} from '..';
import streetlightsMqtt from '../../__tests__/docs/v3/streetlights-mqtt.json';

const FULL = 'llms-full.txt';

async function parse(document: unknown): Promise<AsyncAPIDocumentInterface> {
  const { asyncapi, error } = await Parser.parse(document, {});
  expect(error).toBeUndefined();
  return asyncapi!;
}

const CHANNEL_A = { $ref: '#/channels/a' };

describe('llms.txt', () => {
  let mqtt: AsyncAPIDocumentInterface;

  beforeAll(async () => {
    mqtt = await parse(streetlightsMqtt);
  });

  test('renders the llmstxt.org structure', () => {
    expect(
      generateLlmsTxt(mqtt, {
        baseUrl: 'https://example.com/docs/',
        sourceUrl: 'https://example.com/asyncapi.json',
      }),
    ).toMatchSnapshot();
  });

  test('starts with the title and a one-line summary', () => {
    const lines = generateLlmsTxt(mqtt).split('\n');
    expect(lines[0]).toBe('# Streetlights MQTT API 1.0.0');
    expect(lines[1]).toBe('');
    expect(lines[2]).toBe(
      '> The Smartylighting Streetlights API allows you to remotely manage the city lights.',
    );
  });

  test('has no headings other than the title and level-2 sections', () => {
    const headings = generateLlmsTxt(mqtt).match(/^#+ .*$/gm);
    expect(headings).toEqual([
      '# Streetlights MQTT API 1.0.0',
      '## Docs',
      '## Operations',
    ]);
  });

  test('uses relative links without a base URL', () => {
    const llmsTxt = generateLlmsTxt(mqtt);
    expect(llmsTxt).toContain(`(${FULL})`);
    expect(llmsTxt).toContain('(operations/turnOn.md)');
  });

  test('builds absolute links from the base URL', () => {
    const llmsTxt = generateLlmsTxt(mqtt, { baseUrl: 'https://example.com/' });
    expect(llmsTxt).toContain(`(https://example.com/${FULL})`);
    expect(llmsTxt).toContain('(https://example.com/operations/turnOn.md)');
  });

  test('lists operations with their summaries', () => {
    expect(generateLlmsTxt(mqtt)).toContain(
      '- [RECEIVE `smartylighting/streetlights/1/0/event/{streetlightId}/lighting/measured` (receiveLightMeasurement)](operations/receiveLightMeasurement.md): Inform about environmental lighting conditions of a particular streetlight.',
    );
  });

  test('leaves out operations when perOperation is false', () => {
    const llmsTxt = generateLlmsTxt(mqtt, { perOperation: false });
    expect(llmsTxt).not.toContain('## Operations');
    expect(llmsTxt).not.toContain('operations/');
  });

  test('only adds the Optional section with a source URL', () => {
    expect(generateLlmsTxt(mqtt)).not.toContain('## Optional');
    expect(
      generateLlmsTxt(mqtt, { sourceUrl: 'https://example.com/asyncapi.yaml' }),
    ).toContain(
      '## Optional\n\n- [AsyncAPI document](https://example.com/asyncapi.yaml)',
    );
  });

  test('falls back to a generated summary', async () => {
    const doc = await parse({
      asyncapi: '3.0.0',
      info: {
        title: 'Bare',
        version: '0.1.0',
        description: '## Only a heading\n\nThen text.',
      },
    });
    expect(generateLlmsTxt(doc)).toContain('> Then text.');

    const noDescription = await parse({
      asyncapi: '3.0.0',
      info: { title: 'Bare', version: '0.1.0' },
    });
    expect(generateLlmsTxt(noDescription)).toContain(
      '> Bare 0.1.0 is an event-driven API described with AsyncAPI 3.0.0.',
    );
  });
});

describe('generateLlmsFiles', () => {
  let mqtt: AsyncAPIDocumentInterface;

  beforeAll(async () => {
    mqtt = await parse(streetlightsMqtt);
  });

  test('returns the index, the full reference and one file per operation', () => {
    const files = generateLlmsFiles(mqtt);
    const operationIds = mqtt
      .operations()
      .all()
      .map((operation) => operation.id());

    expect(Object.keys(files)).toEqual([
      'llms.txt',
      FULL,
      ...operationIds.map((id) => `operations/${id}.md`),
    ]);
    expect(files[FULL]).toBe(documentToMarkdown(mqtt));
    expect(files['operations/turnOn.md']).toBe(
      operationToMarkdown(mqtt, 'turnOn'),
    );
  });

  test('passes Markdown options through', () => {
    const files = generateLlmsFiles(mqtt, {
      config: { show: { schemas: false } },
      perOperation: false,
    });
    expect(Object.keys(files)).toEqual(['llms.txt', FULL]);
    expect(files[FULL]).not.toContain('## Schemas');
  });

  test('makes operation file names safe and unique', async () => {
    const doc = await parse({
      asyncapi: '3.0.0',
      info: { title: 'Names', version: '1.0.0' },
      channels: { a: { address: 'a' } },
      operations: {
        'user/signed up': {
          action: 'send',
          channel: CHANNEL_A,
        },
        'user-signed-up': {
          action: 'send',
          channel: CHANNEL_A,
        },
      },
    });

    expect(Object.keys(generateLlmsFiles(doc))).toEqual([
      'llms.txt',
      FULL,
      'operations/user-signed-up.md',
      'operations/user-signed-up-2.md',
    ]);
  });
});

describe('operation file names', () => {
  test('avoids names Windows reserves and trailing dashes', async () => {
    const doc = await parse({
      asyncapi: '3.0.0',
      info: { title: 'Names', version: '1.0.0' },
      channels: { a: { address: 'a' } },
      operations: {
        CON: { action: 'send', channel: CHANNEL_A },
        'nul.txt': { action: 'send', channel: CHANNEL_A },
        'ends---': { action: 'send', channel: CHANNEL_A },
      },
    });

    expect(Object.keys(generateLlmsFiles(doc)).slice(2)).toEqual([
      'operations/operation-CON.md',
      'operations/operation-nul.txt.md',
      'operations/ends.md',
    ]);
  });

  const v2 = {
    asyncapi: '2.6.0',
    info: { title: 'Accounts', version: '1.0.0' },
    channels: {
      'user/signedup': {
        publish: { message: { payload: { type: 'string' } } },
      },
      'user/deleted': {
        subscribe: {
          operationId: 'onUserDeleted',
          message: { payload: { type: 'string' } },
        },
      },
    },
  };

  test('names 2.x operations without an ID after the action and address', async () => {
    const doc = await parse(v2);
    expect(Object.keys(generateLlmsFiles(doc))).toEqual([
      'llms.txt',
      FULL,
      'operations/receive-user-signedup.md',
      'operations/onUserDeleted.md',
    ]);
  });

  test("does not show the parser's made-up ID in titles", async () => {
    const doc = await parse(v2);
    const files = generateLlmsFiles(doc);
    expect(files['operations/receive-user-signedup.md']).not.toContain(
      '(publish)',
    );
  });

  test('finds the path for an operation model from another call', async () => {
    const doc = await parse(streetlightsMqtt);
    const turnOn = doc
      .channels()
      .all()
      .flatMap((channel) => channel.operations().all())
      .find((op) => op.id() === 'turnOn')!;
    expect(operationFilePath(doc, turnOn)).toBe('operations/turnOn.md');
  });
});

describe('joinUrl', () => {
  test('joins with exactly one slash', () => {
    expect(joinUrl('https://a.dev/docs/', 'llms.txt')).toBe(
      'https://a.dev/docs/llms.txt',
    );
    expect(joinUrl('https://a.dev/docs', 'llms.txt')).toBe(
      'https://a.dev/docs/llms.txt',
    );
    expect(joinUrl(undefined, 'llms.txt')).toBe('llms.txt');
  });
});
