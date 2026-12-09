import { Parser } from '../helpers/parser';
import {
  ErrorObject,
  FetchingSchemaInterface,
  isFetchingSchemaInterface,
} from '../types';
import { generateLlmsFiles, LlmsFiles, LlmsOptions } from './index';

export interface LlmsFromSpecOptions extends LlmsOptions {
  /** Passed to the AsyncAPI parser, like the component's `parserOptions`. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  parserOptions?: any;
}

/**
 * Thrown when the spec cannot be parsed. `details` holds the same error
 * object the component shows, including validation errors and locations.
 */
export class AsyncApiParseError extends Error {
  readonly details: ErrorObject;

  constructor(details: ErrorObject) {
    const problems = (details.validationErrors ?? []).map((problem) => {
      const pointer = problem.location?.jsonPointer;
      return pointer ? `${problem.title} (at ${pointer})` : problem.title;
    });
    const detail = problems.length > 0 ? problems.join('; ') : details.detail;
    super(detail ? `${details.title}: ${detail}` : details.title);
    // Builds that target ES5 lose the subclass prototype when extending
    // Error; restore it so `instanceof AsyncApiParseError` works.
    Object.setPrototypeOf(this, AsyncApiParseError.prototype);
    this.name = 'AsyncApiParseError';
    this.details = details;
  }
}

/**
 * Parses a spec with the same parser setup the component uses (including the
 * Avro, OpenAPI and Protobuf schema parsers) and generates every llms file
 * for it. See `generateLlmsFiles` for the result.
 *
 * `spec` is the YAML or JSON text, the spec as an object, or
 * `{ url, requestOptions }` to fetch it.
 *
 * Throws `AsyncApiParseError` when the spec is invalid.
 */
export async function generateLlmsFilesFromSpec(
  spec: string | Record<string, unknown> | FetchingSchemaInterface,
  options: LlmsFromSpecOptions = {},
): Promise<LlmsFiles> {
  const parserOptions: unknown = options.parserOptions;
  const result = isFetchingSchemaInterface(spec)
    ? await Parser.parseFromUrl(spec, parserOptions)
    : await Parser.parse(spec, parserOptions);

  if (!result.asyncapi) {
    throw new AsyncApiParseError(
      result.error ?? {
        type: 'unknown',
        title: 'The AsyncAPI document could not be parsed',
      },
    );
  }
  return generateLlmsFiles(result.asyncapi, options);
}
