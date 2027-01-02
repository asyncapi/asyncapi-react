/**
 * @jest-environment jsdom
 */

import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';

import { DropdownMenu, DropdownMenuItem } from '../DropdownMenu';

const TRIGGER = 'Ask AI';

function renderMenu(sections?: DropdownMenuItem[][]) {
  const onFirst = jest.fn();
  const onLast = jest.fn();
  render(
    <div>
      <DropdownMenu
        label={TRIGGER}
        sections={
          sections ?? [
            [{ id: 'first', label: 'First', onSelect: onFirst }],
            [],
            [
              {
                id: 'link',
                label: 'A link',
                href: 'https://example.com/',
                newTab: true,
              },
              { id: 'last', label: 'Last', onSelect: onLast },
            ],
          ]
        }
      />
      <p>Outside</p>
    </div>,
  );
  return {
    onFirst,
    onLast,
    trigger: screen.getByRole('button', { name: TRIGGER }),
  };
}

describe('DropdownMenu', () => {
  test('is closed until the trigger is clicked', () => {
    const { trigger } = renderMenu();
    expect(screen.queryByRole('menu')).toBeNull();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(trigger);

    expect(screen.getByRole('menu')).toBeDefined();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(trigger.getAttribute('aria-controls')).toBe(
      screen.getByRole('menu').id,
    );
  });

  test('focuses the first item when it opens', () => {
    const { trigger } = renderMenu();
    fireEvent.click(trigger);
    expect(document.activeElement).toBe(
      screen.getByRole('menuitem', { name: 'First' }),
    );
  });

  test('draws a divider only between non-empty groups', () => {
    const { trigger } = renderMenu();
    fireEvent.click(trigger);
    const groups = screen.getAllByRole('group');
    expect(groups).toHaveLength(2);
    expect(groups[0].className).not.toContain('border-t');
    expect(groups[1].className).toContain('border-t');
  });

  test('moves focus with the arrow, Home and End keys, wrapping around', () => {
    const { trigger } = renderMenu();
    fireEvent.click(trigger);
    const menu = screen.getByRole('menu');
    const items = screen.getAllByRole('menuitem');

    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(items[1]);
    fireEvent.keyDown(menu, { key: 'End' });
    expect(document.activeElement).toBe(items[2]);
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(items[0]);
    fireEvent.keyDown(menu, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(items[2]);
    fireEvent.keyDown(menu, { key: 'Home' });
    expect(document.activeElement).toBe(items[0]);
  });

  test('opens from the keyboard with the arrow keys', () => {
    const { trigger } = renderMenu();
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    expect(screen.getByRole('menu')).toBeDefined();
    expect(document.activeElement).toBe(
      screen.getByRole('menuitem', { name: 'First' }),
    );
  });

  test('focuses the last item when opened with ArrowUp', () => {
    const { trigger } = renderMenu();
    fireEvent.keyDown(trigger, { key: 'ArrowUp' });
    expect(screen.getByRole('menu')).toBeDefined();
    expect(document.activeElement).toBe(
      screen.getByRole('menuitem', { name: 'Last' }),
    );
  });

  test('focuses the last item on ArrowUp when no menu item is focused', () => {
    const { trigger } = renderMenu();
    fireEvent.click(trigger);
    (document.activeElement as HTMLElement)?.blur();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowUp' });
    expect(document.activeElement).toBe(
      screen.getByRole('menuitem', { name: 'Last' }),
    );
  });

  test('closes on Escape and gives focus back to the trigger', () => {
    const { trigger } = renderMenu();
    fireEvent.click(trigger);
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  test('closes on a click outside', () => {
    const { trigger } = renderMenu();
    fireEvent.click(trigger);
    fireEvent.mouseDown(screen.getByText('Outside'));
    expect(screen.queryByRole('menu')).toBeNull();
  });

  test('stays open on a click inside', () => {
    const { trigger } = renderMenu();
    fireEvent.click(trigger);
    fireEvent.mouseDown(screen.getByRole('menu'));
    expect(screen.getByRole('menu')).toBeDefined();
  });

  test('runs the action of a selected item and closes', () => {
    const { trigger, onLast } = renderMenu();
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Last' }));
    expect(onLast).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  test('renders link items as links that open in a new tab', () => {
    const { trigger } = renderMenu();
    fireEvent.click(trigger);
    const link = screen.getByRole('menuitem', { name: 'A link' });
    expect(link.tagName).toBe('A');
    expect(link.getAttribute('href')).toBe('https://example.com/');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');
  });

  test('keeps items out of the tab order', () => {
    const { trigger } = renderMenu();
    fireEvent.click(trigger);
    screen
      .getAllByRole('menuitem')
      .forEach((item) => expect(item.getAttribute('tabindex')).toBe('-1'));
  });

  describe('inside a shadow DOM', () => {
    function renderInShadowRoot() {
      const host = document.createElement('div');
      document.body.appendChild(host);
      const container = document.createElement('div');
      host.attachShadow({ mode: 'open' }).appendChild(container);
      render(
        <DropdownMenu
          label={TRIGGER}
          sections={[
            [
              { id: 'first', label: 'First' },
              { id: 'second', label: 'Second' },
            ],
          ]}
        />,
        { container },
      );
      const query = (selector: string) => container.querySelector(selector)!;
      const shadowRoot = host.shadowRoot!;
      fireEvent.click(query('button[aria-haspopup="menu"]'));
      return { query, shadowRoot };
    }

    test('stays open on a click inside', () => {
      const { query } = renderInShadowRoot();
      fireEvent.mouseDown(query('[role="menuitem"]'));
      expect(query('[role="menu"]')).not.toBeNull();
    });

    test('moves focus from the focused item', () => {
      const { query, shadowRoot } = renderInShadowRoot();
      const items =
        query('[role="menu"]').querySelectorAll('[role="menuitem"]');
      expect(shadowRoot.activeElement).toBe(items[0]);

      fireEvent.keyDown(items[0], { key: 'ArrowDown' });
      expect(shadowRoot.activeElement).toBe(items[1]);
    });
  });
});
