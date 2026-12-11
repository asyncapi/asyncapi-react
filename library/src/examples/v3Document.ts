import {
  AsyncAPIDocumentInterface,
  OperationInterface,
} from '@asyncapi/parser';
import { convert } from '@asyncapi/converter';

type RawDocument = Record<string, unknown>;

interface RawOperation {
  action?: string;
  channel?: { $ref?: string };
}

interface RawChannel {
  address?: string | null;
}

const cache = new WeakMap<AsyncAPIDocumentInterface, RawDocument | null>();

const PRIVATE_KEY = /^x-(parser|schema-private)-/;
const SCHEMA_ID_KEY = 'x-parser-schema-id';

/**
 * A plain copy of the parsed document that tools outside the parser can
 * read:
 *
 * - the parser's private `x-parser-*` annotations are left out;
 * - a circular reference becomes a `$ref` to the named component schema
 *   again (or an empty schema when it has no name), because the converter
 *   copies its input with `JSON.stringify` and fails on cycles.
 *
 * Objects shared without a cycle stay shared, so large documents with many
 * reused schemas are not duplicated.
 */
export function toPlainDocument(parsed: RawDocument): RawDocument {
  const componentSchemas = new Set(
    Object.keys(
      ((parsed.components as RawDocument | undefined)?.schemas ??
        {}) as RawDocument,
    ),
  );
  const copies = new Map<object, unknown>();
  const ancestors = new Set<object>();

  const copy = (value: unknown): unknown => {
    if (value === null || typeof value !== 'object') {
      return value;
    }
    if (ancestors.has(value)) {
      const id = (value as RawDocument)[SCHEMA_ID_KEY];
      return typeof id === 'string' && componentSchemas.has(id)
        ? {
            $ref: `#/components/schemas/${id.replace(/~/g, '~0').replace(/\//g, '~1')}`,
          }
        : {};
    }
    if (copies.has(value)) {
      return copies.get(value);
    }
    ancestors.add(value);
    let result: unknown;
    if (Array.isArray(value)) {
      result = value.map(copy);
    } else {
      const object: RawDocument = {};
      Object.entries(value as RawDocument).forEach(([key, child]) => {
        if (!PRIVATE_KEY.test(key)) {
          // Assignment would treat a property named `__proto__` as the
          // prototype; define it as an ordinary property instead.
          Object.defineProperty(object, key, {
            value: copy(child),
            enumerable: true,
            writable: true,
            configurable: true,
          });
        }
      });
      result = object;
    }
    ancestors.delete(value);
    copies.set(value, result);
    return result;
  };

  return copy(parsed) as RawDocument;
}

function isV2(asyncapi: AsyncAPIDocumentInterface): boolean {
  return asyncapi.version().startsWith('2.');
}

/**
 * The converter reports schema keywords AsyncAPI 3.x parameters no longer
 * support with `console.warn`. That is expected here and is noise for readers
 * of the docs, so it is silenced for the (synchronous) conversion only.
 */
function convertQuietly(document: RawDocument): RawDocument {
  // eslint-disable-next-line no-console
  const warn = console.warn;
  // eslint-disable-next-line no-console
  console.warn = () => undefined;
  try {
    return convert(document as never, '3.0.0') as unknown as RawDocument;
  } finally {
    // eslint-disable-next-line no-console
    console.warn = warn;
  }
}

/**
 * The document as a plain AsyncAPI 3.x object, which is what asyncsnippet
 * reads. AsyncAPI 2.x documents are converted once and cached. Returns
 * undefined when the document cannot be converted.
 */
export function toV3Document(
  asyncapi: AsyncAPIDocumentInterface,
): RawDocument | undefined {
  if (cache.has(asyncapi)) {
    return cache.get(asyncapi) ?? undefined;
  }
  let result: RawDocument | null = null;
  try {
    // `parsed` is the document as written, with `$ref`s resolved; the
    // model's `json()` is not always a plain AsyncAPI document for 2.x.
    const parsed = toPlainDocument(
      (asyncapi.meta()?.asyncapi?.parsed ??
        asyncapi.json()) as unknown as RawDocument,
    );
    result = isV2(asyncapi) ? convertQuietly(parsed) : parsed;
  } catch {
    result = null;
  }
  cache.set(asyncapi, result);
  return result ?? undefined;
}

function decodePointerSegment(segment: string): string {
  return segment.replace(/~1/g, '/').replace(/~0/g, '~');
}

function channelAddressOf(
  document: RawDocument,
  operation: RawOperation,
): string | undefined {
  const ref = operation.channel?.$ref;
  if (!ref?.startsWith('#/channels/')) {
    return undefined;
  }
  const key = decodePointerSegment(ref.slice('#/channels/'.length));
  const channels = (document.channels ?? {}) as Record<string, RawChannel>;
  const channel = channels[key] as RawChannel | undefined;
  if (!channel) {
    return undefined;
  }
  return channel.address ?? key;
}

/**
 * The key of `operation` in the 3.x document. For 3.x documents it is the
 * operation ID. Converted 2.x operations without an `operationId` get a new
 * key, so they are matched by channel address and action instead.
 */
export function findV3OperationId(
  asyncapi: AsyncAPIDocumentInterface,
  operation: OperationInterface,
  document: RawDocument,
): string | undefined {
  const operations = (document.operations ?? {}) as Record<
    string,
    RawOperation
  >;
  const id = operation.id();
  if (id && id in operations && !isV2(asyncapi)) {
    return id;
  }

  const action = operation.isSend() ? 'send' : 'receive';
  const address = operation.channels().all()[0]?.address() ?? undefined;
  const matches = Object.entries(operations).filter(
    ([, candidate]) =>
      candidate.action === action &&
      channelAddressOf(document, candidate) === address,
  );
  if (matches.length === 1) {
    return matches[0][0];
  }
  // Several operations on one channel and action: prefer the same ID.
  return matches.find(([key]) => key === id)?.[0];
}
