import React from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { PluginManager } from '../helpers/pluginManager';
import { PluginSlot, SlotContext } from '../types';
import { PLUGIN_EVENT_ERROR } from '../constants';

interface SlotRendererProps {
  context: SlotContext;
  pluginManager?: PluginManager;
}

function getContextResetKeys(context: SlotContext): unknown[] {
  // Parser model wrappers can be recreated while their raw data stays stable.
  if (context.slot === PluginSlot.OPERATION) {
    return [
      context.operation.json<unknown>(),
      context.channel.json<unknown>(),
      context.channelName,
      context.type,
    ];
  }

  return [context.info.json<unknown>()];
}

function getRenderErrorMessage(error: unknown): string {
  try {
    return String(error instanceof Error ? error.message : error);
  } catch {
    // The diagnostic must not break the error boundary's fallback.
    return 'Unknown plugin render error';
  }
}

const SlotRenderer: React.FC<SlotRendererProps> = ({
  context,
  pluginManager,
}) => {
  if (!pluginManager) {
    return null;
  }

  const { slot } = context;
  const components = pluginManager.getComponentRegistrationsForSlot(slot);

  if (components.length === 0) {
    return null;
  }

  const contextResetKeys = getContextResetKeys(context);

  return (
    <div className={`asyncapi-react-plugin-slot-${slot}`} data-slot={slot}>
      {components.map(({ component: Component, pluginName }, index) => (
        <ErrorBoundary
          key={`${slot}-${index}`}
          fallback={<div role="alert">Plugin failed to render.</div>}
          resetKeys={[
            Component,
            pluginName,
            pluginManager,
            context.document,
            ...contextResetKeys,
          ]}
          onError={(error) =>
            pluginManager.emit(PLUGIN_EVENT_ERROR, {
              pluginName,
              message: getRenderErrorMessage(error),
              phase: 'render',
              slot,
              timestamp: new Date().toISOString(),
            })
          }
        >
          <React.Suspense fallback={<div>Loading plugin...</div>}>
            <Component context={context} />
          </React.Suspense>
        </ErrorBoundary>
      ))}
    </div>
  );
};

export { SlotRenderer, getRenderErrorMessage };
