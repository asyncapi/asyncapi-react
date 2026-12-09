import { escapeCell, fence, inlineCode, nestMarkdown } from '../utils';

describe('markdown utils', () => {
  describe('fence', () => {
    test('uses three backticks by default', () => {
      expect(fence('{}', 'json')).toBe('```json\n{}\n```');
    });

    test('uses a longer fence than any backtick run in the content', () => {
      const content = 'before\n````\ninside\n````\nafter';
      expect(fence(content)).toBe(`\`\`\`\`\`\n${content}\n\`\`\`\`\``);
    });
  });

  describe('inlineCode', () => {
    test('wraps plain text in single backticks', () => {
      expect(inlineCode('user/signedup')).toBe('`user/signedup`');
    });

    test('handles text containing backticks', () => {
      expect(inlineCode('a`b')).toBe('``a`b``');
      expect(inlineCode('`a')).toBe('`` `a ``');
    });
  });

  describe('escapeCell', () => {
    test('escapes pipes and joins lines', () => {
      expect(escapeCell('a | b\n  c')).toBe('a \\| b c');
    });

    test('drops blank lines and handles Windows line breaks', () => {
      expect(escapeCell('a\r\n\r\n  b  \n')).toBe('a b');
    });

    test('stays fast on long runs of spaces', () => {
      const start = Date.now();
      escapeCell(`a${' '.repeat(50000)}b`);
      expect(Date.now() - start).toBeLessThan(500);
    });

    test('keeps backslashes as they are', () => {
      expect(escapeCell('[A-Z\\s]+')).toBe('[A-Z\\s]+');
    });

    test('returns an empty string for undefined', () => {
      expect(escapeCell(undefined)).toBe('');
    });
  });

  describe('nestMarkdown', () => {
    test('shifts headings below the given level', () => {
      expect(nestMarkdown('# Title\ntext\n## Sub', 3)).toBe(
        '### Title\ntext\n#### Sub',
      );
    });

    test('leaves headings that are already deep enough', () => {
      expect(nestMarkdown('### Title', 3)).toBe('### Title');
    });

    test('ignores lines inside fenced code blocks', () => {
      const text = '# Title\n```bash\n# a shell comment\n```';
      expect(nestMarkdown(text, 2)).toBe(
        '## Title\n```bash\n# a shell comment\n```',
      );
    });

    test('never goes past level 6', () => {
      expect(nestMarkdown('# A\n#### B', 5)).toBe('##### A\n###### B');
    });

    test('returns undefined for undefined', () => {
      expect(nestMarkdown(undefined, 2)).toBeUndefined();
    });
  });
});
