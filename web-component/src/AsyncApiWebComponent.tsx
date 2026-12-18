/* eslint-disable react/no-unescaped-entities */
import * as React from 'react';
// @ts-expect-error no types exists
import { register } from 'web-react-components';
import AsyncApiComponent, {
  AsyncApiProps,
  FetchingSchemaInterface,
} from '@asyncapi/react-component';

/**
 * Angular 11.0.7 running in 'production mode + enforced stricter type
    checking and stricter bundle budgets' mode showed requirement of explicit
    definition of conditions, hence slightly visually excessive code.
    Both undefined and 'undefined' are used because first has typeof
    'undefined' and the second has typeof 'string'. And these differences do
    matter and work differently in current Angular's usecase, because Angular
    calls 'AsyncApiWebComponent.prototype.render' multiple times for each
    property specified in function 'register', assigning primitive type
    `undefined` to undefined properties first time and assigning string
    `'undefined'` each next time.  
 */
function retrieveSchemaProp(
  props: AsyncApiWebComponentProps,
): FetchingSchemaInterface {
  let schemaUrl = props.schemaUrl;
  let schemaFetchOptions = props.schemaFetchOptions;

  if (!schemaUrl || schemaUrl === 'undefined') {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-explicit-any
    schemaUrl = undefined as any;
  }
  if (!schemaFetchOptions) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-explicit-any
    schemaFetchOptions = undefined as any;
  }

  let schema = props.schema || {};
  if (schemaUrl) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const schemaRequestOptions = schemaFetchOptions
      ? JSON.parse(JSON.stringify(schemaFetchOptions))
      : (schema as FetchingSchemaInterface).requestOptions ?? {};
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    schema = { url: schemaUrl, requestOptions: schemaRequestOptions };
  }

  return schema as FetchingSchemaInterface; // NOSONAR
}

export interface AsyncApiWebComponentProps extends AsyncApiProps {
  cssImportPath?: string;
  schemaFetchOptions?: RequestInit;
  schemaUrl: string;
}

export class AsyncApiWebComponent extends React.Component<AsyncApiWebComponentProps> {
  private previousRequest?: {
    schema: FetchingSchemaInterface;
    optionsKey: string | RequestInit | undefined;
    parserOptions: unknown;
    timestamp: number;
  };

  private getSchemaForRender(): FetchingSchemaInterface {
    const schema = retrieveSchemaProp(this.props);

    if (!schema.url) {
      this.previousRequest = undefined;
      return schema;
    }

    const now = Date.now();
    const previous = this.previousRequest;
    const parserOptions: unknown = this.props.config?.parserOptions;

    // Explicit fetch options are already normalized through JSON.
    // Preserve reference identity for options supplied directly via schema,
    // since they may contain non-serializable values such as AbortSignal.
    const optionsKey =
      this.props.schemaUrl &&
      this.props.schemaUrl !== 'undefined' &&
      this.props.schemaFetchOptions
        ? JSON.stringify(schema.requestOptions)
        : (this.props.schema as FetchingSchemaInterface | undefined)
            ?.requestOptions;

    // Deduplicate the request rather than suppressing the entire render.
    if (
      previous &&
      previous.schema.url === schema.url &&
      previous.optionsKey === optionsKey &&
      previous.parserOptions === parserOptions &&
      now - previous.timestamp < 25
    ) {
      return previous.schema;
    }

    this.previousRequest = {
      schema,
      optionsKey,
      parserOptions,
      timestamp: now,
    };

    return schema;
  }

  render() {
    const props = this.props;
    const finalCssImportPath = props.cssImportPath ?? 'assets/default.min.css';
    const schema = this.getSchemaForRender();

    return (
      <>
        <style>{`@import '${finalCssImportPath}';`}</style>
        <AsyncApiComponent {...this.props} schema={schema} />
      </>
    );
  }
}

// eslint-disable-next-line @typescript-eslint/no-unsafe-call
register(AsyncApiWebComponent, 'asyncapi-component', [
  'schema',
  'schemaFetchOptions',
  'schemaUrl',
  'config',
  'cssImportPath',
]);
