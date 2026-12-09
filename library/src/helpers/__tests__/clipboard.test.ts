/**
 * @jest-environment jsdom
 */

import {
  copyToClipboard,
  downloadTextFile,
  openTextInNewTab,
  toFileSlug,
} from '../clipboard';

describe('copyToClipboard', () => {
  const originalClipboard = navigator.clipboard;

  afterEach(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: originalClipboard,
      configurable: true,
    });
    jest.restoreAllMocks();
  });

  function mockClipboard(writeText: jest.Mock) {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
  }

  function mockExecCommand(result: boolean) {
    const execCommand = jest.fn().mockReturnValue(result);
    Object.defineProperty(document, 'execCommand', {
      value: execCommand,
      configurable: true,
    });
    return execCommand;
  }

  test('uses the Clipboard API when available', async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    mockClipboard(writeText);

    await expect(copyToClipboard('# Hello')).resolves.toBe(true);
    expect(writeText).toHaveBeenCalledWith('# Hello');
  });

  test('falls back to a hidden textarea when the Clipboard API fails', async () => {
    mockClipboard(jest.fn().mockRejectedValue(new Error('denied')));
    const execCommand = mockExecCommand(true);

    await expect(copyToClipboard('# Hello')).resolves.toBe(true);
    expect(execCommand).toHaveBeenCalledWith('copy');
    expect(document.querySelector('textarea')).toBeNull();
  });

  test('falls back when there is no Clipboard API', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: undefined,
      configurable: true,
    });
    mockExecCommand(false);

    await expect(copyToClipboard('# Hello')).resolves.toBe(false);
  });
});

describe('downloadTextFile', () => {
  const createObjectURL = Object.getOwnPropertyDescriptor(
    URL,
    'createObjectURL',
  );
  const revokeObjectURL = Object.getOwnPropertyDescriptor(
    URL,
    'revokeObjectURL',
  );

  function setUrlFunction(name: string, value: unknown) {
    Object.defineProperty(URL, name, { value, configurable: true });
  }

  afterEach(() => {
    if (createObjectURL) {
      Object.defineProperty(URL, 'createObjectURL', createObjectURL);
    }
    if (revokeObjectURL) {
      Object.defineProperty(URL, 'revokeObjectURL', revokeObjectURL);
    }
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  test('clicks a temporary link to the file', () => {
    jest.useFakeTimers();
    const create = jest.fn<string, [Blob]>().mockReturnValue('blob:doc');
    const revoke = jest.fn();
    setUrlFunction('createObjectURL', create);
    setUrlFunction('revokeObjectURL', revoke);
    const click = jest
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);

    expect(downloadTextFile('api.md', '# API')).toBe(true);

    const anchor = click.mock.contexts[0] as HTMLAnchorElement;
    expect(anchor.download).toBe('api.md');
    expect(anchor.href).toBe('blob:doc');
    expect(document.querySelector('a[download]')).toBeNull();
    expect(create.mock.calls[0][0].type).toBe('text/markdown;charset=utf-8');

    jest.runAllTimers();
    expect(revoke).toHaveBeenCalledWith('blob:doc');
  });

  test('reports failure when object URLs are not supported', () => {
    setUrlFunction('createObjectURL', undefined);
    expect(downloadTextFile('api.md', '# API')).toBe(false);
  });
});

describe('openTextInNewTab', () => {
  const createObjectURL = Object.getOwnPropertyDescriptor(
    URL,
    'createObjectURL',
  );

  afterEach(() => {
    if (createObjectURL) {
      Object.defineProperty(URL, 'createObjectURL', createObjectURL);
    }
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  test('opens the text as a plain-text blob in a new tab', () => {
    jest.useFakeTimers();
    const create = jest.fn<string, [Blob]>().mockReturnValue('blob:md');
    Object.defineProperty(URL, 'createObjectURL', {
      value: create,
      configurable: true,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      value: jest.fn(),
      configurable: true,
    });
    const open = jest.spyOn(window, 'open').mockReturnValue(null);

    expect(openTextInNewTab('# API')).toBe(true);
    expect(open).toHaveBeenCalledWith('blob:md', '_blank', 'noopener');
    expect(create.mock.calls[0][0].type).toBe('text/plain;charset=utf-8');
  });

  test('reports failure when object URLs are not supported', () => {
    Object.defineProperty(URL, 'createObjectURL', {
      value: undefined,
      configurable: true,
    });
    expect(openTextInNewTab('# API')).toBe(false);
  });
});

describe('toFileSlug', () => {
  test('makes a lowercase, dash-separated name', () => {
    expect(toFileSlug('Streetlights MQTT API 1.0.0')).toBe(
      'streetlights-mqtt-api-1.0.0',
    );
    expect(toFileSlug('Café / Orders: v2!')).toBe('cafe-orders-v2');
  });

  test('uses the fallback for empty results', () => {
    expect(toFileSlug('!!!')).toBe('asyncapi');
  });
});
