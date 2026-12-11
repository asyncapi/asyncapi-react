import React from 'react';

import { Markdown } from './index';

interface Props {
  snippet: unknown;
  serialize?: boolean;
}

export const JSONSnippet: React.FunctionComponent<Props> = ({
  snippet,
  serialize = false,
}) => {
  if (snippet === undefined) return null;
  if (serialize || typeof snippet !== 'string') {
    // change code to markdown's json code block
    snippet = '```json\n' + JSON.stringify(snippet, undefined, 2) + '\n```';
  }

  return <Markdown>{typeof snippet === 'string' ? snippet : ''}</Markdown>;
};
