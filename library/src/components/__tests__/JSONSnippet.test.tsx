/**
 * @jest-environment jsdom
 */

import React from 'react';
import { render } from '@testing-library/react';
import { JSONSnippet } from '../JSONSnippet';

describe('JSONSnippet', () => {
  const cases: [unknown, string][] = [
    [0, '0'],
    [false, 'false'],
    [42, '42'],
    [null, 'null'],
    ['', '""'],
    ['hello', '"hello"'],
    [{ count: 0 }, '{\n  "count": 0\n}'],
    [[false, 0], '[\n  false,\n  0\n]'],
  ];

  test.each(cases)('serializes %p as JSON', (value, expected) => {
    const { container } = render(<JSONSnippet snippet={value} serialize />);
    const code = container.querySelector('pre code');
    expect(code).not.toBeNull();
    expect(code?.textContent?.trim()).toBe(expected);
  });

  test('preserves Markdown strings by default', () => {
    const { container } = render(<JSONSnippet snippet="**hello**" />);
    expect(container.querySelector('strong')?.textContent).toBe('hello');
  });

  test('does not render an undefined snippet', () => {
    const { container } = render(<JSONSnippet snippet={undefined} serialize />);
    expect(container.firstChild).toBeNull();
  });
});
