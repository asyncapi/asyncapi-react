import { SchemaV2 } from '@asyncapi/parser';

import { Parser } from '../../helpers/parser';
import { schemaToMarkdown, schemaToRows } from '../schemaToMarkdown';

const schema = (json: ConstructorParameters<typeof SchemaV2>[0]) =>
  new SchemaV2(json);

describe('schemaToRows', () => {
  test('lists nested properties with dotted paths and required flags', () => {
    const rows = schemaToRows(
      schema({
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'string', format: 'uuid', description: 'The ID.' },
          address: {
            type: 'object',
            required: ['city'],
            properties: { city: { type: 'string' } },
          },
        },
      }),
    );

    expect(rows.map((row) => [row.path, row.type, row.required])).toEqual([
      ['id', 'string', true],
      ['address', 'object', false],
      ['address.city', 'string', true],
    ]);
    expect(rows[0].description).toBe('The ID.');
    expect(rows[0].constraints).toContain('format: `uuid`');
  });

  test('describes array items, tuples and additional properties', () => {
    const rows = schemaToRows(
      schema({
        type: 'object',
        properties: {
          tags: { type: 'array', items: { type: 'string' } },
          point: {
            type: 'array',
            items: [{ type: 'number' }, { type: 'number' }],
          },
          labels: { type: 'object', additionalProperties: { type: 'string' } },
        },
      }),
    );

    expect(rows.map((row) => row.path)).toEqual([
      'tags',
      'tags[]',
      'point',
      'point[0]',
      'point[1]',
      'labels',
      'labels.*',
    ]);
  });

  test('describes the contains subschema separately from items', () => {
    const rows = schemaToRows(
      schema({
        type: 'array',
        items: { type: 'string' },
        contains: { const: 'admin' },
      }),
    );

    expect(rows.map((row) => row.path)).toEqual(['[]', '[contains]']);
    expect(rows[1].constraints).toEqual([
      'at least one array item must match this schema',
      'const: `"admin"`',
    ]);
  });

  test('walks nested contains schemas and respects the depth limit', () => {
    const model = schema({
      type: 'object',
      properties: {
        users: {
          type: 'array',
          contains: {
            type: 'object',
            required: ['id'],
            properties: { id: { type: 'string' } },
          },
        },
      },
    });

    const rows = schemaToRows(model);
    expect(rows.map((row) => row.path)).toEqual([
      'users',
      'users[contains]',
      'users[contains].id',
    ]);
    expect(rows[2].required).toBe(true);

    const limited = schemaToRows(model, { depth: 2 });
    expect(limited.map((row) => row.path)).toEqual([
      'users',
      'users[contains]',
    ]);
    expect(limited[1].constraints).toContain('nested fields omitted');
  });

  test('stops at a circular contains subschema', () => {
    const json: Record<string, unknown> = { type: 'array' };
    json.contains = json;

    const rows = schemaToRows(schema(json as never));

    expect(rows.map((row) => row.path)).toEqual(['[contains]']);
    expect(rows[0].type).toContain('[CIRCULAR]');
  });

  test('merges allOf members and numbers oneOf variants', () => {
    const rows = schemaToRows(
      schema({
        allOf: [
          { type: 'object', properties: { a: { type: 'string' } } },
          { type: 'object', properties: { b: { type: 'integer' } } },
        ],
        oneOf: [
          { type: 'object', properties: { c: { type: 'boolean' } } },
          { type: 'string' },
        ],
      }),
    );

    expect(rows.map((row) => row.path)).toEqual([
      'a',
      'b',
      'oneOf[0]',
      'oneOf[0].c',
      'oneOf[1]',
    ]);
  });

  test('marks fields required by another allOf member', () => {
    const rows = schemaToRows(
      schema({
        allOf: [
          { type: 'object', properties: { id: { type: 'string' } } },
          { required: ['id'] },
        ],
      }),
    );

    expect(rows.map((row) => [row.path, row.required])).toEqual([['id', true]]);
  });

  test('keeps constraints of allOf members without fields', () => {
    const rows = schemaToRows(
      schema({
        type: 'object',
        properties: {
          code: { allOf: [{ type: 'string', maxLength: 3 }] },
        },
      }),
    );

    expect(rows[0].constraints.join(' ')).toContain('<= 3 characters');
  });

  test('keeps constraints of nested allOf members', () => {
    const rows = schemaToRows(
      schema({
        type: 'object',
        properties: {
          code: { allOf: [{ allOf: [{ type: 'string', maxLength: 3 }] }] },
        },
      }),
    );

    expect(rows[0].constraints.join(' ')).toContain('<= 3 characters');
  });

  test('shows a false allOf member as never and leaves out true', () => {
    const rows = schemaToRows(
      schema({
        type: 'object',
        properties: { x: { allOf: [false, true, { type: 'string' }] } },
      }),
    );

    expect(rows[0].constraints).toEqual([
      'all of: `never`',
      'all of: `string`',
    ]);
  });

  test('stops at circular allOf members', async () => {
    const { asyncapi } = await Parser.parse(
      {
        asyncapi: '2.6.0',
        info: { title: 'Loop', version: '1.0.0' },
        channels: {
          a: {
            publish: {
              message: { payload: { $ref: '#/components/schemas/Loop' } },
            },
          },
        },
        components: {
          schemas: {
            Loop: {
              type: 'object',
              properties: {
                code: { allOf: [{ $ref: '#/components/schemas/Code' }] },
              },
            },
            Code: {
              maxLength: 3,
              allOf: [{ $ref: '#/components/schemas/Code' }],
            },
          },
        },
      },
      {},
    );
    const payload = asyncapi!.messages().all()[0].payload()!;

    expect(() => schemaToMarkdown(payload)).not.toThrow();
  });

  test('collects constraints', () => {
    const [row] = schemaToRows(
      schema({
        type: 'object',
        properties: {
          level: {
            type: 'integer',
            minimum: 0,
            maximum: 100,
            enum: [10, 20],
            default: 10,
            deprecated: true,
          },
        },
      }),
    );

    expect(row.constraints).toEqual([
      '0 <= value <= 100',
      'one of: `10`, `20`',
      'default: `10`',
      'deprecated',
    ]);
  });

  test('shows where a channel parameter comes from', () => {
    const [row] = schemaToRows(
      schema({
        type: 'object',
        properties: {
          userId: {
            type: 'string',
            'x-schema-private-parameter-location': '$message.payload#/user/id',
          },
        },
      }),
    );

    expect(row.constraints).toEqual(['location: `$message.payload#/user/id`']);
  });

  test('stops at the depth limit and says so', () => {
    const rows = schemaToRows(
      schema({
        type: 'object',
        properties: {
          a: {
            type: 'object',
            properties: {
              b: { type: 'object', properties: { c: { type: 'string' } } },
            },
          },
        },
      }),
      { depth: 2 },
    );

    expect(rows.map((row) => row.path)).toEqual(['a', 'a.b']);
    expect(rows[1].constraints).toContain('nested fields omitted');
  });

  test('marks circular references instead of recursing', async () => {
    const { asyncapi, error } = await Parser.parse({
      asyncapi: '3.0.0',
      info: { title: 'Tree', version: '1.0.0' },
      components: {
        schemas: {
          Node: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              children: {
                type: 'array',
                items: { $ref: '#/components/schemas/Node' },
              },
            },
          },
        },
      },
    });
    expect(error).toBeUndefined();
    const node = asyncapi!.components().schemas().all()[0];

    const rows = schemaToRows(node);

    expect(rows.map((row) => row.path)).toEqual([
      'name',
      'children',
      'children[]',
    ]);
    expect(rows[2].type).toContain('[CIRCULAR]');
  });
});

