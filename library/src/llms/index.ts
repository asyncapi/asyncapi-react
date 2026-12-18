import {
  AsyncAPIDocumentInterface,
  OperationInterface,
} from '@asyncapi/parser';

import { documentToMarkdown, operationToMarkdown } from '../markdown';
import { MarkdownOptions, resolveOptions } from '../markdown/types';
import {
  declaredOperationId,
  operationTitle,
} from '../markdown/sections/operations';
import { blocks, heading, link } from '../markdown/utils';

export const LLMS_TXT_PATH = 'llms.txt';
export const LLMS_FULL_TXT_PATH = 'llms-full.txt';
export const LLMS_OPERATIONS_DIR = 'operations';

export interface LlmsOptions extends MarkdownOptions {
  /**
   * Where the generated files will be served from, e.g.
   * `https://example.com/docs`. Links in llms.txt are built from it. When
   * omitted, links are relative to llms.txt.
   */
  baseUrl?: string;
  /**
   * Whether to generate one Markdown file per operation and list them in
   * llms.txt. Defaults to true.
   */
  perOperation?: boolean;
  /**
   * URL of the AsyncAPI document itself, listed under "Optional".
   */
  sourceUrl?: string;
}

/**
 * Generated files, keyed by the path to serve them at, relative to `baseUrl`.
 */
export type LlmsFiles = Record<string, string>;

export function joinUrl(baseUrl: string | undefined, path: string): string {
  if (!baseUrl) {
    return path;
  }
  return `${baseUrl.replace(/\/+$/, '')}/${path}`;
}

/**
 * A file name that is safe on every file system and in a URL path segment.
 */
// Windows refuses these names, with or without an extension.
const WINDOWS_RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

function toFileName(value: string): string {
  let name = value
    .trim()
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/^[-.]+/, '');
  // Trim trailing dashes with a loop: `-+$` takes quadratic time on long
  // runs of dashes inside the name.
  let end = name.length;
  while (end > 0 && name[end - 1] === '-') {
    end -= 1;
  }
  name = name.slice(0, end);
  if (WINDOWS_RESERVED.test(name.split('.')[0])) {
    name = `operation-${name}`;
  }
  return name || 'operation';
}

/**
 * The path of each operation's Markdown file. Names come from operation IDs,
 * or from the action and channel address when the document declares no ID.
 * Names that would clash get a numeric suffix.
 */
export function operationFilePaths(
  asyncapi: AsyncAPIDocumentInterface,
): Map<OperationInterface, string> {
  const paths = new Map<OperationInterface, string>();
  const used = new Set<string>();
  asyncapi
    .operations()
    .all()
    .forEach((operation, idx) => {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call
      const id: string | undefined = declaredOperationId(asyncapi, operation);
      const address = operation.channels().all()[0]?.address();
      const action = operation.isSend() ? 'send' : 'receive';
      let base: string;
      if (id) {
        base = toFileName(id);
      } else if (address) {
        base = toFileName(`${action}-${address}`);
      } else {
        base = `operation-${idx + 1}`;
      }
      let name = base;
      let suffix = 2;
      while (used.has(name.toLowerCase())) {
        name = `${base}-${suffix}`;
        suffix += 1;
      }
      used.add(name.toLowerCase());
      paths.set(operation, `${LLMS_OPERATIONS_DIR}/${name}.md`);
    });
  return paths;
}

