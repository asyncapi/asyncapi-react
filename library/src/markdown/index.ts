import {
  AsyncAPIDocumentInterface,
  OperationInterface,
  ServerInterface,
} from '@asyncapi/parser';

import { MarkdownOptions, resolveOptions } from './types';
import { blocks, heading } from './utils';
import { documentTitle, infoToMarkdown } from './sections/info';
import { serversToMarkdown, serverToMarkdown } from './sections/servers';
import {
  operationBodyToMarkdown,
  operationChannel,
  operationsToMarkdown,
  operationTitle,
} from './sections/operations';
import { messagesToMarkdown } from './sections/messages';
import { schemasToMarkdown } from './sections/schemas';

export type { MarkdownOptions } from './types';
export type { SchemaRow, SchemaToMarkdownOptions } from './schemaToMarkdown';
export { schemaToMarkdown, schemaToRows } from './schemaToMarkdown';

/**
 * Renders a parsed AsyncAPI document (2.x or 3.x) as Markdown.
 *
 * Without `options.config` every section is included. With it, the `show`
 * flags and operation labels of the component config are applied, so the
 * output matches what the component renders.
 */
export function documentToMarkdown(
  asyncapi: AsyncAPIDocumentInterface,
  options?: MarkdownOptions,
): string {
  const resolved = resolveOptions(options);
  const { show } = resolved;
  const markdown = blocks(
    show.info ? infoToMarkdown(asyncapi) : heading(1, documentTitle(asyncapi)),
    show.servers && serversToMarkdown(asyncapi, resolved),
    show.operations && operationsToMarkdown(asyncapi, resolved),
    show.messages && messagesToMarkdown(asyncapi, resolved),
    show.schemas && schemasToMarkdown(asyncapi, resolved),
  );
  return `${markdown}\n`;
}

function findOperation(
  asyncapi: AsyncAPIDocumentInterface,
  operation: OperationInterface | string,
): OperationInterface | undefined {
  if (typeof operation !== 'string') {
    return operation;
  }
  return asyncapi
    .operations()
    .all()
    .find((op) => op.id() === operation);
}

/**
 * Renders one operation as a self-contained Markdown document: the operation,
 * its messages and reply, and the servers it can be reached on.
 *
 * `operation` is the operation model or its ID. Throws if no operation has
 * that ID.
 */
export function operationToMarkdown(
  asyncapi: AsyncAPIDocumentInterface,
  operation: OperationInterface | string,
  options?: MarkdownOptions,
): string {
  const found = findOperation(asyncapi, operation);
  if (!found) {
    throw new Error(`Operation "${String(operation)}" was not found.`);
  }
  const resolved = resolveOptions(options);
  // Servers of the request channel and of the reply channel, if it has one.
  // A channel that lists no servers is available on all of them.
  const channels = [operationChannel(found), found.reply()?.channel()];
  const servers: ServerInterface[] = [];
  channels.forEach((channel) => {
    if (!channel) {
      return;
    }
    const listed = channel.servers().all();
    (listed.length > 0 ? listed : asyncapi.servers().all()).forEach(
      (server) => {
        if (!servers.some((known) => known.id() === server.id())) {
          servers.push(server);
        }
      },
    );
  });
  if (servers.length === 0 && !channels[0]) {
    servers.push(...asyncapi.servers().all());
  }

  const markdown = blocks(
    heading(1, operationTitle(asyncapi, found, resolved)),
    `_Operation from the ${documentTitle(asyncapi)} AsyncAPI document._`,
    operationBodyToMarkdown(asyncapi, found, resolved, 1),
    servers.length > 0 &&
      blocks(
        heading(2, 'Servers'),
        ...servers.map((server) => serverToMarkdown(server, resolved, 3)),
      ),
  );
  return `${markdown}\n`;
}
