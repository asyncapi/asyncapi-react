/**
 * @jest-environment jsdom
 */

import React from 'react';
import { render } from '@testing-library/react';
import { Sidebar } from '../Sidebar';
import { ConfigContext, SpecificationContext } from '../../../contexts';
import asyncapi from '../../../__tests__/docs/v3/streetlights-kafka.json';
import { Parser } from '../../../helpers';
import { AsyncAPIDocumentInterface } from '@asyncapi/parser';
describe('Sidebar component', () => {
  let parsed: AsyncAPIDocumentInterface;
  beforeAll(async () => {
    const parsedDoc = await Parser.parse(asyncapi, {});
    // eslint-disable-next-line jest/no-standalone-expect
    expect(parsedDoc.error).toBeUndefined();
    // eslint-disable-next-line jest/no-standalone-expect
    expect(parsedDoc.asyncapi).toBeDefined();
    parsed = parsedDoc.asyncapi!;
  });
  // eslint-disable-next-line jest/expect-expect
  test('should render sidebar with showOperations: byDefault', () => {
    render(
      <ConfigContext.Provider
        value={{ sidebar: { showOperations: 'byDefault' } }}
      >
        <SpecificationContext.Provider value={parsed}>
          <Sidebar />
        </SpecificationContext.Provider>
      </ConfigContext.Provider>,
    );
  });
  // eslint-disable-next-line jest/expect-expect
  test('should render sidebar with showOperations: byOperationsTags', () => {
    render(
      <ConfigContext.Provider
        value={{ sidebar: { showOperations: 'byOperationsTags' } }}
      >
        <SpecificationContext.Provider value={parsed}>
          <Sidebar />
        </SpecificationContext.Provider>
      </ConfigContext.Provider>,
    );
  });
  // eslint-disable-next-line jest/expect-expect
  test('should render sidebar with showOperations: bySpecTags', () => {
    render(
      <ConfigContext.Provider
        value={{ sidebar: { showOperations: 'bySpecTags' } }}
      >
        <SpecificationContext.Provider value={parsed}>
          <Sidebar />
        </SpecificationContext.Provider>
      </ConfigContext.Provider>,
    );
  });
  // eslint-disable-next-line jest/expect-expect
  test('should render sidebar with showServers: byDefault', () => {
    render(
      <ConfigContext.Provider value={{ sidebar: { showServers: 'byDefault' } }}>
        <SpecificationContext.Provider value={parsed}>
          <Sidebar />
        </SpecificationContext.Provider>
      </ConfigContext.Provider>,
    );
  });
  // eslint-disable-next-line jest/expect-expect
  test('should render sidebar with showServers: byServersTags', () => {
    render(
      <ConfigContext.Provider
        value={{ sidebar: { showServers: 'byServersTags' } }}
      >
        <SpecificationContext.Provider value={parsed}>
          <Sidebar />
        </SpecificationContext.Provider>
      </ConfigContext.Provider>,
    );
  });
  // eslint-disable-next-line jest/expect-expect
  test('should render sidebar with showServers: bySpecTags', () => {
    render(
      <ConfigContext.Provider
        value={{ sidebar: { showServers: 'bySpecTags' } }}
      >
        <SpecificationContext.Provider value={parsed}>
          <Sidebar />
        </SpecificationContext.Provider>
      </ConfigContext.Provider>,
    );
  });
  // eslint-disable-next-line jest/expect-expect
  test('should render with showOperations: byDefault, showServers: byDefault', () => {
    render(
      <ConfigContext.Provider
        value={{
          sidebar: { showOperations: 'byDefault', showServers: 'byDefault' },
        }}
      >
        <SpecificationContext.Provider value={parsed}>
          <Sidebar />
        </SpecificationContext.Provider>
      </ConfigContext.Provider>,
    );
  });
  test('should render with useChannelAddressAsIdentifier: true', () => {
    const { container } = render(
      <ConfigContext.Provider
        value={{ sidebar: { useChannelAddressAsIdentifier: true } }}
      >
        <SpecificationContext.Provider value={parsed}>
          <Sidebar />
        </SpecificationContext.Provider>
      </ConfigContext.Provider>,
    );
    const operations = container.querySelectorAll('a[href^="#operation-"]');
    const expectedOperationDescriptions = [
      'Inform about environmental lighting conditions of a particular streetlight.', // because the channel has a summary
      'smartylighting.streetlights.1.0.action.{streetlightId}.turn.on',
      'smartylighting.streetlights.1.0.action.{streetlightId}.turn.off',
      'smartylighting.streetlights.1.0.action.{streetlightId}.dim',
    ];
    for (let i = 0; i < operations.length; i++) {
      const description = operations[i].querySelector('span');

      // eslint-disable-next-line jest/no-standalone-expect
      expect(description?.textContent).toBe(expectedOperationDescriptions[i]);
    }
  });

  test.each(['2.0.0', '2.5.0', '2.6.0'])(
    'should render PUB/SUB badges and channel addresses for AsyncAPI %s operations',
    async (version) => {
      const parsedV2 = await Parser.parse(
        {
          asyncapi: version,
          info: { title: 'Accounts', version: '1.0.0' },
          channels: {
            'user/signedup': {
              publish: {
                message: { payload: { type: 'string' } },
              },
            },
            'user/welcomed': {
              subscribe: {
                message: { payload: { type: 'string' } },
              },
            },
          },
        },
        {},
      );
      expect(parsedV2.error).toBeUndefined();

      const { container } = render(
        <ConfigContext.Provider value={{}}>
          <SpecificationContext.Provider value={parsedV2.asyncapi!}>
            <Sidebar />
          </SpecificationContext.Provider>
        </ConfigContext.Provider>,
      );

      const items = Array.from(
        container.querySelectorAll('a[href^="#operation-"]'),
      ).map((link) => ({
        badge: link.querySelector('strong')?.textContent,
        label: link.querySelector('span')?.textContent,
      }));

      expect(items).toEqual([
        { badge: 'PUB', label: 'user/signedup' },
        { badge: 'SUB', label: 'user/welcomed' },
      ]);
    },
  );
});
