import { MessageV2 } from '@asyncapi/parser';
import { messageToMarkdown } from '../sections/messages';
import { resolveOptions } from '../types';

describe('Primitive Markdown examples', () => {
  test('renders a generated empty-string example', () => {
    const message = new MessageV2({
      name: 'example',
      payload: { type: 'string', enum: [''] },
    });

    const markdown = messageToMarkdown(message, resolveOptions(), 3, true);

    expect(markdown).toContain('```json\n""\n```');
  });

  test('renders an explicit empty-string example', () => {
    const message = new MessageV2({
      name: 'example',
      payload: { type: 'string' },
      examples: [{ payload: '' }],
    });

    const markdown = messageToMarkdown(message, resolveOptions(), 3, true);

    expect(markdown).toContain('```json\n""\n```');
    expect(markdown).not.toContain('This example was generated automatically');
  });
});
