/**
 * @jest-environment jsdom
 */

import React from 'react';
import { render } from '@testing-library/react';
import { OperationInfo } from '../Operation';
import { ConfigContext, SpecificationContext } from '../../../contexts';
import { CommonHelpers, Parser } from '../../../helpers';

function createV2Spec(version: string) {
  return {
    asyncapi: version,
    info: { title: 'Accounts', version: '1.0.0' },
    channels: {
      'user/signedup': {
        publish: {
          message: { payload: { type: 'string' } },
        },
        subscribe: {
          message: { payload: { type: 'string' } },
        },
      },
    },
  };
}

describe('OperationInfo component', () => {
  test.each(['2.0.0', '2.5.0', '2.6.0'])(
    'renders PUB/SUB badges for AsyncAPI %s operations',
    async (version) => {
      const { asyncapi, error } = await Parser.parse(createV2Spec(version), {});
      expect(error).toBeUndefined();

      const badges = asyncapi!
        .operations()
        .all()
        .map((operation) => {
          const channel = operation.channels().all()[0];
          const type = CommonHelpers.getOperationType(operation);
          const { container } = render(
            <ConfigContext.Provider value={{}}>
              <SpecificationContext.Provider value={asyncapi!}>
                <OperationInfo
                  type={type}
                  operation={operation}
                  channelName={channel.address() ?? channel.id()}
                  channel={channel}
                />
              </SpecificationContext.Provider>
            </ConfigContext.Provider>,
          );
          return container.querySelector('h3 span[title]')?.textContent;
        });

      expect(badges).toEqual(['PUB', 'SUB']);
    },
  );

  test('continues rendering SEND/RECEIVE badges for AsyncAPI 3.0.0 operations', async () => {
    const { asyncapi, error } = await Parser.parse(
      {
        asyncapi: '3.0.0',
        info: { title: 'Accounts', version: '1.0.0' },
        channels: {
          userSignedUp: { address: 'user/signedup' },
        },
        operations: {
          sendEvent: {
            action: 'send',
            channel: { $ref: '#/channels/userSignedUp' },
          },
          receiveEvent: {
            action: 'receive',
            channel: { $ref: '#/channels/userSignedUp' },
          },
        },
      },
      {},
    );
    expect(error).toBeUndefined();

    const badges = asyncapi!
      .operations()
      .all()
      .map((operation) => {
        const channel = operation.channels().all()[0];
        const type = CommonHelpers.getOperationType(operation);
        const { container } = render(
          <ConfigContext.Provider value={{}}>
            <SpecificationContext.Provider value={asyncapi!}>
              <OperationInfo
                type={type}
                operation={operation}
                channelName={channel.address() ?? channel.id()}
                channel={channel}
              />
            </SpecificationContext.Provider>
          </ConfigContext.Provider>,
        );
        return container.querySelector('h3 span[title]')?.textContent;
      });

    expect(badges).toEqual(['SEND', 'RECEIVE']);
  });
});
