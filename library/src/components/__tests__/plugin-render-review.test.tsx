/**
 * @jest-environment jsdom
 */

import React from 'react';
import { render, screen } from '@testing-library/react';
import { AsyncAPIDocumentInterface } from '@asyncapi/parser';

import { getRenderErrorMessage, SlotRenderer } from '../PluginSlotRenderer';
import { PluginManager } from '../../helpers/pluginManager';
import { CommonHelpers, Parser } from '../../helpers';
import { PLUGIN_EVENT_ERROR } from '../../constants';
import {
  ComponentSlotProps,
  OperationSlotContext,
  PluginSlot,
  SlotContext,
} from '../../types';
import streetlightsMqtt from '../../__tests__/docs/v3/streetlights-mqtt.json';

const fallback = 'Plugin failed to render.';
const recovered = 'Recovered plugin';
const renderFailureMessage = 'Render failure';
let parsed: AsyncAPIDocumentInterface;

beforeAll(async () => {
  const { asyncapi } = await Parser.parse(streetlightsMqtt, {});
  if (!asyncapi) {
    throw new Error('Failed to parse fixture');
  }
  parsed = asyncapi;
});

beforeEach(() => {
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

function operationContext(index = 0): OperationSlotContext {
  const operation = parsed.operations().all()[index];
  const channel = operation.channels().all()[0];

  return {
    slot: PluginSlot.OPERATION,
    document: parsed,
    operation,
    channel,
    channelName: channel.address() ?? channel.id(),
    type: CommonHelpers.getOperationType(operation),
  };
}

function slotContext(slot: PluginSlot): SlotContext {
  if (slot === PluginSlot.OPERATION) {
    return operationContext();
  }

  return {
    slot: PluginSlot.INFO,
    document: parsed,
    info: parsed.info(),
  };
}

test.each(['operation', 'channel', 'channelName', 'type'] as const)(
  'recovers when %s changes within the same document',
  async (field) => {
    const manager = new PluginManager({});
    const initial = operationContext();
    const next = operationContext(1);
    const updated = { ...initial, [field]: next[field] };

    expect(updated[field]).not.toBe(initial[field]);

    const RecoverablePlugin = ({
      context,
    }: ComponentSlotProps<PluginSlot.OPERATION>) => {
      if (context[field] === initial[field]) {
        throw new Error('Unsupported context');
      }
      return <div>{recovered}</div>;
    };

    await manager.register({
      name: 'recoverable',
      version: '1.0.0',
      install(api) {
        api.registerComponent(PluginSlot.OPERATION, RecoverablePlugin);
      },
    });

    const { rerender } = render(
      <SlotRenderer context={initial} pluginManager={manager} />,
    );

    expect(screen.getByRole('alert').textContent).toBe(fallback);

    rerender(<SlotRenderer context={updated} pluginManager={manager} />);

    expect(screen.getByText(recovered)).not.toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  },
);

test.each([PluginSlot.OPERATION, PluginSlot.INFO])(
  'does not retry a failed plugin on unchanged %s rerenders',
  async (slot) => {
    const manager = new PluginManager({});
    const attempts = jest.fn();
    const onError = jest.fn();
    manager.on(PLUGIN_EVENT_ERROR, onError);

    const BrokenPlugin = () => {
      attempts();
      throw new Error('Still unsupported');
    };

    await manager.register({
      name: 'broken',
      version: '1.0.0',
      install(api) {
        api.registerComponent(slot, BrokenPlugin);
      },
    });

    const { rerender } = render(
      <SlotRenderer context={slotContext(slot)} pluginManager={manager} />,
    );

    const initialAttempts = attempts.mock.calls.length;

    rerender(
      <SlotRenderer context={slotContext(slot)} pluginManager={manager} />,
    );

    expect(screen.getByRole('alert').textContent).toBe(fallback);
    expect(attempts).toHaveBeenCalledTimes(initialAttempts);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith(
      expect.objectContaining({
        phase: 'render',
        slot,
      }),
    );
  },
);

test('reports render failures using the registered plugin names', async () => {
  const manager = new PluginManager({});
  const onError = jest.fn();

  manager.on(PLUGIN_EVENT_ERROR, onError);

  const SharedBrokenComponent = () => {
    throw new Error(renderFailureMessage);
  };

  await manager.register({
    name: 'first-owner',
    version: '1.0.0',
    install(api) {
      api.registerComponent(PluginSlot.OPERATION, SharedBrokenComponent);
    },
  });

  await manager.register({
    name: 'second-owner',
    version: '1.0.0',
    install(api) {
      api.registerComponent(PluginSlot.OPERATION, SharedBrokenComponent);
    },
  });

  render(<SlotRenderer context={operationContext()} pluginManager={manager} />);

  expect(screen.getAllByRole('alert')).toHaveLength(2);
  expect(onError).toHaveBeenCalledTimes(2);
  expect(onError).toHaveBeenCalledWith(
    expect.objectContaining({
      pluginName: 'first-owner',
      message: renderFailureMessage,
    }),
  );
  expect(onError).toHaveBeenCalledWith(
    expect.objectContaining({
      pluginName: 'second-owner',
      message: renderFailureMessage,
    }),
  );
});

test('formats non-Error render failures without throwing', () => {
  const unformattable: unknown = Object.create(null);

  expect(getRenderErrorMessage('Plugin failed')).toBe('Plugin failed');
  expect(getRenderErrorMessage(unformattable)).toBe(
    'Unknown plugin render error',
  );
});
