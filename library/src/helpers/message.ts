import { MessageInterface } from '@asyncapi/parser';
import { sample } from 'openapi-sampler';

import { MessageExample } from '../types';

// eslint-disable-next-line @typescript-eslint/no-extraneous-class
export class MessageHelpers {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  static generateExample(schema: any, options: any = {}) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
    const example = this.generateExampleValue(schema, options);
    return example === undefined ? '' : example;
  }

  static generateExampleValue(
    schema: Parameters<typeof sample>[0],
    options: Parameters<typeof sample>[1] = {},
  ): unknown {
    try {
      // An empty schema has no meaningful generated example.
      if (schema && Object.keys(schema).length === 0) return undefined;
      const example: unknown = this.sanitizeExample(sample(schema, options));
      return example;
    } catch (e) {
      return undefined;
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  static sanitizeExample(schema: any): any {
    if (typeof schema === 'object' && schema && !Array.isArray(schema)) {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
      return Object.entries(schema).reduce(
        (obj, [propertyName, property]) => {
          if (
            !propertyName.startsWith('x-parser-') &&
            !propertyName.startsWith('x-schema-private-')
          ) {
            obj[propertyName] = this.sanitizeExample(property);
          }
          return obj;
        },
        {} as Record<string, unknown>,
      );
    }
    return schema;
  }

  static getPayloadExamples(
    msg: MessageInterface,
  ): MessageExample[] | undefined {
    const examples = msg.examples().all();

    if (examples.some((e) => e.payload() !== undefined)) {
      const messageExamples = examples
        .flatMap((e) => {
          if (e.payload() === undefined) {
            return;
          }
          return {
            name: e.name(),
            summary: e.summary(),
            example: e.payload(),
          };
        })
        .filter(Boolean) as MessageExample[];

      if (messageExamples.length > 0) {
        return messageExamples;
      }
    }

    const payload = msg.payload();
    if (payload?.examples()) {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      return payload.examples()?.map((example) => ({ example }));
    }

    return undefined;
  }

  static getHeadersExamples(
    msg: MessageInterface,
  ): MessageExample[] | undefined {
    const examples = msg.examples().all();
    if (examples.some((e) => e.hasHeaders())) {
      const messageExamples = examples
        .flatMap((e) => {
          if (!e.hasHeaders()) {
            return;
          }
          return {
            name: e.name(),
            summary: e.summary(),
            example: e.headers(),
          };
        })
        .filter(Boolean) as MessageExample[];

      if (messageExamples.length > 0) {
        return messageExamples;
      }
    }

    const headers = msg.headers();
    if (headers?.examples()) {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      return headers.examples()?.map((example) => ({ example }));
    }
    return undefined;
  }
}
