/**
 * @jest-environment jsdom
 */

import React, { useEffect } from 'react';
import { act } from '@testing-library/react';
import type { Root } from 'react-dom/client';
import { createHydrate, createRender } from '../standalone-codebase';

interface ProbeProps extends React.Attributes {
  onCleanup: () => void;
  title: string;
}

function LifecycleProbe({ onCleanup, title }: ProbeProps) {
  useEffect(() => () => onCleanup(), [onCleanup]);
  return <div>{title}</div>;
}

const factories = {
  render: createRender<ProbeProps>(LifecycleProbe),
  hydrate: createHydrate<ProbeProps>(LifecycleProbe),
};
const title = 'Documentation';

function mount(
  mode: keyof typeof factories,
  props: ProbeProps,
  container: Element,
) {
  // Keep the regression compatible with the old void-returning API.
  let root: unknown;
  act(() => {
    root = factories[mode](props, container);
  });
  return root as Root | undefined;
}

function unmount(root: Root | undefined) {
  act(() => {
    root?.unmount();
  });
}

test.each(['render', 'hydrate'] as const)(
  '%s returns a root that can unmount the component',
  (mode) => {
    const container = document.createElement('div');
    if (mode === 'hydrate') {
      container.innerHTML = `<div>${title}</div>`;
    }
    const onCleanup = jest.fn();
    const root = mount(mode, { onCleanup, title }, container);
    expect(root).toBeDefined();
    expect(container.textContent).toBe(title);
    expect(onCleanup).not.toHaveBeenCalled();

    unmount(root);
    expect(onCleanup).toHaveBeenCalledTimes(1);
    expect(container.childNodes).toHaveLength(0);
  },
);

test('standalone roots can be unmounted independently', () => {
  const first = document.createElement('div');
  const second = document.createElement('div');
  const firstCleanup = jest.fn();
  const secondCleanup = jest.fn();
  const firstRoot = mount('render', { onCleanup: firstCleanup, title }, first);
  const secondRoot = mount(
    'render',
    { onCleanup: secondCleanup, title },
    second,
  );
  expect(firstRoot).toBeDefined();
  expect(secondRoot).toBeDefined();

  unmount(firstRoot);
  expect(firstCleanup).toHaveBeenCalledTimes(1);
  expect(secondCleanup).not.toHaveBeenCalled();
  expect(second.textContent).toBe(title);

  unmount(secondRoot);
  expect(secondCleanup).toHaveBeenCalledTimes(1);
});

test.each(['render', 'hydrate'] as const)(
  '%s returns undefined when no container exists',
  (mode) => {
    expect(
      factories[mode]({ onCleanup: jest.fn(), title }, null),
    ).toBeUndefined();
  },
);
