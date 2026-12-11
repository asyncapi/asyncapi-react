/**
 * @jest-environment jsdom
 */

import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { Parser as AsyncapiParser } from '@asyncapi/parser';
import AsyncApiComponent from '../containers/AsyncApi/AsyncApi';
import { Parser, SpecificationHelpers } from '../helpers';
import { ParserReturn } from '../types';

jest.mock('use-resize-observer', () => ({
  __esModule: true,
  useResizeObserver: () => ({ ref: jest.fn() }),
}));

function deferred() {
  let resolve!: (value: ParserReturn) => void;
  const promise = new Promise<ParserReturn>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

afterEach(() => {
  jest.restoreAllMocks();
});

test('ignores an older remote parsing result after the latest result commits', async () => {
  jest
    .spyOn(SpecificationHelpers, 'retrieveParsedSpec')
    .mockReturnValue(undefined);
  const older = deferred();
  const newer = deferred();
  jest
    .spyOn(Parser, 'parseFromUrl')
    .mockReturnValueOnce(older.promise)
    .mockReturnValueOnce(newer.promise);

  const view = render(
    <AsyncApiComponent schema={{ url: 'https://example.com/a' }} />,
  );
  view.rerender(
    <AsyncApiComponent schema={{ url: 'https://example.com/b' }} />,
  );

  await act(async () => {
    newer.resolve({ error: { type: 'test', title: 'latest error' } });
    await newer.promise;
  });
  expect(screen.getByText(/latest error/)).not.toBeNull();

  await act(async () => {
    older.resolve({ error: { type: 'test', title: 'outdated error' } });
    await older.promise;
  });
  expect(screen.getByText(/latest error/)).not.toBeNull();
  expect(screen.queryByText(/outdated error/)).toBeNull();
});

const sources = ['url', 'string'] as const;
type Source = (typeof sources)[number];

const olderTitle = 'Older document';
const latestTitle = 'Latest document';
const previousError = { type: 'test', title: 'previous validation error' };
const staleError = { type: 'test', title: 'stale parse error' };

async function createDocument(title: string) {
  const parser = new AsyncapiParser();

  const { document, diagnostics } = await parser.parse({
    asyncapi: '2.6.0',
    info: { title, version: '1.0.0' },
    channels: {},
  });

  if (!document) {
    throw new Error(
      `Failed to create test document: ${JSON.stringify(diagnostics)}`,
    );
  }

  return document;
}

function schemaFor(source: Source, title: string) {
  return source === 'url'
    ? { url: `https://example.com/${encodeURIComponent(title)}` }
    : `asyncapi: '2.6.0'\ninfo:\n  title: ${title}\n  version: '1.0.0'\nchannels: {}`;
}

function mockParser(source: Source) {
  return source === 'url'
    ? jest.spyOn(Parser, 'parseFromUrl')
    : jest.spyOn(Parser, 'parse');
}

async function complete(
  request: ReturnType<typeof deferred>,
  result: ParserReturn,
) {
  await act(async () => {
    request.resolve(result);
    await request.promise;
  });
}

describe.each(sources)('%s parsing', (source) => {
  test.each(['success', 'error'] as const)(
    'ignores an older %s after a newer successful parse',
    async (outcome) => {
      const older = deferred();
      const newer = deferred();
      const parse = mockParser(source);
      parse
        .mockReturnValueOnce(older.promise)
        .mockReturnValueOnce(newer.promise);
      const latestDocument = await createDocument(latestTitle);
      const ref = React.createRef<AsyncApiComponent>();
      const view = render(
        <AsyncApiComponent ref={ref} schema={schemaFor(source, olderTitle)} />,
      );
      view.rerender(
        <AsyncApiComponent ref={ref} schema={schemaFor(source, latestTitle)} />,
      );
      expect(parse).toHaveBeenCalledTimes(2);

      await complete(newer, { asyncapi: latestDocument });
      expect(screen.getByText(/Latest document/)).not.toBeNull();
      expect(ref.current?.state.asyncapi).toBe(latestDocument);
      expect(ref.current?.state.error).toBeUndefined();

      await complete(
        older,
        outcome === 'success'
          ? { asyncapi: await createDocument(olderTitle) }
          : { error: staleError },
      );
      expect(screen.getByText(/Latest document/)).not.toBeNull();
      expect(screen.queryByText(/Older document/)).toBeNull();
      expect(ref.current?.state.asyncapi).toBe(latestDocument);
      expect(ref.current?.state.error).toBeUndefined();
    },
  );

  test.each(['success', 'error'] as const)(
    'keeps a pre-parsed document and clears errors despite a pending %s',
    async (outcome) => {
      const invalid = deferred();
      const pending = deferred();
      const parse = mockParser(source);
      parse
        .mockReturnValueOnce(invalid.promise)
        .mockReturnValueOnce(pending.promise);
      const ref = React.createRef<AsyncApiComponent>();
      const latestDocument = await createDocument(latestTitle);
      const view = render(
        <AsyncApiComponent
          ref={ref}
          schema={schemaFor(source, 'Invalid document')}
        />,
      );
      await complete(invalid, { error: previousError });
      expect(ref.current?.state.error).toEqual(previousError);
      expect(screen.getByText(/previous validation error/)).not.toBeNull();

      view.rerender(
        <AsyncApiComponent ref={ref} schema={schemaFor(source, olderTitle)} />,
      );
      expect(parse).toHaveBeenCalledTimes(2);
      expect(ref.current?.state.error).toEqual(previousError);

      view.rerender(<AsyncApiComponent ref={ref} schema={latestDocument} />);
      expect(screen.getByText(/Latest document/)).not.toBeNull();
      expect(ref.current?.state.asyncapi).toBe(latestDocument);
      expect(ref.current?.state.error).toBeUndefined();
      expect(parse).toHaveBeenCalledTimes(2);

      await complete(
        pending,
        outcome === 'success'
          ? { asyncapi: await createDocument(olderTitle) }
          : { error: staleError },
      );
      // Standalone hides errors when a document is present; inspect state too.
      expect(ref.current?.state.asyncapi).toBe(latestDocument);
      expect(ref.current?.state.error).toBeUndefined();
      expect(screen.getByText(/Latest document/)).not.toBeNull();
      expect(screen.queryByText(/Older document/)).toBeNull();
    },
  );
});
