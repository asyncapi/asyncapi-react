import { Parser } from '../../helpers/parser';
import { generateLlmsFiles } from '..';
import { AsyncApiParseError, generateLlmsFilesFromSpec } from '../fromSpec';
import streetlightsMqtt from '../../__tests__/docs/v3/streetlights-mqtt.json';

const FULL = 'llms-full.txt';
const BASE_URL = 'https://docs.example.com';
const SPEC_URL = 'https://example.com/asyncapi.yaml';

const yamlSpec = `asyncapi: 3.0.0
info:
  title: Account Service
  version: 1.0.0
  description: Manages user accounts.
channels:
  userSignedUp:
    address: user/signedup
    messages:
      UserSignedUp:
        payload:
          type: object
          properties:
            email:
              type: string
              format: email
operations:
  onUserSignUp:
    action: receive
    channel:
      $ref: '#/channels/userSignedUp'
`;

describe('generateLlmsFilesFromSpec', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('parses YAML text', async () => {
    const files = await generateLlmsFilesFromSpec(yamlSpec);

    expect(Object.keys(files)).toEqual([
      'llms.txt',
      FULL,
      'operations/onUserSignUp.md',
    ]);
    expect(files['llms.txt']).toContain('# Account Service 1.0.0');
    expect(files[FULL]).toContain('| `email` | string |');
  });

  test('gives the same files as parsing first', async () => {
    const { asyncapi } = await Parser.parse(streetlightsMqtt, {});
    const options = { baseUrl: BASE_URL };

    await expect(
      generateLlmsFilesFromSpec(streetlightsMqtt, options),
    ).resolves.toEqual(generateLlmsFiles(asyncapi!, options));
  });

  test('passes llms and Markdown options through', async () => {
    const files = await generateLlmsFilesFromSpec(streetlightsMqtt, {
      baseUrl: BASE_URL,
      perOperation: false,
      config: { show: { schemas: false } },
    });

    expect(Object.keys(files)).toEqual(['llms.txt', FULL]);
    expect(files['llms.txt']).toContain(`(${BASE_URL}/${FULL})`);
    expect(files[FULL]).not.toContain('## Schemas');
  });

  test('fetches the spec from a URL', async () => {
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(yamlSpec, { status: 200 }));

    const files = await generateLlmsFilesFromSpec({
      url: SPEC_URL,
    });

    expect(fetchMock.mock.calls[0][0]).toBe(SPEC_URL);
    expect(files['llms.txt']).toContain('# Account Service 1.0.0');
  });

  test('throws AsyncApiParseError with the validation errors', async () => {
    const invalid = {
      asyncapi: '3.0.0',
      info: { title: 'Broken' },
    };

    const error: unknown = await generateLlmsFilesFromSpec(invalid).catch(
      (e: unknown) => e,
    );

    expect(error).toBeInstanceOf(AsyncApiParseError);
    const parseError = error as AsyncApiParseError;
    expect(parseError.name).toBe('AsyncApiParseError');
    expect(parseError.details.validationErrors?.length).toBeGreaterThan(0);
    expect(parseError.message).toMatch(
      /^There are errors in your Asyncapi document: .*\(at \/info\)/,
    );
  });

  test('keeps the message of a failed fetch', async () => {
    // The parser passes fetch failures through as plain errors.
    jest
      .spyOn(Parser, 'parseFromUrl')
      .mockResolvedValue({ error: new TypeError('fetch failed') as never });

    await expect(generateLlmsFilesFromSpec({ url: SPEC_URL })).rejects.toThrow(
      'fetch failed',
    );
  });

  test('throws AsyncApiParseError for text that is not a spec', async () => {
    await expect(generateLlmsFilesFromSpec('not: [valid')).rejects.toThrow(
      AsyncApiParseError,
    );
  });
});
