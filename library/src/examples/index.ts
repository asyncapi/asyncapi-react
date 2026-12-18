import {
  AsyncAPIDocumentInterface,
  OperationInterface,
} from '@asyncapi/parser';
import { AsyncSnippet, getCompatibleTargets } from 'asyncsnippet';

import { MarkdownOptions } from '../markdown/types';
import { markdownAgentPrompt } from './agentPrompt';
import { findV3OperationId, toV3Document } from './v3Document';

const AGENT_TARGET = 'agent';

/** highlight.js language for each asyncsnippet target. */
const LANGUAGES: Record<string, string> = {
  javascript: 'javascript',
  python: 'python',
  rust: 'rust',
  go: 'go',
  shell: 'bash',
};

export interface CodeSample {
  /** `<targetId>/<clientId>`, e.g. `javascript/kafkajs`. */
  id: string;
  /** asyncsnippet target, i.e. the language, e.g. `javascript`. */
  targetId: string;
  /** asyncsnippet client, i.e. the library, e.g. `kafkajs`. */
  clientId: string;
  /** e.g. `JavaScript (kafkajs)`. */
  label: string;
  /** e.g. `JavaScript`. */
  languageLabel: string;
  /** e.g. `kafkajs`. */
  clientLabel: string;
  /** highlight.js language name. */
  language: string;
  /** Protocol the client speaks, e.g. `kafka` or `ws`. */
  protocol: string;
  code: string;
}

export interface SkippedSample {
  targetId: string;
  clientId: string;
  reason: string;
}

export interface OperationExamples {
  /** Self-contained Markdown instructions for an AI agent. */
  agentPrompt: string;
  /** Who wrote the prompt: asyncsnippet, or our Markdown for protocols it does not cover. */
  agentPromptSource: 'asyncsnippet' | 'markdown';
  /** Code that implements the operation as the document describes it. */
  samples: CodeSample[];
  /** Clients that apply to the operation but could not produce a sample. */
  skipped: SkippedSample[];
}

export interface OperationExamplesOptions extends MarkdownOptions {
  /**
   * Languages to include, by asyncsnippet target ID, e.g.
   * `['javascript', 'python']`. Defaults to every language that applies.
   */
  targets?: string[];
}

const snippets = new WeakMap<Record<string, unknown>, AsyncSnippet>();

function snippetFor(document: Record<string, unknown>): AsyncSnippet {
  let snippet = snippets.get(document);
  if (!snippet) {
    snippet = new AsyncSnippet(document as never);
    snippets.set(document, snippet);
  }
  return snippet;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function findOperation(
  asyncapi: AsyncAPIDocumentInterface,
  operation: OperationInterface | string,
): OperationInterface {
  if (typeof operation !== 'string') {
    return operation;
  }
  const found = asyncapi
    .operations()
    .all()
    .find((op) => op.id() === operation);
  if (!found) {
    throw new Error(`Operation "${operation}" was not found.`);
  }
  return found;
}

/**
 * Code samples and an agent prompt for one operation, generated with
 * asyncsnippet (https://www.npmjs.com/package/asyncsnippet).
 *
 * Samples implement the operation as documented: for a `send` operation the
 * code sends, for a `receive` operation it consumes. AsyncAPI 2.x documents
 * are converted to 3.x first. Operations over protocols asyncsnippet does not
 * cover yet get no samples, and an agent prompt built from their Markdown.
 *
 * asyncsnippet does not handle replies yet: for an operation that expects a
 * reply, the samples only send the request, and the agent prompt is built
 * from the operation's Markdown, which describes the reply.
 *
 * `operation` is the operation model or its ID. Throws if no operation has
 * that ID.
 */
export function getOperationExamples(
  asyncapi: AsyncAPIDocumentInterface,
  operation: OperationInterface | string,
  options: OperationExamplesOptions = {},
): OperationExamples {
  const found = findOperation(asyncapi, operation);
  const fallbackPrompt = () => markdownAgentPrompt(asyncapi, found, options);

  const document = toV3Document(asyncapi);
  const operationId = document
    ? findV3OperationId(asyncapi, found, document)
    : undefined;
  if (!document || !operationId) {
    return {
      agentPrompt: fallbackPrompt(),
      agentPromptSource: 'markdown',
      samples: [],
      skipped: [],
    };
  }

  const snippet = snippetFor(document);
  const targets = getCompatibleTargets(document as never, operationId);
  const samples: CodeSample[] = [];
  const skipped: SkippedSample[] = [];
  let agentPrompt: string | undefined;
  // asyncsnippet's prompt leaves out the reply, so use our Markdown prompt.
  const useSnippetPrompt = !found.reply();

  targets.forEach((target) => {
    if (target.key === AGENT_TARGET) {
      if (!useSnippetPrompt) {
        return;
      }
      try {
        agentPrompt = snippet.convert(operationId, target.key, target.default);
      } catch {
        agentPrompt = undefined;
      }
      return;
    }
    if (options.targets && !options.targets.includes(target.key)) {
      return;
    }
    target.clients.forEach((client) => {
      try {
        samples.push({
          id: `${target.key}/${client.key}`,
          targetId: target.key,
          clientId: client.key,
          label: `${target.title} (${client.title})`,
          languageLabel: target.title,
          clientLabel: client.title,
          language: LANGUAGES[target.key] ?? target.key,
          protocol: client.protocol,
          code: snippet.convert(operationId, target.key, client.key),
        });
      } catch (error) {
        skipped.push({
          targetId: target.key,
          clientId: client.key,
          reason: errorMessage(error),
        });
      }
    });
  });

  return {
    agentPrompt: agentPrompt ?? fallbackPrompt(),
    agentPromptSource: agentPrompt ? 'asyncsnippet' : 'markdown',
    samples,
    skipped,
  };
}
