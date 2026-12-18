import { AsyncAPIDocumentInterface } from '@asyncapi/parser';

import { blocks, heading, inlineCode, link, nestMarkdown } from '../utils';
import {
  extensionsToMarkdown,
  externalDocsToMarkdown,
  tagsToMarkdown,
} from './common';

export function documentTitle(asyncapi: AsyncAPIDocumentInterface): string {
  const info = asyncapi.info();
  return `${info.title()} ${info.version()}`.trim();
}

/**
 * The document heading and its info object. Always rendered at level 1.
 */
export function infoToMarkdown(asyncapi: AsyncAPIDocumentInterface): string {
  const info = asyncapi.info();
  const facts: string[] = [];

  facts.push(`- AsyncAPI version: ${asyncapi.version()}`);
  const id = info.id();
  if (id) {
    facts.push(`- ID: ${inlineCode(id)}`);
  }
  const defaultContentType = asyncapi.defaultContentType();
  if (defaultContentType) {
    facts.push(`- Default content type: ${inlineCode(defaultContentType)}`);
  }
  const license = info.license();
  if (license) {
    const url = license.url();
    facts.push(
      `- License: ${url ? link(license.name(), url) : license.name()}`,
    );
  }
  const termsOfService = info.termsOfService();
  if (termsOfService) {
    facts.push(`- Terms of service: ${termsOfService}`);
  }
  const contact = info.contact();
  if (contact) {
    const parts = [contact.name(), contact.url(), contact.email()].filter(
      Boolean,
    );
    if (parts.length > 0) {
      facts.push(`- Contact: ${parts.join(', ')}`);
    }
  }

  return blocks(
    heading(1, documentTitle(asyncapi)),
    nestMarkdown(info.description(), 3),
    facts.join('\n'),
    externalDocsToMarkdown(info.externalDocs()),
    tagsToMarkdown(info.tags()),
    extensionsToMarkdown('Extensions', info, 2),
  );
}
