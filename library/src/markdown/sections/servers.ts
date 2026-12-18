import { AsyncAPIDocumentInterface, ServerInterface } from '@asyncapi/parser';

import { SchemaHelpers } from '../../helpers/no-parser';
import { SERVERS_TEXT } from '../../constants';
import { schemaToMarkdown } from '../schemaToMarkdown';
import { ResolvedMarkdownOptions } from '../types';
import { blocks, heading, inlineCode, nestMarkdown } from '../utils';
import {
  bindingsToMarkdown,
  extensionsToMarkdown,
  securityToMarkdown,
  tagsToMarkdown,
} from './common';

export function serverToMarkdown(
  server: ServerInterface,
  options: ResolvedMarkdownOptions,
  level: number,
): string {
  const protocolVersion = server.protocolVersion();
  const protocol = protocolVersion
    ? `${server.protocol()} ${protocolVersion}`
    : server.protocol();
  const variables = SchemaHelpers.serverVariablesToSchema(server.variables());

  return blocks(
    heading(level, inlineCode(server.id())),
    [`- URL: ${inlineCode(server.url())}`, `- Protocol: ${protocol}`].join(
      '\n',
    ),
    nestMarkdown(server.description(), level + 1),
    variables &&
      blocks(
        heading(level + 1, 'URL variables'),
        schemaToMarkdown(variables, { depth: options.schemaDepth }),
      ),
    securityToMarkdown(
      'Security',
      server.security(),
      server.protocol(),
      level + 1,
    ),
    bindingsToMarkdown('Bindings', server.bindings(), level + 1),
    tagsToMarkdown(server.tags()),
    extensionsToMarkdown('Extensions', server, level + 1),
  );
}

export function serversToMarkdown(
  asyncapi: AsyncAPIDocumentInterface,
  options: ResolvedMarkdownOptions,
): string {
  const servers = asyncapi.servers().all();
  if (servers.length === 0) {
    return '';
  }
  return blocks(
    heading(2, SERVERS_TEXT),
    ...servers.map((server) => serverToMarkdown(server, options, 3)),
  );
}
