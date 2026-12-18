/**
 * @jest-environment jsdom
 */

import React from 'react';
import { render, screen } from '@testing-library/react';
import { ErrorBoundary } from 'react-error-boundary';
import {
  AsyncAPIDocumentInterface,
  ChannelInterface,
  OperationInterface,
} from '@asyncapi/parser';
import { SlotRenderer } from '../PluginSlotRenderer';
import { PluginManager } from '../../helpers/pluginManager';
import {
  ComponentSlotProps,
  OperationSlotContext,
  PayloadType,
  PluginSlot,
} from '../../types';

const pluginFallback = 'Plugin failed to render.';
const documentationTitle = 'API documentation';
const healthyTitle = 'Healthy plugin';

function createContext(): OperationSlotContext {
  return {
    slot: PluginSlot.OPERATION,
    document: {} as AsyncAPIDocumentInterface,
    operation: {
      json: jest.fn().mockReturnValue({}),
    } as unknown as OperationInterface,
    channel: {
      json: jest.fn().mockReturnValue({}),
    } as unknown as ChannelInterface,
    channelName: 'test/channel',
    type: PayloadType.SEND,
  };
}

afterEach(() => {
  jest.restoreAllMocks();
});

test('isolates a failing plugin from documentation and sibling plugins', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
  const manager = new PluginManager({});
  const BrokenPlugin = () => {
    throw new Error('Plugin render failed');
  };
  const HealthyPlugin = () => <div>{healthyTitle}</div>;

  await manager.register({
    name: 'broken',
    version: '1.0.0',
    install(api) {
      api.registerComponent(PluginSlot.OPERATION, BrokenPlugin);
    },
  });
  await manager.register({
    name: 'healthy',
    version: '1.0.0',
    install(api) {
      api.registerComponent(PluginSlot.OPERATION, HealthyPlugin);
    },
  });

  render(
    <ErrorBoundary fallback={<div>Application error</div>}>
      <h1>{documentationTitle}</h1>
      <SlotRenderer context={createContext()} pluginManager={manager} />
    </ErrorBoundary>,
  );

  expect(
    screen.getByRole('heading', { name: documentationTitle }),
  ).not.toBeNull();
  expect(screen.getByText(healthyTitle)).not.toBeNull();
  expect(screen.getByRole('alert').textContent).toBe(pluginFallback);
  expect(screen.queryByText('Application error')).toBeNull();
});

test('retries a failed plugin when the document changes', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
  const manager = new PluginManager({});
  const initialContext = createContext();
  const replacementContext = createContext();
  const recoveredTitle = 'Recovered plugin';
  const RecoverablePlugin = ({
    context,
  }: ComponentSlotProps<PluginSlot.OPERATION>) => {
    if (context.document === initialContext.document) {
      throw new Error('Unsupported document');
    }
    return <div>{recoveredTitle}</div>;
  };

  await manager.register({
    name: 'recoverable',
    version: '1.0.0',
    install(api) {
      api.registerComponent(PluginSlot.OPERATION, RecoverablePlugin);
    },
  });

  const { rerender } = render(
    <SlotRenderer context={initialContext} pluginManager={manager} />,
  );
  expect(screen.getByRole('alert').textContent).toBe(pluginFallback);

  rerender(
    <SlotRenderer context={replacementContext} pluginManager={manager} />,
  );

  expect(screen.getByText(recoveredTitle)).not.toBeNull();
  expect(screen.queryByRole('alert')).toBeNull();
});

test('preserves the loading fallback for a lazy plugin', async () => {
  const manager = new PluginManager({});
  const LoadedPlugin = () => <div>Loaded plugin</div>;
  const LazyPlugin = React.lazy(() =>
    Promise.resolve({ default: LoadedPlugin }),
  );
  await manager.register({
    name: 'lazy',
    version: '1.0.0',
    install(api) {
      api.registerComponent(PluginSlot.OPERATION, LazyPlugin);
    },
  });

  render(<SlotRenderer context={createContext()} pluginManager={manager} />);
  expect(screen.getByText('Loading plugin...')).not.toBeNull();
  expect(await screen.findByText('Loaded plugin')).not.toBeNull();
  expect(screen.queryByRole('alert')).toBeNull();
});
