import AsyncApiComponent from './containers/AsyncApi/AsyncApi';
import AsyncApiComponentWP from './containers/AsyncApi/Standalone';

export type { AsyncApiProps } from './containers/AsyncApi/AsyncApi';
export type {
  AiConfig,
  ConfigInterface,
  ExamplesConfig,
  MarkdownConfig,
} from './config/config';
export type { ChatProvider, McpServerConfig } from './helpers/ai';
export {
  PLUGIN_EVENT_READY,
  PLUGIN_EVENT_ERROR,
  PLUGINEVENTS,
} from './constants';
export { PluginSlot, PayloadType } from './types';
export type {
  FetchingSchemaInterface,
  ErrorObject,
  ExtensionComponentProps,
  AsyncApiPlugin,
  PluginAPI,
  PluginContext,
  PluginErrorPayload,
  PluginInstance,
  ComponentSlotProps,
  SlotContext,
  SlotContextMap,
  OperationSlotContext,
  InfoSlotContext,
} from './types';

export {
  documentToMarkdown,
  operationToMarkdown,
  schemaToMarkdown,
  schemaToRows,
} from './markdown';
export { generateLlmsFiles, generateLlmsTxt } from './llms';
export { getOperationExamples } from './examples';
export type {
  CodeSample,
  OperationExamples,
  OperationExamplesOptions,
  SkippedSample,
} from './examples';
export type { LlmsFiles, LlmsOptions } from './llms';
export { AsyncApiParseError, generateLlmsFilesFromSpec } from './llms/fromSpec';
export type { LlmsFromSpecOptions } from './llms/fromSpec';
export type {
  MarkdownOptions,
  SchemaRow,
  SchemaToMarkdownOptions,
} from './markdown';

import { hljs } from './helpers';

export { AsyncApiComponentWP, hljs };
export default AsyncApiComponent;
