/**
 * Copy and download helpers. Every browser API is checked before use, so
 * these are safe to import during server-side rendering; they simply report
 * failure there.
 */

function copyWithTextarea(text: string): boolean {
  if (typeof document === 'undefined' || !document.body) {
    return false;
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.top = '0';
  textarea.style.left = '0';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  try {
    // `execCommand` is deprecated but is the only option outside a secure
    // context (plain http), where `navigator.clipboard` does not exist.
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    document.body.removeChild(textarea);
  }
}

/**
 * Copies text to the clipboard. Resolves to whether it worked.
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Permission denied or document not focused: try the fallback.
    }
  }
  return copyWithTextarea(text);
}

/**
 * Starts a download of `text` as a file named `fileName`. Returns whether the
 * download could be started.
 */
export function downloadTextFile(
  fileName: string,
  text: string,
  mimeType = 'text/markdown',
): boolean {
  if (
    typeof document === 'undefined' ||
    !document.body ||
    typeof Blob === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return false;
  }
  const blob = new Blob([text], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  // Give the browser a moment to start the download before revoking.
  setTimeout(() => URL.revokeObjectURL(url), 0);
  return true;
}

/**
 * Shows `text` in a new browser tab as plain text. Returns whether a tab could
 * be opened.
 */
export function openTextInNewTab(
  text: string,
  mimeType = 'text/plain',
): boolean {
  if (
    typeof window === 'undefined' ||
    typeof window.open !== 'function' ||
    typeof Blob === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return false;
  }
  const blob = new Blob([text], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank', 'noopener');
  // The new tab reads the blob as it loads; free it once that is surely done.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return true;
}

/**
 * A file name built from free text, e.g. `Streetlights API 1.0.0` becomes
 * `streetlights-api-1.0.0`.
 */
export function toFileSlug(text: string, fallback = 'asyncapi'): string {
  const slug = text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9.]+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '');
  return slug || fallback;
}
