import { MessageV2, MessageV3 } from '@asyncapi/parser';
import { MessageHelpers } from '../message';

describe.each([
  ['v2', MessageV2],
  ['v3', MessageV3],
] as const)('Primitive payload examples (%s)', (_, Message) => {
  test.each([0, false, '', null])(
    'preserves explicit payload %p',
    (payload) => {
      const result = MessageHelpers.getPayloadExamples(
        new Message({ examples: [{ payload }] }),
      );

      expect(result?.map((example) => example.example)).toEqual([payload]);
    },
  );

  test('preserves mixed payload values and skips missing payloads', () => {
    const result = MessageHelpers.getPayloadExamples(
      new Message({
        examples: [
          { payload: 1 },
          { payload: 0 },
          { headers: { foo: 'bar' } },
          { payload: false },
          { payload: '' },
          { payload: null },
        ],
      }),
    );

    expect(result?.map((example) => example.example)).toEqual([
      1,
      0,
      false,
      '',
      null,
    ]);
  });
});
