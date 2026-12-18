import {
  AsyncAPIDocumentInterface,
  ChannelInterface,
  OperationInterface,
} from '@asyncapi/parser';

import { CommonHelpers } from '../../helpers/common';
import { SchemaHelpers } from '../../helpers/no-parser';
import { OPERATIONS_TEXT } from '../../constants';
import { PayloadType } from '../../types';
import { schemaToMarkdown } from '../schemaToMarkdown';
import { ResolvedMarkdownOptions } from '../types';
import { blocks, heading, inlineCode, nestMarkdown } from '../utils';
import {
  bindingsToMarkdown,
  extensionsToMarkdown,
  externalDocsToMarkdown,
  securityToMarkdown,
  tagsToMarkdown,
} from './common';
import { messageToMarkdown } from './messages';

/**
 * What the operation means for the application the document describes, which
 * is the application the reader is building. Holds for AsyncAPI 2.x and 3.x:
 * the parser maps 2.x `subscribe` to sending and `publish` to receiving.
 */
const DIRECTION_TEXT: Record<PayloadType, string> = {
  [PayloadType.SEND]: 'The application sends this message on this channel.',
  [PayloadType.RECEIVE]:
    'The application receives this message on this channel.',
  [PayloadType.REQUEST]:
    'The application sends a request on this channel and waits for a reply.',
  [PayloadType.REPLY]:
    'The application receives a request on this channel and sends a reply.',
};

export function isAsyncAPIv2(asyncapi: AsyncAPIDocumentInterface): boolean {
  return asyncapi.version().startsWith('2.');
}

/**
 * The operation ID the document itself declares. AsyncAPI 2.x operations
 * without an `operationId` get a made-up ID from the parser (`publish` or
 * `subscribe`), which means nothing to readers, so it is left out.
 */
export function declaredOperationId(
  asyncapi: AsyncAPIDocumentInterface,
  operation: OperationInterface,
): string | undefined {
  if (!isAsyncAPIv2(asyncapi)) {
    return operation.id();
  }
  const raw: unknown = operation.json();
  const id =
    raw && typeof raw === 'object'
      ? (raw as { operationId?: unknown }).operationId
      : undefined;
  return typeof id === 'string' ? id : undefined;
}

export function operationLabel(
  asyncapi: AsyncAPIDocumentInterface,
  operation: OperationInterface,
  options: ResolvedMarkdownOptions,
): { type: PayloadType; label: string } {
  const type = CommonHelpers.getOperationType(operation);
  const { typeLabel } = CommonHelpers.getOperationDesignInformation({
    type,
    config: options.config,
    isAsyncAPIv2: isAsyncAPIv2(asyncapi),
  });
  return { type, label: typeLabel };
}

export function operationChannel(
  operation: OperationInterface,
): ChannelInterface | undefined {
  return operation.channels().all()[0];
}

export function operationTitle(
  asyncapi: AsyncAPIDocumentInterface,
  operation: OperationInterface,
  options: ResolvedMarkdownOptions,
): string {
  const { label } = operationLabel(asyncapi, operation, options);
  const address = operationChannel(operation)?.address();
  const title = address ? `${label} ${inlineCode(address)}` : label;
  const id = declaredOperationId(asyncapi, operation);
  return id ? `${title} (${id})` : title;
}

function channelServersLine(channel: ChannelInterface): string {
  const servers = channel.servers().all();
  if (servers.length === 0) {
    return '';
  }
  return `- Available on servers: ${servers
    .map((server) => inlineCode(server.id()))
    .join(', ')}`;
}