describe('schemaToMarkdown', () => {
  test('renders the type, description and a field table', () => {
    const markdown = schemaToMarkdown(
      schema({
        type: 'object',
        description: 'A user.',
        properties: { name: { type: 'string', description: 'a | b' } },
      }),
    );

    expect(markdown).toBe(
      [
        '**Type:** `object`',
        '',
        'A user.',
        '',
        '| Field | Type | Required | Description | Constraints |',
        '| --- | --- | --- | --- | --- |',
        '| `name` | string |  | a \\| b |  |',
      ].join('\n'),
    );
  });

  test('escapes pipes in field names', () => {
    const markdown = schemaToMarkdown(
      schema({ type: 'object', properties: { 'a|b': { type: 'string' } } }),
    );

    expect(markdown).toContain('| `a\\|b` | string |');
  });

  test('renders a primitive schema without a table', () => {
    expect(schemaToMarkdown(schema({ type: 'string', maxLength: 5 }))).toBe(
      '**Type:** `string`\n\n**Constraints:** <= 5 characters',
    );
  });

  test('includes the matching item requirement in Markdown', () => {
    const markdown = schemaToMarkdown(
      schema({ type: 'array', contains: { type: 'string' } }),
    );

    expect(markdown).toContain('`[contains]`');
    expect(markdown).toContain(
      'at least one array item must match this schema',
    );
  });

  test.each([
    [true, 'contains: at least one array item is required'],
    [false, 'contains: no array can satisfy this constraint'],
  ] as const)(
    'documents a boolean contains schema (%p)',
    (contains, expected) => {
      const markdown = schemaToMarkdown(
        schema({ type: 'array', contains } as never),
      );

      expect(markdown).toContain(expected);
    },
  );

  test('returns an empty string without a schema', () => {
    expect(schemaToMarkdown(undefined)).toBe('');
  });
});
