import { formatLocal, SAFE_URL, taskView } from './task-view'
import { type ExportFile, type ExportList, type ExportOptions, fileName } from './types'

/**
 * Readable Markdown (spec: "Markdown is readable"): lists as headings, tasks
 * as checkboxes, checklist items nested, details indented. Plain templating,
 * so no package is needed (ADR 0012).
 */

/** Backslash-escapes characters that would change Markdown structure. */
export function escapeMarkdown(text: string): string {
  return text
    .replace(/[\\`*_[\]#<>|~]/g, (char) => `\\${char}`)
    .replace(/^(\s*)([-+])(\s)/, '$1\\$2$3')
    .replace(/^(\s*\d+)([.)])(\s)/, '$1\\$2$3')
    .replace(/\r?\n/g, ' ')
}

const box = (checked: boolean) => (checked ? '[x]' : '[ ]')

export function toMarkdown(lists: readonly ExportList[], options: ExportOptions): ExportFile {
  const out: string[] = []
  for (const { list, tasks } of lists) {
    out.push(`# ${escapeMarkdown(list.name)}`, '')
    if (tasks.length === 0) out.push('_No tasks._', '')
    for (const task of tasks) {
      const view = taskView(task, options.timeZone)
      out.push(`- ${box(view.completed)} ${escapeMarkdown(view.title) || '(untitled)'}`)
      const details: [string, string | undefined][] = [
        ['Status', view.completed || view.status === 'Not started' ? undefined : view.status],
        ['Importance', view.importance === 'Normal' ? undefined : view.importance],
        ['Due', formatLocal(view.due) || undefined],
        ['Starts', formatLocal(view.start) || undefined],
        ['Reminder', view.reminder],
        ['Repeats', view.repeats],
        ['Completed', view.completedAt],
        ['Categories', view.categories.join(', ') || undefined],
        ['Attachments (not copied)', view.attachments.join(', ') || undefined],
      ]
      for (const [label, value] of details) {
        if (value) out.push(`  - ${label}: ${escapeMarkdown(value)}`)
      }
      for (const link of view.links) {
        const text = escapeMarkdown(link.name ?? link.url)
        // Only web and mail links are clickable; anything else stays plain text.
        out.push(
          SAFE_URL.test(link.url)
            ? `  - Link: [${text}](<${link.url.replace(/[<>]/g, encodeURIComponent)}>)`
            : `  - Link: ${text}${link.name ? ` (${escapeMarkdown(link.url)})` : ''}`,
        )
      }
      for (const item of view.checklist) {
        out.push(`  - ${box(item.checked)} ${escapeMarkdown(item.text)}`)
      }
      if (view.notes) {
        out.push('')
        // Notes stay as written, but `<` and `>` are escaped so viewers never render HTML.
        for (const line of view.notes.split('\n'))
          out.push(line ? `  > ${line.replace(/[<>]/g, (c) => `\\${c}`)}` : '  >')
        out.push('')
      }
    }
    out.push('')
  }
  return {
    name: fileName('markdown', options),
    mimeType: 'text/markdown;charset=utf-8',
    content: `${out
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()}\n`,
  }
}
