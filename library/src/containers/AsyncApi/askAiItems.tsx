import React from 'react';

import { DropdownMenuItem } from '../../components/DropdownMenu';
import {
  ClaudeIcon,
  CopyIcon,
  DocumentIcon,
  OpenAiIcon,
} from '../../components/icons';
import { AiConfig } from '../../config/config';
import {
  CHAT_PROVIDERS,
  ChatProvider,
  absoluteUrl,
  chatPrompt,
  chatUrl,
} from '../../helpers/ai';
import { copyToClipboard, openTextInNewTab } from '../../helpers/clipboard';
import { useTransientStatus } from '../../hooks/useTransientStatus';

export const STATUS = {
  copied: 'Copied as Markdown',
  copiedForChat: 'Docs copied. Paste them into the chat.',
  copiedMcp: 'MCP config copied',
  copiedPrompt: 'Agent prompt copied',
  copyFailed: 'Copy failed',
  viewFailed: 'Could not open a new tab',
};

export const DEFAULT_ASK_AI_LABEL = 'Ask AI';

const CHAT_ICONS: Record<ChatProvider, React.ReactNode> = {
  chatgpt: <OpenAiIcon />,
  claude: <ClaudeIcon />,
};

const DEFAULT_CHAT_PROVIDERS: ChatProvider[] = ['chatgpt', 'claude'];

/** What an "Ask AI" menu works on: the whole document or one operation. */
export interface AskAiSubject {
  /** Used in chat prompts, e.g. `Streetlights API 1.0.0`. */
  name: string;
  /** Builds the Markdown; called only when an item needs it. */
  getMarkdown: () => string;
  /** Where this subject's Markdown is hosted, if it is. */
  markdownUrl?: string;
  /** What chats are asked to read. Defaults to `markdownUrl`. */
  readUrl?: string;
}

export interface AskAiActions {
  status: string | undefined;
  setStatus: (message: string) => void;
  /** Copies `text` and reports the result in the status. */
  copy: (text: string, success: string) => void;
}

export function useAskAiActions(): AskAiActions {
  const [status, setStatus] = useTransientStatus();
  const copy = (text: string, success: string) => {
    // Called straight from the click, so the clipboard write starts while
    // the page still has focus, even if a link then opens a new tab.
    copyToClipboard(text)
      .then((copied) => setStatus(copied ? success : STATUS.copyFailed))
      .catch(() => setStatus(STATUS.copyFailed));
  };
  return { status, setStatus, copy };
}

/** "Open in ChatGPT", "Open in Claude", ... */
export function chatItems(
  subject: AskAiSubject,
  ai: AiConfig,
  { copy }: AskAiActions,
): DropdownMenuItem[] {
  const hostedUrl = subject.readUrl ?? subject.markdownUrl;
  // Chats run on another site, so they need the full URL.
  const readUrl = hostedUrl ? absoluteUrl(hostedUrl) : undefined;
  return (ai.chatProviders ?? DEFAULT_CHAT_PROVIDERS)
    .filter((provider) => provider in CHAT_PROVIDERS)
    .map((provider) => ({
      id: `chat-${provider}`,
      label: `Open in ${CHAT_PROVIDERS[provider].label}`,
      icon: CHAT_ICONS[provider],
      href: chatUrl(provider, chatPrompt(subject.name, readUrl)),
      newTab: true,
      onSelect: readUrl
        ? undefined
        : () => copy(subject.getMarkdown(), STATUS.copiedForChat),
    }));
}

/** "View as Markdown" and "Copy as Markdown". */
export function markdownItems(
  subject: AskAiSubject,
  { copy, setStatus }: AskAiActions,
): DropdownMenuItem[] {
  return [
    {
      id: 'view-markdown',
      label: 'View as Markdown',
      icon: <DocumentIcon />,
      // The hosted file has a real, shareable address. Without one, show the
      // Markdown built here in a temporary `blob:` tab.
      ...(subject.markdownUrl
        ? { href: subject.markdownUrl, newTab: true }
        : {
            onSelect: () => {
              if (!openTextInNewTab(subject.getMarkdown())) {
                setStatus(STATUS.viewFailed);
              }
            },
          }),
    },
    {
      id: 'copy-markdown',
      label: 'Copy as Markdown',
      icon: <CopyIcon />,
      onSelect: () => copy(subject.getMarkdown(), STATUS.copied),
    },
  ];
}
