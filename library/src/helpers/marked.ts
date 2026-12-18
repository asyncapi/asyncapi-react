import { marked } from 'marked';

// @ts-expect-error no types exists
import hljs from 'highlight.js/lib/core';

// @ts-expect-error no types exists
import json from 'highlight.js/lib/languages/json';
// eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
hljs.registerLanguage('json', json);

// @ts-expect-error no types exists
import yaml from 'highlight.js/lib/languages/yaml';
// eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call
hljs.registerLanguage('yaml', yaml);

// @ts-expect-error no types exists
import bash from 'highlight.js/lib/languages/bash';
// eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
hljs.registerLanguage('bash', bash);

// Languages of the operation code samples (see `examples/`).
// @ts-expect-error no types exists
import javascript from 'highlight.js/lib/languages/javascript';
// eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
hljs.registerLanguage('javascript', javascript);

// @ts-expect-error no types exists
import python from 'highlight.js/lib/languages/python';
// eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
hljs.registerLanguage('python', python);

// @ts-expect-error no types exists
import rust from 'highlight.js/lib/languages/rust';
// eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
hljs.registerLanguage('rust', rust);

// @ts-expect-error no types exists
import go from 'highlight.js/lib/languages/go';
// eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
hljs.registerLanguage('go', go);

const markedOptions: marked.MarkedOptions = {
  langPrefix: 'hljs language-',
  highlight: (code, language) => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
    if (!hljs.getLanguage(language)) {
      return code;
    }
    try {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
      return hljs.highlight(code, { language }).value;
    } catch (e) {
      return code;
    }
  },
};

export function renderMarkdown(content: string): string {
  return marked(content, markedOptions);
}

export { hljs };
