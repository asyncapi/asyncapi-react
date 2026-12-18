/**
 * @jest-environment jsdom
 */

import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import AsyncApiComponent from '..';
import { PluginManager } from '../helpers/pluginManager';
import { AsyncApiPlugin, PluginSlot } from '../types';

jest.mock('use-resize-observer', () => ({
  __esModule: true,
  useResizeObserver: () => ({ ref: jest.fn() }),
}));

jest.setTimeout(15000);

const pluginName = 'dynamic-plugin';
const pluginContent = 'Dynamic plugin content';

const schema = {
  asyncapi: '2.0.0',
  info: {
    title: 'Dynamic Plugin API',
    version: '1.0.0',
  },
  channels: {
    'test/channel': {
      subscribe: {
        message: {
          payload: {
            type: 'string',
          },
        },
      },
    },
  },
};

function createPlugin(slot: PluginSlot): AsyncApiPlugin {
  return {
    name: pluginName,
    version: '1.0.0',
    install(api) {
      api.registerComponent(slot, () => <div>{pluginContent}</div>);
    },
  };
}

test.each([PluginSlot.INFO, PluginSlot.OPERATION])(
  'renders a dynamically registered plugin in the %s slot',
  async (slot) => {
    const onReady = jest.fn<void, [PluginManager]>();

    const result = render(
      <AsyncApiComponent schema={schema} onPluginManagerReady={onReady} />,
    );

    await waitFor(
      () =>
        expect(result.container.querySelector('#introduction')).not.toBeNull(),
      { timeout: 5000 },
    );

    const manager = onReady.mock.calls[0][0];

    expect(screen.queryByText(pluginContent)).toBeNull();

    await act(async () => {
      await manager.register(createPlugin(slot));
    });

    expect(manager.getPlugin(pluginName)).toBeDefined();
    expect(await screen.findByText(pluginContent)).not.toBeNull();
  },
);

test.each([PluginSlot.INFO, PluginSlot.OPERATION])(
  'removes a dynamically unregistered plugin from the %s slot',
  async (slot) => {
    const onReady = jest.fn<void, [PluginManager]>();

    render(
      <AsyncApiComponent
        schema={schema}
        plugins={[createPlugin(slot)]}
        onPluginManagerReady={onReady}
      />,
    );

    expect(await screen.findByText(pluginContent)).not.toBeNull();

    const manager = onReady.mock.calls[0][0];

    await act(async () => {
      await manager.unregister(pluginName);
    });

    expect(manager.getPlugin(pluginName)).toBeUndefined();

    await waitFor(() => {
      expect(screen.queryByText(pluginContent)).toBeNull();
    });
  },
);

test('removes plugin UI before asynchronous uninstall finishes', async () => {
  const onReady = jest.fn<void, [PluginManager]>();
  let finishUninstall!: () => void;

  const plugin: AsyncApiPlugin = {
    ...createPlugin(PluginSlot.INFO),
    uninstall: () =>
      new Promise<void>((resolve) => {
        finishUninstall = resolve;
      }),
  };

  render(
    <AsyncApiComponent
      schema={schema}
      plugins={[plugin]}
      onPluginManagerReady={onReady}
    />,
  );

  expect(await screen.findByText(pluginContent)).not.toBeNull();

  const manager = onReady.mock.calls[0][0];
  let teardown!: Promise<void>;

  act(() => {
    teardown = manager.unregister(pluginName);
  });

  try {
    expect(screen.queryByText(pluginContent)).toBeNull();
  } finally {
    await act(async () => {
      finishUninstall();
      await teardown;
    });
  }
});

test('renders components added after plugin installation', async () => {
  const onReady = jest.fn<void, [PluginManager]>();
  let registerComponent!: () => void;

  const plugin: AsyncApiPlugin = {
    ...createPlugin(PluginSlot.INFO),
    install(api) {
      registerComponent = () => {
        api.registerComponent(PluginSlot.INFO, () => (
          <div>{pluginContent}</div>
        ));
      };
    },
  };

  const result = render(
    <AsyncApiComponent schema={schema} onPluginManagerReady={onReady} />,
  );

  await waitFor(
    () =>
      expect(result.container.querySelector('#introduction')).not.toBeNull(),
    { timeout: 5000 },
  );

  const manager = onReady.mock.calls[0][0];

  await act(async () => {
    await manager.register(plugin);
  });

  expect(screen.queryByText(pluginContent)).toBeNull();

  act(() => {
    registerComponent();
  });

  expect(screen.getByText(pluginContent)).not.toBeNull();
});

test('unsubscribes from plugin manager changes on unmount', async () => {
  const onUnsubscribe = jest.fn();
  const subscribe = jest.spyOn(PluginManager.prototype, 'subscribeToChanges');
  const original = subscribe.getMockImplementation()!;

  subscribe.mockImplementation(function (this: PluginManager, listener) {
    const unsubscribe = original.call(this, listener);

    return () => {
      unsubscribe();
      onUnsubscribe();
    };
  });

  try {
    const { unmount } = render(<AsyncApiComponent schema={schema} />);

    await waitFor(() => {
      expect(subscribe).toHaveBeenCalledTimes(1);
    });

    unmount();

    expect(onUnsubscribe).toHaveBeenCalledTimes(1);
  } finally {
    subscribe.mockRestore();
  }
});
