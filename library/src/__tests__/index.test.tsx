/**
 * @jest-environment jsdom
 */

/* eslint-disable sonarjs/no-duplicate-string */

import React from 'react';
import '@testing-library/jest-dom';
import { render, waitFor } from '@testing-library/react';
import AsyncApiComponent, { ExtensionComponentProps } from '..';
import adoaKafka from './docs/v3/adeo-kafka-request-reply.json';
import krakenMessageFilter from './docs/v3/kraken-websocket-request-reply-message-filter-in-reply.json';
import krakenMultipleChannels from './docs/v3/kraken-websocket-request-reply-multiple-channels.json';
import streetlightsKafka from './docs/v3/streetlights-kafka.json';
import streetlightsMqtt from './docs/v3/streetlights-mqtt.json';
import websocketGemini from './docs/v3/websocket-gemini.json';
import { ComponentSlotProps, PluginAPI, PluginSlot } from '../types';

jest.mock('use-resize-observer', () => ({
  __esModule: true,
  useResizeObserver: jest.fn().mockImplementation(() => ({
    observe: jest.fn(),
    unobserve: jest.fn(),
    disconnect: jest.fn(),
  })),
}));
jest.setTimeout(10000);
const RENDER_WAIT_OPTIONS = { timeout: 5000 };

