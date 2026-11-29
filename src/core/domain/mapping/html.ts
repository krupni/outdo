/**
 * Converts the HTML that Microsoft To Do stores in task bodies into readable
 * plain text for Google Tasks notes. No DOM: this runs in plain Node too.
 *
 * Supported: paragraphs and other block elements, <br>, ordered and unordered
 * (nested) lists, named and numeric entities. Everything else is reduced to
 * its text; scripts, styles and the <head> are removed entirely.
 */

const BLOCK_TAGS = new Set([
  'address',
  'article',
  'aside',
  'blockquote',
  'div',
  'dl',
  'dd',
  'dt',
  'figcaption',
  'footer',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'header',
  'hr',
  'li',
  'ol',
  'p',
  'pre',
  'section',
  'table',
  'tr',
  'ul',
])

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  laquo: '«',
  raquo: '»',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  bull: '•',
  middot: '·',
  copy: '©',
  reg: '®',
  trade: '™',
  euro: '€',
}

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (entity, code: string) => {
    if (code.startsWith('#')) {
      const isHex = code[1] === 'x' || code[1] === 'X'
      const value = Number.parseInt(code.slice(isHex ? 2 : 1), isHex ? 16 : 10)
      return Number.isFinite(value) && value > 0 && value <= 0x10ffff
        ? String.fromCodePoint(value)
        : entity
    }
    return NAMED_ENTITIES[code.toLowerCase()] ?? entity
  })
}

interface ListState {
  ordered: boolean
  counter: number
}

const TAG = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b[^>]*?(\/?)>/g

export function htmlToText(html: string): string {
  const cleaned = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(head|script|style|title)\b[\s\S]*?<\/\1\s*>/gi, '')

  const lists: ListState[] = []
  let out = ''
  let cursor = 0

  const appendText = (raw: string) => {
    // HTML whitespace collapses to single spaces.
    const text = raw.replace(/\s+/g, ' ')
    if (!text.trim()) {
      if (text && out && !out.endsWith('\n') && !out.endsWith(' ')) out += ' '
      return
    }
    out += out === '' || out.endsWith('\n') ? text.trimStart() : text
  }
  const newline = () => {
    out = out.replace(/ +$/, '')
    if (out && !out.endsWith('\n')) out += '\n'
  }

  for (const match of cleaned.matchAll(TAG)) {
    appendText(cleaned.slice(cursor, match.index))
    cursor = match.index + match[0].length

    const closing = match[1] === '/'
    const name = (match[2] ?? '').toLowerCase()

    if (name === 'br') {
      out = out.replace(/ +$/, '')
      out += '\n'
      continue
    }
    if (name === 'ul' || name === 'ol') {
      newline()
      if (closing) lists.pop()
      else lists.push({ ordered: name === 'ol', counter: 0 })
      continue
    }
    if (name === 'li' && !closing) {
      newline()
      const list = lists.at(-1)
      const depth = Math.max(lists.length - 1, 0)
      let marker = '- '
      if (list?.ordered) {
        list.counter += 1
        marker = `${list.counter}. `
      }
      out += '  '.repeat(depth) + marker
      continue
    }
    if (name === 'td' || name === 'th') {
      // Table cells on one row are separated by a space.
      if (!closing && out && !out.endsWith('\n') && !out.endsWith(' ')) out += ' '
      continue
    }
    if (BLOCK_TAGS.has(name)) newline()
  }
  appendText(cleaned.slice(cursor))

  return decodeEntities(out)
    .split('\n')
    .map((line) => line.replace(/\s+$/, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
