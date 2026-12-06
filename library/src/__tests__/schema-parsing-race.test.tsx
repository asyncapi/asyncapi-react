/**
 * @jest-environment jsdom
 */

import React from 'react';
import { act, render, screen } from '@testing-library/react';
import AsyncApiComponent from '../containers/AsyncApi/AsyncApi';
import { Parser, SpecificationHelpers } from '../helpers';
import { ParserReturn } from '../types';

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
