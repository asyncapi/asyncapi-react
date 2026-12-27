import { CommonHelpers } from '../common';
import { Parser } from '../parser';

describe('CommonHelpers', () => {
  describe('.getIdentifier', () => {
    test('should return identifier without config argument', () => {
      const result = CommonHelpers.getIdentifier('test');
      expect(result).toEqual(`test`);
    });

    test('should return identifier with config argument', () => {
      const result = CommonHelpers.getIdentifier('test', {
        schemaID: 'prefix-id',
      });
      expect(result).toEqual(`prefix-id-test`);
    });
  });

  describe('.isAsyncAPIv2', () => {
    test.each([
      ['2.0.0', true],
      ['2.5.0', true],
      ['2.6.0', true],
      ['3.0.0', false],
      ['3.1.0', false],
    ])(
      'returns %s detection as %s for parsed AsyncAPI document',
      async (version, expected) => {
        const channels = version.startsWith('2.')
          ? { 'user/signedup': {} }
          : { userSignedUp: { address: 'user/signedup' } };
        const { asyncapi, error } = await Parser.parse({
          asyncapi: version,
          info: { title: 'Test', version: '1.0.0' },
          channels,
        });
        expect(error).toBeUndefined();
        expect(CommonHelpers.isAsyncAPIv2(asyncapi!)).toBe(expected);
      },
    );
  });
});
