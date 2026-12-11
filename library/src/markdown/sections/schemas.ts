import { AsyncAPIDocumentInterface } from '@asyncapi/parser';

import { SCHEMAS_TEXT } from '../../constants';
import { schemaToMarkdown } from '../schemaToMarkdown';
import { ResolvedMarkdownOptions } from '../types';
import { blocks, heading, inlineCode } from '../utils';

/**
 * The reusable schemas declared in `components.schemas`.
 */
export function schemasToMarkdown(
  asyncapi: AsyncAPIDocumentInterface,
  options: ResolvedMarkdownOptions,
): string {
  const components = asyncapi.components();
  if (components.isEmpty()) {
    return '';
  }
  const schemas = components.schemas().all();
  if (schemas.length === 0) {
    return '';
  }
  return blocks(
    heading(2, SCHEMAS_TEXT),
    ...schemas.map((schema) =>
      blocks(
        heading(3, inlineCode(schema.id())),
        schemaToMarkdown(schema, { depth: options.schemaDepth }),
      ),
    ),
  );
}
