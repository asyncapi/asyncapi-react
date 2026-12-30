/**
 * @jest-environment jsdom
 */

import React from 'react';
import { render } from '@testing-library/react';
import AsyncApiComponent from '@asyncapi/react-component';
import {
  AsyncApiWebComponent,
  AsyncApiWebComponentProps,
} from '../../../web-component/src/AsyncApiWebComponent';

jest.mock(
  '@asyncapi/react-component',
  () => ({
    __esModule: true,
    default: jest.fn(() => null),
  }),
  { virtual: true },
);

jest.mock('web-react-components', () => ({
  register: jest.fn(),
}));

const child = jest.mocked(AsyncApiComponent);
const schemaUrl = 'https://example.com/asyncapi.yaml';

const props: AsyncApiWebComponentProps = {
  schema: {},
  schemaUrl,
  config: { show: { info: true } },
  cssImportPath: 'initial.css',
  schemaFetchOptions: {
    headers: { 'x-test': 'initial' },
  },
};

function latestProps() {
  return child.mock.calls[child.mock.calls.length - 1][0];
}

beforeEach(() => {
  child.mockClear();
  jest.spyOn(Date, 'now').mockReturnValue(1000);
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('applies configuration changes without downloading the same schema again', () => {
  const { rerender } = render(<AsyncApiWebComponent {...props} />);
  const initialSchema = latestProps().schema;

  const config = { show: { info: false } };

  rerender(<AsyncApiWebComponent {...props} config={config} />);

  expect(latestProps().config).toEqual(config);
  expect(latestProps().schema).toBe(initialSchema);
});

test('applies new request options for the same schema URL', () => {
  const { rerender } = render(<AsyncApiWebComponent {...props} />);
  const initialSchema = latestProps().schema;

  const schemaFetchOptions = {
    headers: { 'x-test': 'updated' },
  };

  rerender(
    <AsyncApiWebComponent {...props} schemaFetchOptions={schemaFetchOptions} />,
  );

  expect(latestProps().schema).toMatchObject({
    url: schemaUrl,
    requestOptions: schemaFetchOptions,
  });
  expect(latestProps().schema).not.toBe(initialSchema);
});

test('updates the CSS import path without downloading the schema again', () => {
  const { container, rerender } = render(<AsyncApiWebComponent {...props} />);
  const initialSchema = latestProps().schema;

  const cssImportPath = 'updated.css';

  rerender(<AsyncApiWebComponent {...props} cssImportPath={cssImportPath} />);

  expect(container.querySelector('style')?.textContent).toContain(
    cssImportPath,
  );
  expect(latestProps().schema).toBe(initialSchema);
});

test('preserves duplicate request protection within 25 milliseconds', () => {
  const { rerender } = render(<AsyncApiWebComponent {...props} />);
  const initialSchema = latestProps().schema;

  rerender(<AsyncApiWebComponent {...props} />);

  expect(latestProps().schema).toBe(initialSchema);
});

test('applies a different schema URL immediately', () => {
  const { rerender } = render(<AsyncApiWebComponent {...props} />);

  const nextUrl = 'https://example.com/another.yaml';

  rerender(<AsyncApiWebComponent {...props} schemaUrl={nextUrl} />);

  expect(latestProps().schema).toMatchObject({ url: nextUrl });
});

test('allows refreshing the same schema after the deduplication window', () => {
  const { rerender } = render(<AsyncApiWebComponent {...props} />);
  const initialSchema = latestProps().schema;

  jest.spyOn(Date, 'now').mockReturnValue(1026);

  rerender(<AsyncApiWebComponent {...props} />);

  expect(latestProps().schema).not.toBe(initialSchema);
});

test('allows parser options to change within the deduplication window', () => {
  const { rerender } = render(<AsyncApiWebComponent {...props} />);
  const initialSchema = latestProps().schema;

  const config = {
    ...props.config,
    parserOptions: {},
  };

  rerender(<AsyncApiWebComponent {...props} config={config} />);

  expect(latestProps().config).toBe(config);
  expect(latestProps().schema).not.toBe(initialSchema);
});

test('starts a new deduplication window after changing the URL', () => {
  const { rerender } = render(<AsyncApiWebComponent {...props} />);

  const clock = jest.spyOn(Date, 'now').mockReturnValue(1026);
  const nextUrl = 'https://example.com/fresh.yaml';

  rerender(<AsyncApiWebComponent {...props} schemaUrl={nextUrl} />);
  const nextSchema = latestProps().schema;

  clock.mockReturnValue(1030);

  rerender(<AsyncApiWebComponent {...props} schemaUrl={nextUrl} />);

  expect(latestProps().schema).toBe(nextSchema);
});

test('preserves distinct abort signals in direct schema request options', () => {
  const first = {
    url: schemaUrl,
    requestOptions: {
      signal: new AbortController().signal,
    },
  };

  const second = {
    url: schemaUrl,
    requestOptions: {
      signal: new AbortController().signal,
    },
  };

  const { rerender } = render(
    <AsyncApiWebComponent {...props} schemaUrl="" schema={first} />,
  );

  rerender(<AsyncApiWebComponent {...props} schemaUrl="" schema={second} />);

  expect(latestProps().schema).toBe(second);
});

test('clears request deduplication when switching to an inline document', () => {
  const { rerender } = render(<AsyncApiWebComponent {...props} />);
  const initialSchema = latestProps().schema;

  const document = {
    asyncapi: '3.0.0',
    info: {
      title: 'Inline document',
      version: '1.0.0',
    },
    channels: {},
  };

  rerender(<AsyncApiWebComponent {...props} schemaUrl="" schema={document} />);

  expect(latestProps().schema).toBe(document);

  rerender(<AsyncApiWebComponent {...props} />);

  expect(latestProps().schema).not.toBe(initialSchema);
});
