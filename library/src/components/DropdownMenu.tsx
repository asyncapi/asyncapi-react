import React, { useEffect, useId, useRef, useState } from 'react';

import { ChevronDownIcon } from './icons';

export interface DropdownMenuItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  /** Renders the item as a link. */
  href?: string;
  /** Opens `href` in a new tab. Use for web pages, not for app links. */
  newTab?: boolean;
  /** Runs on selection, before a link is followed. */
  onSelect?: () => void;
}

interface Props {
  label: string;
  icon?: React.ReactNode;
  /** Groups of items, drawn with a divider between groups. */
  sections: DropdownMenuItem[][];
  /** A short message shown next to the trigger, e.g. "Copied". */
  status?: string;
  /** `compact` is a smaller trigger, for use inside content. */
  size?: 'default' | 'compact';
  /**
   * Accessible name of the trigger and menu, when the visible label is not
   * unique on the page, e.g. `Ask AI about turnOn`.
   */
  accessibleLabel?: string;
}

const ITEM_CLASS_NAME =
  'flex items-center w-full px-4 py-2 text-sm text-left text-gray-800 no-underline hover:bg-gray-100 focus:bg-gray-100 focus:outline-none';

export const DropdownMenu: React.FunctionComponent<Props> = ({
  label,
  icon,
  sections,
  status,
  size = 'default',
  accessibleLabel,
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<(HTMLElement | null)[]>([]);
  const initialFocusRef = useRef<'first' | 'last'>('first');
  const menuId = useId();

  const items = sections.flat();
  const visibleSections = sections.filter((section) => section.length > 0);

  const focusItem = (index: number) => {
    const count = items.length;
    if (count === 0) {
      return;
    }
    itemRefs.current[((index % count) + count) % count]?.focus();
  };

  const close = (returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) {
      triggerRef.current?.focus();
    }
  };

  // Focus the first or last item when the menu opens.
  useEffect(() => {
    if (open) {
      focusItem(initialFocusRef.current === 'last' ? items.length - 1 : 0);
      initialFocusRef.current = 'first';
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Close on a click outside the menu.
  useEffect(() => {
    if (!open) {
      return undefined;
    }
    const onPointerDown = (event: MouseEvent) => {
      const root = rootRef.current;
      // In a shadow DOM (the web component), `event.target` is the host
      // element, so check the event's path instead.
      const inside =
        !!root &&
        (event.composedPath().includes(root) ||
          root.contains(event.target as Node));
      if (!inside) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [open]);

  const onTriggerKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      initialFocusRef.current = event.key === 'ArrowUp' ? 'last' : 'first';
      setOpen(true);
    }
  };

  const onMenuKeyDown = (event: React.KeyboardEvent) => {
    // Inside a shadow DOM (the web component), `document.activeElement` is
    // the host element; the shadow root knows the focused item.
    const root = rootRef.current?.getRootNode() as
      | Document
      | ShadowRoot
      | undefined;
    const focused = root?.activeElement ?? document.activeElement;
    const current = itemRefs.current.findIndex((item) => item === focused);
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        focusItem(current + 1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        focusItem(current === -1 ? items.length - 1 : current - 1);
        break;
      case 'Home':
        event.preventDefault();
        focusItem(0);
        break;
      case 'End':
        event.preventDefault();
        focusItem(items.length - 1);
        break;
      case 'Escape':
        event.preventDefault();
        close(true);
        break;
      case 'Tab':
        close(false);
        break;
      default:
    }
  };

  const select = (item: DropdownMenuItem) => {
    item.onSelect?.();
    close(!item.href);
  };

  let index = -1;
  const renderItem = (item: DropdownMenuItem) => {
    index += 1;
    const position = index;
    const setRef = (element: HTMLElement | null) => {
      itemRefs.current[position] = element;
    };
    const content = (
      <>
        {item.icon && (
          <span className="mr-3 text-gray-600 text-base flex-shrink-0">
            {item.icon}
          </span>
        )}
        <span>{item.label}</span>
      </>
    );
    if (item.href) {
      return (
        <a
          key={item.id}
          ref={setRef}
          role="menuitem"
          tabIndex={-1}
          href={item.href}
          className={ITEM_CLASS_NAME}
          {...(item.newTab
            ? { target: '_blank', rel: 'noopener noreferrer' }
            : {})}
          onClick={() => select(item)}
        >
          {content}
        </a>
      );
    }
    return (
      <button
        key={item.id}
        ref={setRef}
        role="menuitem"
        tabIndex={-1}
        type="button"
        className={ITEM_CLASS_NAME}
        onClick={() => select(item)}
      >
        {content}
      </button>
    );
  };

  itemRefs.current.length = items.length;

  return (
    <div ref={rootRef} className="relative inline-block text-left">
      <div className="flex items-center justify-end">
        <span
          aria-live="polite"
          className="mr-3 text-xs text-gray-600"
          data-testid="dropdown-status"
        >
          {status}
        </span>
        <button
          ref={triggerRef}
          type="button"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={open ? menuId : undefined}
          aria-label={accessibleLabel}
          className={`flex items-center text-purple-600 hover:text-purple-700 font-medium rounded px-1 focus:outline-none focus:ring-2 focus:ring-purple-500 ${
            size === 'compact' ? 'text-sm' : 'text-base'
          }`}
          onClick={() => setOpen((prev) => !prev)}
          onKeyDown={onTriggerKeyDown}
        >
          {icon && (
            <span className={size === 'compact' ? 'mr-1' : 'mr-2'}>{icon}</span>
          )}
          <span>{label}</span>
          <ChevronDownIcon
            className={`${size === 'compact' ? 'ml-1' : 'ml-2'} transform transition-transform ${
              open ? 'rotate-180' : ''
            }`}
          />
        </button>
      </div>
      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label={accessibleLabel ?? label}
          className="absolute right-0 z-20 mt-2 w-72 py-2 bg-white border border-gray-200 rounded-lg shadow-lg"
          onKeyDown={onMenuKeyDown}
        >
          {visibleSections.map((section, sectionIndex) => (
            <div
              key={section[0].id}
              role="group"
              className={
                sectionIndex > 0 ? 'mt-2 pt-2 border-t border-gray-200' : ''
              }
            >
              {section.map(renderItem)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
