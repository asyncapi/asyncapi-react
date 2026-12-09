import { toPlainDocument } from '../v3Document';

describe('toPlainDocument', () => {
  test('leaves out parser-private annotations', () => {
    expect(
      toPlainDocument({
        asyncapi: '3.0.0',
        'x-parser-spec-parsed': true,
        info: { title: 'T', 'x-custom': 1 },
        payload: { type: 'string', 'x-schema-private-raw-value': 'a' },
      }),
    ).toEqual({
      asyncapi: '3.0.0',
      info: { title: 'T', 'x-custom': 1 },
      payload: { type: 'string' },
    });
  });

  test('turns cycles back into $refs to named component schemas', () => {
    const node: Record<string, unknown> = {
      type: 'object',
      'x-parser-schema-id': 'Tree/Node',
    };
    node.properties = { child: node };
    const plain = toPlainDocument({
      components: { schemas: { 'Tree/Node': node } },
    });

    expect(plain).toEqual({
      components: {
        schemas: {
          'Tree/Node': {
            type: 'object',
            properties: { child: { $ref: '#/components/schemas/Tree~1Node' } },
          },
        },
      },
    });
    expect(() => JSON.stringify(plain)).not.toThrow();
  });

  test('replaces unnamed cycles with an empty schema', () => {
    const node: Record<string, unknown> = { type: 'object' };
    node.properties = { self: node };

    expect(toPlainDocument({ payload: node })).toEqual({
      payload: { type: 'object', properties: { self: {} } },
    });
  });

  test('keeps shared objects shared instead of copying them twice', () => {
    const shared = { type: 'string' };
    const plain = toPlainDocument({ a: shared, b: [shared] }) as {
      a: unknown;
      b: unknown[];
    };

    expect(plain.a).toBe(plain.b[0]);
    expect(plain.a).not.toBe(shared);
  });
});
