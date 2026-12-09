/**
 * Small, dependency-free helpers for building Markdown strings.
 */

function longestBacktickRun(text: string): number {
  const runs: string[] = text.match(/`+/g) ?? [];
  return runs.reduce((max, run) => Math.max(max, run.length), 0);
}

export function heading(level: number, text: string): string {
  const clamped = Math.min(Math.max(level, 1), 6);
  return `${'#'.repeat(clamped)} ${text}`;
}

/**
 * Wraps content in a fenced code block whose fence is longer than any run of
 * backticks inside the content, so the content can never close it early.
 */
export function fence(content: string, language = ''): string {
  const marker = '`'.repeat(Math.max(3, longestBacktickRun(content) + 1));
  return `${marker}${language}\n${content}\n${marker}`;
}

/**
 * Wraps text in an inline code span, using a longer backtick delimiter when the
 * text itself contains backticks.
 */
export function inlineCode(text: string): string {
  const marker = '`'.repeat(longestBacktickRun(text) + 1);
  const pad = text.startsWith('`') || text.endsWith('`') ? ' ' : '';
  return `${marker}${pad}${text}${pad}${marker}`;
}

/**
 * Joins the lines of `text` into one, without the whitespace around line
 * breaks. Splits instead of matching `\s*\n\s*`, which takes quadratic
 * time on long runs of spaces.
 */
export function oneLine(text: string): string {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .join(' ');
}

/**
 * Makes text safe for a single GFM table cell: no pipes, no line breaks.
 */
export function escapeCell(text: string | undefined): string {
  if (!text) {
    return '';
  }
  return oneLine(text.replace(/\|/g, '\\|'));
}

export function table(headers: string[], rows: string[][]): string {
  const head = `| ${headers.join(' | ')} |`;
  const separator = `| ${headers.map(() => '---').join(' | ')} |`;
  const body = rows.map((row) => `| ${row.join(' | ')} |`);
  return [head, separator, ...body].join('\n');
}

export function link(text: string, url: string): string {
  const safeText = text.replace(/([[\]])/g, '\\$1');
  const safeUrl = url.replace(/ /g, '%20').replace(/\)/g, '%29');
  return `[${safeText}](${safeUrl})`;
}

export function json(value: unknown): string {
  if (typeof value === 'string') {
    return value;
  }
  return JSON.stringify(value, null, 2) ?? String(value);
}

/**
 * Joins Markdown blocks with a blank line, dropping empty ones.
 */
export function blocks(
  ...parts: (string | undefined | null | false)[]
): string {
  return parts
    .filter((part): part is string => typeof part === 'string')
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
    .join('\n\n');
}

/**
 * Shifts the ATX headings of embedded Markdown (a description written in the
 * spec) so that none is higher than `minLevel`. This keeps the outline of the
 * generated document intact. Headings inside fenced code blocks are left alone.
 */
export function nestMarkdown(
  text: string | undefined,
  minLevel: number,
): string | undefined {
  if (!text) {
    return text;
  }
  const lines = text.split(/\r?\n/);
  const headingLevels: number[] = [];
  let fenceMarker: string | undefined;

  const visit = (onHeading: (line: string, level: number) => string) =>
    lines.map((line) => {
      const fenceMatch = /^\s{0,3}(`{3,}|~{3,})/.exec(line);
      if (fenceMatch) {
        const marker = fenceMatch[1];
        if (fenceMarker === undefined) {
          fenceMarker = marker;
        } else if (
          marker.startsWith(fenceMarker[0]) &&
          marker.length >= fenceMarker.length
        ) {
          fenceMarker = undefined;
        }
        return line;
      }
      if (fenceMarker !== undefined) {
        return line;
      }
      const headingMatch = /^\s{0,3}(#{1,6})(\s|$)/.exec(line);
      return headingMatch ? onHeading(line, headingMatch[1].length) : line;
    });

  visit((line, level) => {
    headingLevels.push(level);
    return line;
  });
  if (headingLevels.length === 0) {
    return text;
  }
  const shift = minLevel - Math.min(...headingLevels);
  if (shift <= 0) {
    return text;
  }
  fenceMarker = undefined;
  return visit((line, level) =>
    line.replace(/#{1,6}/, '#'.repeat(Math.min(level + shift, 6))),
  ).join('\n');
}