function replyToMarkdown(
  operation: OperationInterface,
  type: PayloadType,
  options: ResolvedMarkdownOptions,
  level: number,
): string {
  if (type !== PayloadType.REQUEST && type !== PayloadType.REPLY) {
    return '';
  }
  const reply = operation.reply();
  if (!reply) {
    return '';
  }
  const facts: string[] = [];
  const explicitChannel = reply.channel();
  const address = reply.address();
  if (explicitChannel?.address()) {
    facts.push(
      `- The reply is sent on channel ${inlineCode(
        explicitChannel.address() ?? '',
      )}.`,
    );
  }
  if (address) {
    facts.push(
      `- The reply address is taken at runtime from ${inlineCode(
        address.location(),
      )}.`,
    );
  }

  // Like the component: without reply messages, the reply channel's messages
  // describe what comes back.
  const replyMessages = reply.messages().all();
  const messages =
    replyMessages.length > 0
      ? replyMessages
      : explicitChannel?.messages().all() ?? [];
  return blocks(
    heading(level, 'Reply'),
    facts.join('\n'),
    nestMarkdown(address?.description(), level + 1),
    nestMarkdown(explicitChannel?.description(), level + 1),
    messages.length > 1 && 'The reply is one of the following messages:',
    ...messages.map((message) =>
      messageToMarkdown(message, options, level + 1, options.includeExamples),
    ),
    extensionsToMarkdown('Reply extensions', reply, level + 1),
  );
}

/**
 * The body of one operation. `level` is the heading level of the operation
 * title; nested headings go one or two levels deeper.
 */
export function operationBodyToMarkdown(
  asyncapi: AsyncAPIDocumentInterface,
  operation: OperationInterface,
  options: ResolvedMarkdownOptions,
  level: number,
): string {
  const { type } = operationLabel(asyncapi, operation, options);
  const channel = operationChannel(operation);
  const facts: string[] = [];
  const id = declaredOperationId(asyncapi, operation);
  if (id) {
    facts.push(`- Operation ID: ${inlineCode(id)}`);
  }
  if (channel) {
    facts.push(`- Channel: ${inlineCode(channel.address() ?? channel.id())}`);
    const serversLine = channelServersLine(channel);
    if (serversLine) {
      facts.push(serversLine);
    }
  }

  const parameters = channel
    ? SchemaHelpers.parametersToSchema(channel.parameters())
    : undefined;
  const messages = operation.messages().all();
  const sub = level + 1;

  return blocks(
    DIRECTION_TEXT[type],
    operation.summary(),
    nestMarkdown(channel?.description(), level + 1),
    nestMarkdown(operation.description(), level + 1),
    facts.join('\n'),
    externalDocsToMarkdown(operation.externalDocs()),
    tagsToMarkdown(operation.tags()),
    parameters &&
      blocks(
        heading(sub, 'Channel parameters'),
        schemaToMarkdown(parameters, { depth: options.schemaDepth }),
      ),
    securityToMarkdown(
      'Additional security requirements',
      operation.security(),
      '',
      sub,
    ),
    bindingsToMarkdown('Channel bindings', channel?.bindings(), sub),
    bindingsToMarkdown('Operation bindings', operation.bindings(), sub),
    extensionsToMarkdown('Channel extensions', channel, sub),
    extensionsToMarkdown('Operation extensions', operation, sub),
    messages.length > 0 &&
      blocks(
        heading(sub, messages.length > 1 ? 'Messages' : 'Message'),
        messages.length > 1 && 'Accepts **one of** the following messages:',
        ...messages.map((message) =>
          messageToMarkdown(message, options, sub + 1, options.includeExamples),
        ),
      ),
    replyToMarkdown(operation, type, options, sub),
  );
}

export function operationsToMarkdown(
  asyncapi: AsyncAPIDocumentInterface,
  options: ResolvedMarkdownOptions,
): string {
  const operations = asyncapi.operations().all();
  if (operations.length === 0) {
    return '';
  }
  return blocks(
    heading(2, OPERATIONS_TEXT),
    ...operations.map((operation) =>
      blocks(
        heading(3, operationTitle(asyncapi, operation, options)),
        operationBodyToMarkdown(asyncapi, operation, options, 3),
      ),
    ),
  );
}
