import { ConfigInterface } from '../config/config';

export interface MarkdownOptions {
  /**
   * Component config. When given, its `show` flags decide which sections are
   * rendered and its labels are used for operation types, so the Markdown
   * mirrors what the component renders. When omitted, every section is
   * rendered, including message examples.
   */
  config?: ConfigInterface;
  /**
   * How many levels of nested schema properties to list before stopping.
   * Defaults to 5.
   */
  schemaDepth?: number;
  /**
   * Whether to include payload and headers examples. Defaults to true.
   */
  includeExamples?: boolean;
}

export interface ResolvedMarkdownOptions {
  config: ConfigInterface;
  schemaDepth: number;
  includeExamples: boolean;
  show: {
    info: boolean;
    servers: boolean;
    operations: boolean;
    messages: boolean;
    messageExamples: boolean;
    schemas: boolean;
  };
}

export const DEFAULT_SCHEMA_DEPTH = 5;

export function resolveOptions(
  options: MarkdownOptions = {},
): ResolvedMarkdownOptions {
  const config = options.config ?? {};
  const show = config.show ?? {};
  const includeExamples = options.includeExamples ?? true;
  const respectShow = options.config !== undefined;
  return {
    config,
    schemaDepth: Math.max(0, options.schemaDepth ?? DEFAULT_SCHEMA_DEPTH),
    includeExamples,
    show: {
      info: respectShow ? show.info ?? true : true,
      servers: respectShow ? show.servers ?? true : true,
      operations: respectShow ? show.operations ?? true : true,
      messages: respectShow ? show.messages ?? true : true,
      messageExamples:
        includeExamples && (respectShow ? show.messageExamples ?? false : true),
      schemas: respectShow ? show.schemas ?? true : true,
    },
  };
}
