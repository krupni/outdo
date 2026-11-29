import { describe, expect, it } from 'vitest'
import { decodeEntities, htmlToText } from './html'

describe('htmlToText', () => {
  it.each([
    ['plain text stays as is', 'Buy milk', 'Buy milk'],
    ['paragraphs become lines', '<p>First</p><p>Second</p>', 'First\nSecond'],
    ['<br> variants break lines', 'a<br>b<br/>c<BR />d', 'a\nb\nc\nd'],
    ['whitespace collapses like in a browser', '<p>  lots   of\n\n  space </p>', 'lots of space'],
    [
      'inline tags keep their text',
      '<p>Call <b>Anna</b> at <a href="x">noon</a></p>',
      'Call Anna at noon',
    ],
    ['divs are blocks', '<div>one</div><div>two</div>', 'one\ntwo'],
    ['at most one blank line', '<p>a</p><p></p><p></p><br><br><br><p>b</p>', 'a\n\nb'],
  ])('%s', (_name, html, expected) => {
    expect(htmlToText(html)).toBe(expected)
  })

  it('drops head, styles, scripts and comments from a full To Do document', () => {
    const html = `<html><head><meta charset="utf-8"><style>p{color:red}</style><title>x</title></head>
      <body><!-- note --><p>Pick up keys</p><script>alert(1)</script></body></html>`
    expect(htmlToText(html)).toBe('Pick up keys')
  })

  it('renders unordered and ordered lists', () => {
    const html =
      '<p>Shopping:</p><ul><li>milk</li><li>bread</li></ul><ol><li>wash</li><li>dry</li></ol>'
    expect(htmlToText(html)).toBe('Shopping:\n- milk\n- bread\n1. wash\n2. dry')
  })

  it('indents nested lists', () => {
    const html = '<ul><li>fruit<ul><li>apples</li><li>pears</li></ul></li><li>bread</li></ul>'
    expect(htmlToText(html)).toBe('- fruit\n  - apples\n  - pears\n- bread')
  })

  it('decodes entities after removing tags, so escaped markup stays text', () => {
    expect(htmlToText('<p>Tom &amp; Jerry &lt;3 &#169; &#x1F600;&nbsp;!</p>')).toBe(
      'Tom & Jerry <3 © 😀 !',
    )
    expect(htmlToText('&lt;b&gt;not bold&lt;/b&gt;')).toBe('<b>not bold</b>')
  })

  it('separates table cells with spaces and rows with lines', () => {
    const html = '<table><tr><th>Item</th><th>Qty</th></tr><tr><td>milk</td><td>2</td></tr></table>'
    expect(htmlToText(html)).toBe('Item Qty\nmilk 2')
  })

  it('returns an empty string for empty markup', () => {
    expect(htmlToText('<html><body><p> </p></body></html>')).toBe('')
  })
})

describe('decodeEntities', () => {
  it('leaves unknown and invalid entities untouched', () => {
    expect(decodeEntities('&bogus; &#0; &#xFFFFFFF;')).toBe('&bogus; &#0; &#xFFFFFFF;')
  })
})
