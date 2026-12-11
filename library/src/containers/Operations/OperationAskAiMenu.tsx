import React, { useMemo } from 'react';
import { OperationInterface } from '@asyncapi/parser';

import { DropdownMenu, DropdownMenuItem } from '../../components/DropdownMenu';
import { CopyIcon, SparklesIcon } from '../../components/icons';
import { useConfig, useSpec } from '../../contexts';
import { siblingUrl } from '../../helpers/ai';
import { getOperationExamples } from '../../examples';
import { operationFilePath } from '../../llms';
import { operationToMarkdown } from '../../markdown';
import { declaredOperationId } from '../../markdown/sections/operations';
import {
  AskAiSubject,
  DEFAULT_ASK_AI_LABEL,
  STATUS,
  chatItems,
  markdownItems,
  useAskAiActions,
} from '../AsyncApi/askAiItems';

interface Props {
  operation: OperationInterface;
  channelName: string;
}

/**
 * A compact "Ask AI" menu for one operation: open it in AI chats, view or
 * copy it as Markdown, or copy a prompt for an AI agent.
 */
export const OperationAskAiMenu: React.FunctionComponent<Props> = ({
  operation,
  channelName,
}) => {
  const asyncapi = useSpec();
  const config = useConfig();
  const actions = useAskAiActions();
  const ai = config.ai ?? {};

  const filePath = useMemo(
    () => operationFilePath(asyncapi, operation),
    [asyncapi, operation],
  );
  const id = declaredOperationId(asyncapi, operation);
  const info = asyncapi.info();
  const label = id ? `the "${id}" operation` : `the ${channelName} operation`;
  const menuLabel = ai.label ?? DEFAULT_ASK_AI_LABEL;

  // Operation files sit next to the document's Markdown, as
  // `generateLlmsFiles` writes them.
  const hostedBase = ai.markdownUrl ?? ai.llmsTxtUrl;
  const markdownUrl =
    hostedBase && filePath ? siblingUrl(hostedBase, filePath) : undefined;
  const markdownOptions = {
    config,
    schemaDepth: config.markdown?.schemaDepth,
  };

  const subject: AskAiSubject = {
    name: `${label} of ${info.title()} ${info.version()}`,
    getMarkdown: () =>
      operationToMarkdown(asyncapi, operation, markdownOptions),
    markdownUrl,
  };

  const agentItems: DropdownMenuItem[] = [
    {
      id: 'copy-agent-prompt',
      label: 'Copy agent prompt',
      icon: <CopyIcon />,
      onSelect: () =>
        actions.copy(
          getOperationExamples(asyncapi, operation, {
            ...markdownOptions,
            targets: config.examples?.languages,
          }).agentPrompt,
          STATUS.copiedPrompt,
        ),
    },
  ];

  return (
    <DropdownMenu
      label={menuLabel}
      accessibleLabel={`${menuLabel} about ${id ?? channelName}`}
      icon={<SparklesIcon />}
      size="compact"
      sections={[
        chatItems(subject, ai, actions),
        markdownItems(subject, actions),
        agentItems,
      ]}
      status={actions.status}
    />
  );
};
