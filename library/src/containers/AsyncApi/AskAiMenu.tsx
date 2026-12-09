import React from 'react';

import { DropdownMenu, DropdownMenuItem } from '../../components/DropdownMenu';
import {
  ChatIcon,
  CodeEditorIcon,
  CopyIcon,
  DocumentIcon,
  DownloadIcon,
  ExternalLinkIcon,
  PlugIcon,
  SparklesIcon,
} from '../../components/icons';
import { useConfig, useSpec } from '../../contexts';
import {
  CHAT_PROVIDERS,
  ChatProvider,
  chatPrompt,
  chatUrl,
  cursorInstallUrl,
  mcpClientConfig,
  vscodeInstallUrl,
} from '../../helpers/ai';
import {
  copyToClipboard,
  downloadTextFile,
  openTextInNewTab,
  toFileSlug,
} from '../../helpers/clipboard';
import { useTransientStatus } from '../../hooks/useTransientStatus';
import { documentToMarkdown } from '../../markdown';

const DEFAULT_LABEL = 'Ask AI';
const DEFAULT_CHAT_PROVIDERS: ChatProvider[] = ['chatgpt', 'claude'];

export const STATUS = {
  copied: 'Copied as Markdown',
  copiedForChat: 'Docs copied. Paste them into the chat.',
  copiedMcp: 'MCP config copied',
  copyFailed: 'Copy failed',
  downloadFailed: 'Download failed',
  viewFailed: 'Could not open a new tab',
};

/**
 * The "Ask AI" menu: hand the document to AI chats and editors, or view, copy
 * and download it as Markdown.
 */
export const AskAiMenu: React.FunctionComponent = () => {
  const asyncapi = useSpec();
  const config = useConfig();
  const [status, setStatus] = useTransientStatus();
  const ai = config.ai ?? {};

  const info = asyncapi.info();
  const documentName = `${info.title()} ${info.version()}`;
  const defaultFileName = `${toFileSlug(documentName)}.md`;
  const fileName = config.markdown?.filename?.(asyncapi) ?? defaultFileName;
  const readUrl = ai.markdownUrl ?? ai.llmsTxtUrl;

  // Built on demand, so large documents cost nothing until used.
  const getMarkdown = () =>
    documentToMarkdown(asyncapi, {
      config,
      schemaDepth: config.markdown?.schemaDepth,
    });

  const copy = (text: string, success: string) => {
    // Called straight from the click, so the clipboard write starts while
    // the page still has focus, even if a link then opens a new tab.
    copyToClipboard(text)
      .then((copied) => setStatus(copied ? success : STATUS.copyFailed))
      .catch(() => setStatus(STATUS.copyFailed));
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
              copy(mcpClientConfig(ai.mcpServer), STATUS.copiedMcp);
            }
          },
        },
      ]
    : [];

  const chatItems: DropdownMenuItem[] = (
    ai.chatProviders ?? DEFAULT_CHAT_PROVIDERS
  )
    .filter((provider) => provider in CHAT_PROVIDERS)
    .map((provider) => ({
      id: `chat-${provider}`,
      label: `Open in ${CHAT_PROVIDERS[provider].label}`,
      icon: <ChatIcon />,
      href: chatUrl(provider, chatPrompt(documentName, readUrl)),
      newTab: true,
      onSelect: readUrl
        ? undefined
        : () => copy(getMarkdown(), STATUS.copiedForChat),
    }));

  const markdownItems: DropdownMenuItem[] = [
    {
      id: 'view-markdown',
      label: 'View as Markdown',
      icon: <DocumentIcon />,
      // The hosted file has a real, shareable address. Without one, show the
      // Markdown built here in a temporary `blob:` tab.
      ...(ai.markdownUrl
        ? { href: ai.markdownUrl, newTab: true }
        : {
            onSelect: () => {
              if (!openTextInNewTab(getMarkdown())) {
                setStatus(STATUS.viewFailed);
              }
            },
          }),
    },
    {
      id: 'copy-markdown',
      label: 'Copy as Markdown',
      icon: <CopyIcon />,
      onSelect: () => copy(getMarkdown(), STATUS.copied),
    },
    {
      id: 'download-markdown',
      label: 'Download as Markdown',
      icon: <DownloadIcon />,
      onSelect: () => {
        if (!downloadTextFile(fileName, getMarkdown())) {
          setStatus(STATUS.downloadFailed);
        }
      },
    },
  ];
  if (ai.llmsTxtUrl) {
    markdownItems.push({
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
          label={ai.label ?? DEFAULT_LABEL}
          icon={<SparklesIcon />}
          sections={[editorItems, chatItems, markdownItems]}
          status={status}
        />
      </div>
    </div>
  );
};
