import {
  AsyncAPIDocumentInterface,
  MessageInterface,
  SchemaInterface,
} from '@asyncapi/parser';

import { MessageHelpers } from '../../helpers/message';
import { MESSAGES_TEXT } from '../../constants';
import { MessageExample } from '../../types';
import { schemaToMarkdown } from '../schemaToMarkdown';
import { ResolvedMarkdownOptions } from '../types';
import {
  blocks,
  fence,
  heading,
  inlineCode,
  json,
  nestMarkdown,
  oneLine,
} from '../utils';
import {
  bindingsToMarkdown,
  extensionsToMarkdown,
  externalDocsToMarkdown,
  tagsToMarkdown,
} from './common';

export function messageName(message: MessageInterface): string {
  const name = message.name();
  const id = message.id();
  const title = message.title();
  const label = name ?? id;
  return title && title !== label ? `${label} (${title})` : label;
}

function exampleJson(value: unknown, preserveMarkdown = false): string {
  if (
    typeof value === 'string' &&
    !(preserveMarkdown && /^\s*(?:`{3,}|~{3,})/.test(value))
  ) {
    return JSON.stringify(value);
  }
  return json(value);
}

function examplesToMarkdown(
  type: 'Payload' | 'Headers',
  schema: SchemaInterface,
  examples: MessageExample[] | undefined,
  level: number,
): string {
  if (examples && examples.length > 0) {
    return blocks(
      heading(level, `${type} examples`),
      ...examples.map((example, idx) => {
        const title = example.name
          ? `Example ${idx + 1}: ${example.name}`
          : `Example ${idx + 1}`;
        return blocks(
          `**${title}**`,
          example.summary,
          fence(
            exampleJson(MessageHelpers.sanitizeExample(example.example), true),
            'json',
          ),
        );
      }),
    );
  }
  const generated: unknown = MessageHelpers.generateExampleValue(schema.json());
  if (generated === undefined) {
    return '';
  }
  return blocks(
    heading(level, `${type} example`),
    '_This example was generated automatically from the schema._',
    fence(exampleJson(generated), 'json'),
  );
}

export function messageToMarkdown(
  message: MessageInterface,
  options: ResolvedMarkdownOptions,
  level: number,
  showExamples: boolean,
): string {
  const facts: string[] = [];
  const id = message.id();
  if (id) {
    facts.push(`- Message ID: ${inlineCode(id)}`);
  }
  const contentType = message.contentType();
  if (contentType) {
    facts.push(`- Content type: ${inlineCode(contentType)}`);
  }
  const correlationId = message.correlationId();
  if (correlationId) {
    const location = correlationId.location();
    const description = correlationId.description();
    let line = '- Correlation ID';
    if (location) {
      line += `: ${inlineCode(location)}`;
    }
    if (description) {
      line += ` (${oneLine(description)})`;
    }
    facts.push(line);
  }

  const payload = message.payload();
  const headers = message.headers();
  const depth = options.schemaDepth;

  return blocks(
    heading(level, messageName(message)),
    message.summary(),
    nestMarkdown(message.description(), level + 1),
    facts.join('\n'),
    externalDocsToMarkdown(message.externalDocs()),
    tagsToMarkdown(message.tags()),
    headers &&
      blocks(
        heading(level + 1, 'Headers'),
        schemaToMarkdown(headers, { depth }),
      ),
    payload &&
      blocks(
        heading(level + 1, 'Payload'),
        schemaToMarkdown(payload, { depth }),
      ),
    showExamples &&
      headers &&
      examplesToMarkdown(
        'Headers',
        headers,
        MessageHelpers.getHeadersExamples(message),
        level + 1,
      ),
    showExamples &&
      payload &&
      examplesToMarkdown(
        'Payload',
        payload,
        MessageHelpers.getPayloadExamples(message),
        level + 1,
      ),
    bindingsToMarkdown('Bindings', message.bindings(), level + 1),
    extensionsToMarkdown('Extensions', message, level + 1),
  );
}

/**
 * The reusable messages declared in `components.messages`.
 */
export function messagesToMarkdown(
  asyncapi: AsyncAPIDocumentInterface,
  options: ResolvedMarkdownOptions,
): string {
  const components = asyncapi.components();
  if (components.isEmpty()) {
    return '';
  }
  const messages = components.messages().all();
  if (messages.length === 0) {
    return '';
  }
  return blocks(
    heading(2, MESSAGES_TEXT),
    ...messages.map((message) =>
      messageToMarkdown(message, options, 3, options.show.messageExamples),
    ),
  );
}
