import {
  BindingsInterface,
  ExternalDocumentationInterface,
  OAuthFlowInterface,
  SecurityRequirementsInterface,
  SecuritySchemeInterface,
  TagsInterface,
} from '@asyncapi/parser';

import { SchemaHelpers } from '../../helpers/no-parser';
import { ServerHelpers } from '../../helpers/server';
import {
  blocks,
  fence,
  heading,
  inlineCode,
  json,
  link,
  oneLine,
} from '../utils';

export function bindingsToMarkdown(
  title: string,
  bindings: BindingsInterface | undefined,
  level: number,
): string {
  if (!bindings || bindings.isEmpty()) {
    return '';
  }
  const rendered = bindings.all().map((binding) => {
    const value: unknown = binding.value();
    return blocks(
      `**${binding.protocol()}**${
        binding.version() && binding.version() !== 'latest'
          ? ` (binding version ${binding.version()})`
          : ''
      }`,
      fence(json(value ?? {}), 'json'),
    );
  });
  return blocks(heading(level, title), ...rendered);
}

/**
 * Custom `x-` extensions, without the parser's private ones.
 */
export function extensionsToMarkdown(
  title: string,
  item: unknown,
  level: number,
): string {
  const extensions = SchemaHelpers.getCustomExtensions(item);
  if (!extensions || Object.keys(extensions).length === 0) {
    return '';
  }
  return blocks(heading(level, title), fence(json(extensions), 'json'));
}

export function tagsToMarkdown(tags: TagsInterface | undefined): string {
  if (!tags || tags.isEmpty()) {
    return '';
  }
  const names = tags.all().map((tag) => {
    const description = tag.description();
    return description
      ? `${inlineCode(tag.name())} (${oneLine(description)})`
      : inlineCode(tag.name());
  });
  return `**Tags:** ${names.join(', ')}`;
}

export function externalDocsToMarkdown(
  docs: ExternalDocumentationInterface | undefined,
): string {
  if (!docs) {
    return '';
  }
  const description = docs.description();
  return `**External docs:** ${link(description ?? docs.url(), docs.url())}`;
}

function flowToLines(name: string, flow: OAuthFlowInterface): string[] {
  const lines = [`    - ${name} flow`];
  const authorizationUrl = flow.authorizationUrl();
  if (authorizationUrl) {
    lines.push(`        - Authorization URL: ${authorizationUrl}`);
  }
  const tokenUrl = flow.tokenUrl();
  if (tokenUrl) {
    lines.push(`        - Token URL: ${tokenUrl}`);
  }
  const refreshUrl = flow.refreshUrl();
  if (refreshUrl) {
    lines.push(`        - Refresh URL: ${refreshUrl}`);
  }
  const scopes = Object.entries(flow.scopes() ?? {});
  if (scopes.length > 0) {
    lines.push(
      `        - Scopes: ${scopes
        .map(([scope, description]) =>
          description
            ? `${inlineCode(scope)} (${description})`
            : inlineCode(scope),
        )
        .join(', ')}`,
    );
  }
  return lines;
}

function schemeToLines(
  scheme: SecuritySchemeInterface,
  protocol: string,
  requiredScopes: string[],
): string[] {
  const lines = [`- ${inlineCode(scheme.type())}`];
  const description = scheme.description();
  if (description) {
    lines[0] += `: ${oneLine(description)}`;
  }
  const name = scheme.name();
  if (name) {
    lines.push(`    - Name: ${inlineCode(name)}`);
  }
  const location = scheme.in();
  if (location) {
    lines.push(`    - In: ${location}`);
  }
  const httpScheme = scheme.scheme();
  if (httpScheme) {
    lines.push(`    - Scheme: ${httpScheme}`);
  }
  const bearerFormat = scheme.bearerFormat();
  if (bearerFormat) {
    lines.push(`    - Bearer format: ${bearerFormat}`);
  }
  const openIdConnectUrl = scheme.openIdConnectUrl();
  if (openIdConnectUrl) {
    lines.push(`    - OpenID Connect URL: ${openIdConnectUrl}`);
  }
  if (requiredScopes.length > 0) {
    lines.push(
      `    - Required scopes: ${requiredScopes.map(inlineCode).join(', ')}`,
    );
  }
  const flows = scheme.flows();
  if (flows) {
    const named: [string, OAuthFlowInterface | undefined][] = [
      ['Implicit', flows.implicit()],
      ['Password', flows.password()],
      ['Client credentials', flows.clientCredentials()],
      ['Authorization code', flows.authorizationCode()],
    ];
    named.forEach(([flowName, flow]) => {
      if (flow) {
        lines.push(...flowToLines(flowName, flow));
      }
    });
  }
  lines.push(...kafkaLines(protocol, scheme));
  return lines;
}

function kafkaLines(
  protocol: string,
  scheme: SecuritySchemeInterface | null,
): string[] {
  if (!['kafka', 'kafka-secure'].includes(protocol)) {
    return [];
  }
  const { securityProtocol, saslMechanism } = ServerHelpers.getKafkaSecurity(
    protocol,
    scheme,
  );
  const lines: string[] = [];
  if (securityProtocol) {
    lines.push(`    - security.protocol: ${inlineCode(securityProtocol)}`);
  }
  if (saslMechanism) {
    lines.push(`    - sasl.mechanism: ${inlineCode(saslMechanism)}`);
  }
  return lines;
}

/**
 * Security requirements. Each entry of `security` is an alternative; the
 * schemes inside one entry are all required together.
 */
export function securityToMarkdown(
  title: string,
  security: SecurityRequirementsInterface[] | undefined,
  protocol: string,
  level: number,
): string {
  const requirements = security ?? [];
  if (requirements.length === 0) {
    const kafka = kafkaLines(protocol, null);
    if (kafka.length === 0) {
      return '';
    }
    return blocks(
      heading(level, title),
      ['- No authentication', ...kafka].join('\n'),
    );
  }

  const alternatives = requirements
    .map((requirement) => {
      // An empty requirement (`{}`) is an alternative that needs no
      // credentials, i.e. anonymous access is allowed.
      if (requirement.all().length === 0) {
        return ['- No authentication', ...kafkaLines(protocol, null)].join(
          '\n',
        );
      }
      return requirement
        .all()
        .map((item) => {
          const scheme = item.scheme();
          return scheme
            ? schemeToLines(scheme, protocol, item.scopes() ?? []).join('\n')
            : '';
        })
        .filter(Boolean)
        .join('\n');
    })
    .filter(Boolean);

  if (alternatives.length === 0) {
    return '';
  }
  if (alternatives.length === 1) {
    return blocks(heading(level, title), alternatives[0]);
  }
  return blocks(
    heading(level, title),
    'Any one of the following options is accepted:',
    ...alternatives.map(
      (alternative, idx) => `**Option ${idx + 1}**\n\n${alternative}`,
    ),
  );
}