function oneLine(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/**
 * The first paragraph of the description, as plain as possible, for the
 * llms.txt summary line.
 */
function summary(asyncapi: AsyncAPIDocumentInterface): string {
  const info = asyncapi.info();
  const description = info.description() ?? '';
  const firstParagraph = description
    .split(/\r?\n\s*\r?\n/)
    .map((paragraph) => paragraph.trim())
    .find((paragraph) => paragraph && !paragraph.startsWith('#'));
  if (firstParagraph) {
    return oneLine(firstParagraph);
  }
  return `${info.title()} ${info.version()} is an event-driven API described with AsyncAPI ${asyncapi.version()}.`;
}

function facts(asyncapi: AsyncAPIDocumentInterface): string {
  const lines = [`- AsyncAPI version: ${asyncapi.version()}`];
  const servers = asyncapi.servers().all();
  const protocols = Array.from(
    new Set(servers.map((server) => server.protocol()).filter(Boolean)),
  );
  if (protocols.length > 0) {
    lines.push(`- Protocols: ${protocols.join(', ')}`);
  }
  servers.forEach((server) => {
    lines.push(
      `- Server ${server.id()}: ${server.url()} (${server.protocol()})`,
    );
  });
  return lines.join('\n');
}

/**
 * The llms.txt index for a document, following https://llmstxt.org.
 */
export function generateLlmsTxt(
  asyncapi: AsyncAPIDocumentInterface,
  options: LlmsOptions = {},
): string {
  const resolved = resolveOptions(options);
  const info = asyncapi.info();
  const perOperation = options.perOperation ?? true;

  const operationLinks: string[] = [];
  if (perOperation) {
    operationFilePaths(asyncapi).forEach((path, operation) => {
      const title = operationTitle(asyncapi, operation, resolved);
      const description = operation.summary() ?? operation.description();
      const entry = `- ${link(title, joinUrl(options.baseUrl, path))}`;
      operationLinks.push(
        description ? `${entry}: ${oneLine(description)}` : entry,
      );
    });
  }

  const markdown = blocks(
    heading(1, `${info.title()} ${info.version()}`.trim()),
    `> ${summary(asyncapi)}`,
    facts(asyncapi),
    heading(2, 'Docs'),
    `- ${link(
      'Full API reference',
      joinUrl(options.baseUrl, LLMS_FULL_TXT_PATH),
    )}: every server, operation, message and schema in one Markdown file`,
    operationLinks.length > 0 && heading(2, 'Operations'),
    operationLinks.length > 0 && operationLinks.join('\n'),
    options.sourceUrl && heading(2, 'Optional'),
    options.sourceUrl &&
      `- ${link(
        'AsyncAPI document',
        options.sourceUrl,
      )}: the machine-readable source of this reference`,
  );
  return `${markdown}\n`;
}

/**
 * The path of one operation's Markdown file, as `generateLlmsFiles` names it.
 */
export function operationFilePath(
  asyncapi: AsyncAPIDocumentInterface,
  operation: OperationInterface,
): string | undefined {
  // The parser builds new models on every call, so match the raw object.
  const raw: unknown = operation.json();
  const match = Array.from(operationFilePaths(asyncapi)).find(
    ([candidate]) => candidate === operation || candidate.json() === raw,
  );
  return match?.[1];
}

/**
 * Every file needed to serve a document to LLMs: `llms.txt`, `llms-full.txt`
 * and, unless `perOperation` is false, `operations/<operation-id>.md`.
 *
 * The component cannot serve files itself. Call this at build time or in a
 * server route and serve each entry at its key, relative to `baseUrl`.
 */
export function generateLlmsFiles(
  asyncapi: AsyncAPIDocumentInterface,
  options: LlmsOptions = {},
): LlmsFiles {
  const markdownOptions: MarkdownOptions = {
    config: options.config,
    schemaDepth: options.schemaDepth,
    includeExamples: options.includeExamples,
  };
  const files: LlmsFiles = {
    [LLMS_TXT_PATH]: generateLlmsTxt(asyncapi, options),
    [LLMS_FULL_TXT_PATH]: documentToMarkdown(asyncapi, markdownOptions),
  };
  if (options.perOperation ?? true) {
    operationFilePaths(asyncapi).forEach((path, operation) => {
      files[path] = operationToMarkdown(asyncapi, operation, markdownOptions);
    });
  }
  return files;
}
