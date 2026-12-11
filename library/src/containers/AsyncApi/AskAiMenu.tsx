import React from 'react';

import { DropdownMenu, DropdownMenuItem } from '../../components/DropdownMenu';
import {
  CodeEditorIcon,
  ExternalLinkIcon,
  PlugIcon,
  SparklesIcon,
} from '../../components/icons';
import { useConfig, useSpec } from '../../contexts';
import {
  cursorInstallUrl,
  mcpClientConfig,
  vscodeInstallUrl,
} from '../../helpers/ai';
import { documentToMarkdown } from '../../markdown';
import {
  AskAiSubject,
  DEFAULT_ASK_AI_LABEL,
  STATUS,
  chatItems,
  markdownItems,
  useAskAiActions,
} from './askAiItems';

export { STATUS } from './askAiItems';

/**
 * The "Ask AI" menu: hand the document to AI chats and editors, or view, copy
 * and download it as Markdown.
 */
export const AskAiMenu: React.FunctionComponent = () => {
  const asyncapi = useSpec();
  const config = useConfig();
  const actions = useAskAiActions();
  const ai = config.ai ?? {};

  const info = asyncapi.info();
  const name = `${info.title()} ${info.version()}`;
  const subject: AskAiSubject = {
    name,
    // Built on demand, so large documents cost nothing until used.
    getMarkdown: () =>
      documentToMarkdown(asyncapi, {
        config,
        schemaDepth: config.markdown?.schemaDepth,
      }),
    markdownUrl: ai.markdownUrl,
    readUrl: ai.markdownUrl ?? ai.llmsTxtUrl,
  };

  const editorItems: DropdownMenuItem[] = ai.mcpServer
    ? [
        {
          id: 'cursor',
          label: 'Add to Cursor',
          icon: <CodeEditorIcon />,
          href: cursorInstallUrl(ai.mcpServer),
        },
        {
          id: 'vscode',
          label: 'Add to VS Code',
          icon: <CodeEditorIcon />,
          href: vscodeInstallUrl(ai.mcpServer),
        },
        {
          id: 'mcp',
          label: 'Add to other AI tools (MCP)',
          icon: <PlugIcon />,
          onSelect: () => {
            if (ai.mcpServer) {
              actions.copy(mcpClientConfig(ai.mcpServer), STATUS.copiedMcp);
            }
          },
        },
      ]
    : [];

  const fileItems = markdownItems(subject, actions);
  if (ai.llmsTxtUrl) {
    fileItems.push({
      id: 'llms-txt',
      label: 'Open llms.txt',
      icon: <ExternalLinkIcon />,
      href: ai.llmsTxtUrl,
      newTab: true,
    });
  }

  return (
    <div className="panel-item--center px-8 mb-4">
      <div className="flex justify-end">
        <DropdownMenu
          label={ai.label ?? DEFAULT_ASK_AI_LABEL}
          icon={<SparklesIcon />}
          sections={[editorItems, chatItems(subject, ai, actions), fileItems]}
          status={actions.status}
        />
      </div>
    </div>
  );
};
