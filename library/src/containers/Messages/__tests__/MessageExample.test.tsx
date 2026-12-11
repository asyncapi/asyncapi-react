/**
 * @jest-environment jsdom
 */

import React from 'react';
import { render, screen } from '@testing-library/react';
import { MessageV2 as Message } from '@asyncapi/parser';
import { MessageExample } from '../MessageExample';
import { ConfigContext } from '../../../contexts';
import { defaultConfig } from '../../../config';
import { MessageHelpers } from '../../../helpers/message';

const renderExample = (message: Message) =>
  render(
    <ConfigContext.Provider
      value={{
        ...defaultConfig,
        expand: { ...defaultConfig.expand, messageExamples: true },
      }}
    >
      <MessageExample message={message} />
    </ConfigContext.Provider>,
  );

afterEach(() => {
  jest.restoreAllMocks();
});

describe('MessageExample', () => {
  test('preserves a provided fenced Markdown example', () => {
    const { container } = renderExample(
      new Message({
        payload: { type: 'string' },
        examples: [{ payload: '```json\n{"count": 0}\n```' }],
      }),
    );

    expect(container.querySelector('pre code')?.textContent?.trim()).toBe(
      '{"count": 0}',
    );
  });

  test('does not render a missing generated example or its caption', () => {
    jest
      .spyOn(MessageHelpers, 'generateExampleValue')
      .mockReturnValue(undefined);
    const { container } = renderExample(
      new Message({ payload: { type: 'string' } }),
    );

    expect(container.querySelector('pre code')).toBeNull();
    expect(
      screen.queryByText('This example has been generated automatically.'),
    ).toBeNull();
  });

  test('renders a successfully generated empty string', () => {
    const { container } = renderExample(
      new Message({ payload: { type: 'string', enum: [''] } }),
    );

    expect(container.querySelector('pre code')?.textContent?.trim()).toBe('""');
    expect(
      screen.getByText('This example has been generated automatically.'),
    ).not.toBeNull();
  });
});
