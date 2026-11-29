import { convert } from 'html-to-text'

/**
 * Converts the HTML that Microsoft To Do stores in task bodies into readable
 * plain text for Google Tasks notes, using html-to-text (a real HTML parser,
 * htmlparser2) — no DOM needed, so it also runs in plain Node (ADR 0012).
 */

const OPTIONS: Parameters<typeof convert>[1] = {
  wordwrap: false,
  selectors: [
    // Links: keep the text only; URLs from bodies are not needed in notes.
    { selector: 'a', options: { ignoreHref: true } },
    { selector: 'img', format: 'skip' },
    { selector: 'p', options: { leadingLineBreaks: 1, trailingLineBreaks: 1 } },
    { selector: 'ul', options: { itemPrefix: '- ', leadingLineBreaks: 1, trailingLineBreaks: 1 } },
    { selector: 'ol', options: { leadingLineBreaks: 1, trailingLineBreaks: 1 } },
    ...(['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const).map((selector) => ({
      selector,
      options: { uppercase: false, leadingLineBreaks: 1, trailingLineBreaks: 1 },
    })),
    { selector: 'table', format: 'dataTable', options: { uppercaseHeaderCells: false } },
  ],
}

export function htmlToText(html: string): string {
  return convert(html, OPTIONS)
    .split('\n')
    .map((line) => line.replace(/\s+$/, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