describe('AsyncAPI component', () => {
  describe('should work with v3', () => {
    test('should work with minimal v3', async () => {
      const schema = {
        asyncapi: '3.0.0',
        info: {
          title: 'Kraken Websockets API',
          version: '1.8.0',
          description:
            "WebSockets API offers real-time market data updates. WebSockets is a bidirectional protocol offering fastest real-time data, helping you build real-time applications. The public message types presented below do not require authentication. Private-data messages can be subscribed on a separate authenticated endpoint. \n\n### General Considerations\n\n- TLS with SNI (Server Name Indication) is required in order to establish a Kraken WebSockets API connection. See Cloudflare's [What is SNI?](https://www.cloudflare.com/learning/ssl/what-is-sni/) guide for more details.\n- All messages sent and received via WebSockets are encoded in JSON format\n- All decimal fields (including timestamps) are quoted to preserve precision.\n- Timestamps should not be considered unique and not be considered as aliases for transaction IDs. Also, the granularity of timestamps is not representative of transaction rates.\n- At least one private message should be subscribed to keep the authenticated client connection open.\n- Please use REST API endpoint [AssetPairs](https://www.kraken.com/features/api#get-tradable-pairs) to fetch the list of pairs which can be subscribed via WebSockets API. For example, field 'wsname' gives the supported pairs name which can be used to subscribe.\n- Cloudflare imposes a connection/re-connection rate limit (per IP address) of approximately 150 attempts per rolling 10 minutes. If this is exceeded, the IP is banned for 10 minutes.\n- Recommended reconnection behaviour is to (1) attempt reconnection instantly up to a handful of times if the websocket is dropped randomly during normal operation but (2) after maintenance or extended downtime, attempt to reconnect no more quickly than once every 5 seconds. There is no advantage to reconnecting more rapidly after maintenance during cancel_only mode.\n",
        },
      };
      const result = render(<AsyncApiComponent schema={schema} />);

      await waitFor(() => {
        const intro = result.container.querySelector('#introduction');
        expect(intro).toBeInTheDocument();
        expect(intro?.textContent).toContain('Kraken Websockets API');
      }, RENDER_WAIT_OPTIONS);
    });

    test('and adeo kafka request reply example', async () => {
      const schema = adoaKafka;
      const result = render(<AsyncApiComponent schema={schema} />);

      await waitFor(() => {
        const intro = result.container.querySelector('#introduction');
        expect(intro).toBeInTheDocument();
        expect(intro?.textContent).toContain(adoaKafka.info.title);
      }, RENDER_WAIT_OPTIONS);
    });

    test('and kraken message filtering example', async () => {
      const schema = krakenMessageFilter;
      const result = render(<AsyncApiComponent schema={schema} />);

      await waitFor(() => {
        const intro = result.container.querySelector('#introduction');
        expect(intro).toBeInTheDocument();
        expect(intro?.textContent).toContain(krakenMessageFilter.info.title);
      }, RENDER_WAIT_OPTIONS);
    });

    test('and kraken multiple channels example', async () => {
      const schema = krakenMultipleChannels;
      const result = render(<AsyncApiComponent schema={schema} />);

      await waitFor(() => {
        const intro = result.container.querySelector('#introduction');
        expect(intro).toBeInTheDocument();
        expect(intro?.textContent).toContain(krakenMultipleChannels.info.title);
      }, RENDER_WAIT_OPTIONS);
    });

    test('and streetlight kafka example', async () => {
      const schema = streetlightsKafka;
      const result = render(<AsyncApiComponent schema={schema} />);

      await waitFor(() => {
        const intro = result.container.querySelector('#introduction');
        expect(intro).toBeInTheDocument();
        expect(intro?.textContent).toContain(streetlightsKafka.info.title);
      }, RENDER_WAIT_OPTIONS);
    });

    test('and streetlight mqtt example', async () => {
      const schema = streetlightsMqtt;
      const result = render(<AsyncApiComponent schema={schema} />);

      await waitFor(() => {
        const intro = result.container.querySelector('#introduction');
        expect(intro).toBeInTheDocument();
        expect(intro?.textContent).toContain(streetlightsMqtt.info.title);
      }, RENDER_WAIT_OPTIONS);
    });

    test('and streetlight websocket gemini example', async () => {
      const schema = websocketGemini;
      const result = render(<AsyncApiComponent schema={schema} />);

      await waitFor(() => {
        const intro = result.container.querySelector('#introduction');
        expect(intro).toBeInTheDocument();
        expect(intro?.textContent).toContain(websocketGemini.info.title);
      }, RENDER_WAIT_OPTIONS);
    });
  });
  test('should work with simple v2', async () => {
    const schema = {
      asyncapi: '2.0.0',
      info: {
        title: 'Kraken Websockets API',
        version: '1.8.0',
        description:
          "WebSockets API offers real-time market data updates. WebSockets is a bidirectional protocol offering fastest real-time data, helping you build real-time applications. The public message types presented below do not require authentication. Private-data messages can be subscribed on a separate authenticated endpoint. \n\n### General Considerations\n\n- TLS with SNI (Server Name Indication) is required in order to establish a Kraken WebSockets API connection. See Cloudflare's [What is SNI?](https://www.cloudflare.com/learning/ssl/what-is-sni/) guide for more details.\n- All messages sent and received via WebSockets are encoded in JSON format\n- All decimal fields (including timestamps) are quoted to preserve precision.\n- Timestamps should not be considered unique and not be considered as aliases for transaction IDs. Also, the granularity of timestamps is not representative of transaction rates.\n- At least one private message should be subscribed to keep the authenticated client connection open.\n- Please use REST API endpoint [AssetPairs](https://www.kraken.com/features/api#get-tradable-pairs) to fetch the list of pairs which can be subscribed via WebSockets API. For example, field 'wsname' gives the supported pairs name which can be used to subscribe.\n- Cloudflare imposes a connection/re-connection rate limit (per IP address) of approximately 150 attempts per rolling 10 minutes. If this is exceeded, the IP is banned for 10 minutes.\n- Recommended reconnection behaviour is to (1) attempt reconnection instantly up to a handful of times if the websocket is dropped randomly during normal operation but (2) after maintenance or extended downtime, attempt to reconnect no more quickly than once every 5 seconds. There is no advantage to reconnecting more rapidly after maintenance during cancel_only mode.\n",
      },
      channels: {},
    };
    const result = render(<AsyncApiComponent schema={schema} />);

    await waitFor(() => {
      const intro = result.container.querySelector('#introduction');
      expect(intro).toBeInTheDocument();
      expect(intro?.textContent).toContain('Kraken Websockets API');
    }, RENDER_WAIT_OPTIONS);
  });
  test('should work with complex v2', async () => {
    const schema = {
      asyncapi: '2.0.0',
      info: {
        title: 'Example AsyncAPI',
        version: '0.1.0',
      },
      servers: {
        'example-server': {
          url: 'test.example.org',
          protocol: 'mqtt',
        },
      },
      channels: {
        'example-channel': {
          subscribe: {
            message: {
              payload: {
                type: 'object',
                properties: {
                  exampleField: {
                    type: 'string',
                  },
                  exampleNumber: {
                    type: 'number',
                  },
                  exampleDate: {
                    type: 'string',
                    format: 'date-time',
                  },
                },
              },
            },
          },
        },
      },
    };
    const result = render(<AsyncApiComponent schema={schema} />);

    await waitFor(() => {
      const intro = result.container.querySelector('#introduction');
      expect(intro).toBeInTheDocument();
      expect(intro?.textContent).toContain('Example AsyncAPI');
    }, RENDER_WAIT_OPTIONS);
  });

  test('should work with all options', async () => {
    const schema = {
      asyncapi: '2.0.0',
      info: {
        title: 'Example AsyncAPI',
        version: '0.1.0',
      },
      servers: {
        'example-server': {
          url: 'test.example.org',
          protocol: 'mqtt',
        },
      },
      channels: {
        'example-channel': {
          subscribe: {
            message: {
              payload: {
                type: 'object',
                properties: {
                  exampleField: {
                    type: 'string',
                  },
                  exampleNumber: {
                    type: 'number',
                  },
                  exampleDate: {
                    type: 'string',
                    format: 'date-time',
                  },
                },
              },
            },
          },
        },
      },
    };
    const result = render(
      <AsyncApiComponent
        schema={schema}
        config={{
          show: {
            sidebar: true,
            info: true,
            servers: true,
            operations: true,
            messages: true,
            schemas: true,
            errors: true,
          },
        }}
      />,
    );

    await waitFor(() => {
      const intro = result.container.querySelector('#introduction');
      expect(intro).toBeInTheDocument();
      expect(intro?.textContent).toContain('Example AsyncAPI');
    }, RENDER_WAIT_OPTIONS);
  });

  test('should work with custom extensions', async () => {
    const schema = {
      asyncapi: '2.0.0',
      info: {
        title: 'Example AsyncAPI',
        version: '0.1.0',
      },
      channels: {
        'smartylighting/streetlights/1/0/event/{streetlightId}/lighting/measured':
          {
            subscribe: {
              message: {
                $ref: '#/components/messages/lightMeasured',
              },
            },
          },
      },
      components: {
        messages: {
          lightMeasured: {
            name: 'lightMeasured',
            title: 'Light measured',
            contentType: 'application/json',
            'x-custom-extension': 'Custom extension value',
          },
        },
      },
    };

    const CustomExtension = (props: ExtensionComponentProps) => (
      <div id="custom-extension">{props.propertyValue}</div>
    );

    const result = render(
      <AsyncApiComponent
        schema={schema}
        config={{
          extensions: {
            'x-custom-extension': CustomExtension,
          },
        }}
      />,
    );

    await waitFor(() => {
      expect(
        result.container.querySelector('#introduction'),
      ).toBeInTheDocument();
      const customExt = result.container.querySelector('#custom-extension');
      expect(customExt).toBeInTheDocument();
      expect(customExt?.textContent).toBe('Custom extension value');
    }, RENDER_WAIT_OPTIONS);
  });

  test('should not render introduction for an invalid schema', async () => {
    const result = render(
      <AsyncApiComponent
        schema={{ asyncapi: '3.0.0' }}
        config={{ show: { errors: true } }}
      />,
    );

    await waitFor(() => {
      expect(result.container.textContent).toMatch(/error/i);
      expect(
        result.container.querySelector('#introduction'),
      ).not.toBeInTheDocument();
    }, RENDER_WAIT_OPTIONS);
  });

  test('should work with plugin registration', async () => {
    const TestPluginComponent = () => (
      <div data-testid="plugin-component">Test Plugin Rendered</div>
    );

    const testPlugin = {
      name: 'test-plugin',
      version: '1.0.0',
      install: (api: PluginAPI) => {
        api.registerComponent(PluginSlot.OPERATION, TestPluginComponent);
      },
    };

    const schema = {
      asyncapi: '2.0.0',
      info: {
        title: 'Test API with Plugins',
        version: '1.0.0',
      },
      channels: {
        'test/channel': {
          subscribe: {
            message: {
              payload: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                },
              },
            },
          },
        },
      },
    };

    const result = render(
      <AsyncApiComponent schema={schema} plugins={[testPlugin]} />,
    );

    await waitFor(() => {
      expect(
        result.container.querySelector('#introduction'),
      ).toBeInTheDocument();
      const pluginComponent = result.getByTestId('plugin-component');
      expect(pluginComponent).toBeInTheDocument();
      expect(pluginComponent.textContent).toContain('Test Plugin Rendered');
    }, RENDER_WAIT_OPTIONS);
  });

  test('should uninstall plugins when the component unmounts', async () => {
    const uninstall = jest.fn();
    const TeardownComponent = () => <div data-testid="teardown-slot" />;
    const teardownPlugin = {
      name: 'teardown-plugin',
      version: '1.0.0',
      install: (api: PluginAPI) => {
        api.registerComponent(PluginSlot.OPERATION, TeardownComponent);
      },
      uninstall,
    };

    const schema = {
      asyncapi: '3.0.0',
      info: { title: 'Teardown API', version: '1.0.0' },
      channels: {
        userSignedUp: {
          address: 'user/signedup',
          messages: { UserSignedUp: { payload: { type: 'string' } } },
        },
      },
      operations: {
        onUserSignedUp: {
          action: 'receive',
          channel: { $ref: '#/channels/userSignedUp' },
        },
      },
    };

    const result = render(
      <AsyncApiComponent schema={schema} plugins={[teardownPlugin]} />,
    );

    await waitFor(() => {
      expect(result.getByTestId('teardown-slot')).toBeInTheDocument();
    });

    result.unmount();

    await waitFor(() => {
      expect(uninstall).toHaveBeenCalledTimes(1);
    });
  });

  test('should uninstall a pending plugin removed from the plugins prop', async () => {
    let finishInstall!: () => void;
    const install = jest.fn(
      () =>
        new Promise<void>((resolve) => {
          finishInstall = resolve;
        }),
    );
    const uninstall = jest.fn();
    const pendingPlugin = {
      name: 'pending-plugin',
      version: '1.0.0',
      install,
      uninstall,
    };
    const schema = {
      asyncapi: '3.0.0',
      info: { title: 'Pending Plugin API', version: '1.0.0' },
    };

    const result = render(
      <AsyncApiComponent schema={schema} plugins={[pendingPlugin]} />,
    );
    await waitFor(() => expect(install).toHaveBeenCalledTimes(1));

    result.rerender(<AsyncApiComponent schema={schema} plugins={[]} />);
    finishInstall();

    await waitFor(() => expect(uninstall).toHaveBeenCalledTimes(1));
  });

  test('should pass typed slot context to plugin components', async () => {
    const OperationComponent: React.FC<
      ComponentSlotProps<PluginSlot.OPERATION>
    > = ({ context }) => (
      <div data-testid="operation-slot">
        {[
          context.slot,
          context.document.info().title(),
          context.channelName,
          context.channel.address(),
          context.operation.action(),
          context.type,
        ].join('|')}
      </div>
    );
    const InfoComponent: React.FC<ComponentSlotProps<PluginSlot.INFO>> = ({
      context,
    }) => (
      <div data-testid="info-slot">
        {[context.slot, context.info.title(), context.document.version()].join(
          '|',
        )}
      </div>
    );

    const testPlugin = {
      name: 'context-plugin',
      version: '1.0.0',
      install: (api: PluginAPI) => {
        api.registerComponent(PluginSlot.OPERATION, OperationComponent);
        api.registerComponent(PluginSlot.INFO, InfoComponent);
      },
    };

    const schema = {
      asyncapi: '3.0.0',
      info: { title: 'Context API', version: '1.0.0' },
      channels: {
        userSignedUp: {
          address: 'user/signedup',
          messages: {
            UserSignedUp: { payload: { type: 'string' } },
          },
        },
      },
      operations: {
        onUserSignedUp: {
          action: 'receive',
          channel: { $ref: '#/channels/userSignedUp' },
        },
      },
    };

    const result = render(
      <AsyncApiComponent schema={schema} plugins={[testPlugin]} />,
    );

    await waitFor(() => {
      expect(result.getByTestId('operation-slot').textContent).toBe(
        'operation|Context API|user/signedup|user/signedup|receive|receive',
      );
      expect(result.getByTestId('info-slot').textContent).toBe(
        'info|Context API|3.0.0',
      );
    });
  });
});
