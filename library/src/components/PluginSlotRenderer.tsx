import React from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { PluginManager } from '../helpers/pluginManager';
import { SlotContext } from '../types';

interface SlotRendererProps {
  context: SlotContext;
  pluginManager?: PluginManager;
}

const SlotRenderer: React.FC<SlotRendererProps> = ({
  context,
  pluginManager,
}) => {
  if (!pluginManager) {
    return null;
  }

  const { slot } = context;
  const components = pluginManager.getComponentsForSlot(slot);

  if (!components || components.length === 0) {
    return null;
  }

  return (
    <div className={`asyncapi-react-plugin-slot-${slot}`} data-slot={slot}>
      {components.map((Component, index) => (
        <ErrorBoundary
          key={`${slot}-${index}`}
          fallback={<div role="alert">Plugin failed to render.</div>}
          resetKeys={[Component, context.document]}
        >
          <React.Suspense fallback={<div>Loading plugin...</div>}>
            <Component context={context} />
          </React.Suspense>
        </ErrorBoundary>
      ))}
    </div>
  );
};

export { SlotRenderer };
