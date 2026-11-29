import type {
  LossField,
  LossHandling,
  LossNote,
  MappedTask,
  MappingOptions,
  SourceTask,
  SourceTaskStatus,
  TargetSubtask,
} from '../models'
import {
  instantToLocalDate,
  type LocalDateTime,
  toGoogleDueDate,
  toLocalDateTime,
  zonedToInstant,
} from './dates'
import { htmlToText } from './html'
import { recurrenceToText } from './recurrence'

/** Google Tasks field limits (characters). */
export const GOOGLE_LIMITS = { title: 1024, notes: 8192 } as const

export const TRUNCATED_MARKER = '[truncated]'
export const METADATA_HEADER = '— Migrated from Microsoft To Do —'

const STATUS_LABELS: Partial<Record<SourceTaskStatus, string>> = {
  inProgress: 'In progress',
  waitingOnOthers: 'Waiting on others',
  deferred: 'Deferred',
}

/** Cuts `text` to at most `max` UTF-16 units, ending with the marker; never splits a surrogate pair. */
export function truncate(text: string, max: number, marker = TRUNCATED_MARKER): string {
  if (text.length <= max) return text
  const safeSlice = (value: string, length: number) => {
    const cut = value.slice(0, Math.max(length, 0))
    return /[\uD800-\uDBFF]$/.test(cut) ? cut.slice(0, -1) : cut
  }
  const suffix = ` ${marker}`
  // No room for the marker: plain cut.
  if (max <= suffix.length) return safeSlice(text, max)
  return `${safeSlice(text, max - suffix.length).trimEnd()}${suffix}`
}

class Losses {
  readonly notes: LossNote[] = []
  add(field: LossField, handling: LossHandling, count = 1) {
    if (count > 0) this.notes.push({ field, handling, count })
  }
}

interface DetailLine {
  text: string
  field: LossField
  count?: number
  /** Kept even when "keep extra details" is off (required by the spec). */
  always?: boolean
}

const withZone = (time: string, zone?: string) => (zone ? `${time} (${zone})` : time)

function collectDetails(
  task: SourceTask,
  options: MappingOptions,
  due?: LocalDateTime,
): DetailLine[] {
  const lines: DetailLine[] = []
  const statusLabel = STATUS_LABELS[task.status]
  if (statusLabel) lines.push({ text: `Status: ${statusLabel}`, field: 'status', always: true })
  if (due?.time) {
    lines.push({
      text: `Due time: ${withZone(due.time, due.zone)}`,
      field: 'dueTime',
      always: true,
    })
  }
  // Google Tasks has no start date: keep it as text, read like a due date.
  const start = task.start ? toGoogleDueDate(task.start, options.timeZone) : undefined
  if (start) {
    const when = start.time ? `${start.date} ${withZone(start.time, start.zone)}` : start.date
    lines.push({ text: `Starts: ${when}`, field: 'startDate' })
  }
  if (task.importance === 'high') lines.push({ text: 'Important', field: 'importance' })
  if (task.recurrence) {
    lines.push({ text: `Repeats: ${recurrenceToText(task.recurrence)}`, field: 'recurrence' })
  }
  if (task.reminder) {
    const local = toLocalDateTime(task.reminder, options.timeZone)
    if (local) {
      const when = local.time ? `${local.date} ${withZone(local.time, local.zone)}` : local.date
      lines.push({ text: `Reminder: ${when}`, field: 'reminder' })
    }
  }
  if (task.categories.length > 0) {
    lines.push({ text: `Categories: ${task.categories.join(', ')}`, field: 'categories' })
  }
  const created = task.createdAt && instantToLocalDate(task.createdAt, options.timeZone)
  if (created) lines.push({ text: `Created: ${created}`, field: 'createdAt' })
  const links = task.links.filter((link) => link.url)
  if (links.length > 0) {
    const text = links
      .map((link) => (link.name ? `Link: ${link.name} — ${link.url}` : `Link: ${link.url}`))
      .join('\n')
    lines.push({ text, field: 'links', count: links.length })
  }
  if (task.attachments.length > 0) {
    lines.push({
      text: `Attachments (not copied): ${task.attachments.join(', ')}`,
      field: 'attachments',
      count: task.attachments.length,
    })
  }
  return lines
}

function bodyText(task: SourceTask): string {
  if (!task.body) return ''
  return task.body.contentType === 'html' ? htmlToText(task.body.content) : task.body.content.trim()
}

/**
 * Converts one To Do task into a Google Tasks task (spec: migration-mapping).
 * Notes are composed as: full title (if truncated) · body · checklist (if
 * subtasks are off) · metadata block. The checklist therefore comes before
 * the metadata. Only the body is shortened when the notes exceed Google's
 * limit, so the metadata survives.
 */
export function mapTask(task: SourceTask, options: MappingOptions): MappedTask {
  const losses = new Losses()

  // Title
  let title = task.title.trim()
  let fullTitle = ''
  if (title.length > GOOGLE_LIMITS.title) {
    // Capped so a huge title cannot push the metadata out of the notes.
    fullTitle = truncate(`Full title: ${title}`, GOOGLE_LIMITS.notes / 2)
    title = truncate(title, GOOGLE_LIMITS.title)
    losses.add('title', 'truncated')
  }

  // Status and dates
  const completed = task.status === 'completed'
  const due = task.due ? toGoogleDueDate(task.due, options.timeZone) : undefined
  const completedAt = completed && task.completedAt ? zonedToInstant(task.completedAt) : undefined

  // Checklist
  if (options.subtasks) {
    const long = task.checklist.filter((item) => item.text.trim().length > GOOGLE_LIMITS.title)
    losses.add('title', 'truncated', long.length)
  }
  const subtasks: TargetSubtask[] = options.subtasks
    ? task.checklist.map((item) => ({
        sourceId: item.id,
        title: truncate(item.text.trim(), GOOGLE_LIMITS.title),
        status: item.checked ? 'completed' : 'needsAction',
      }))
    : []
  const checklistText = options.subtasks
    ? ''
    : task.checklist.map((item) => `[${item.checked ? 'x' : ' '}] ${item.text.trim()}`).join('\n')

  // Metadata block
  const details = collectDetails(task, options, due)
  const kept: string[] = []
  for (const detail of details) {
    const keep = detail.always || options.keepDetails
    if (detail.field === 'attachments') {
      losses.add('attachments', 'notCopied', detail.count)
    } else {
      losses.add(detail.field, keep ? 'keptAsText' : 'dropped', detail.count)
    }
    if (keep) kept.push(detail.text)
  }
  // With details off, the lines the spec always requires (status, due time)
  // are added as plain lines: no metadata block (spec: metadata disabled).
  const metadata =
    kept.length === 0
      ? ''
      : options.keepDetails
        ? `${METADATA_HEADER}\n${kept.join('\n')}`
        : kept.join('\n')

  // Notes, within the limit
  let body = bodyText(task)
  const join = (parts: string[]) => parts.filter(Boolean).join('\n\n')
  let notes = join([fullTitle, body, checklistText, metadata])
  if (notes.length > GOOGLE_LIMITS.notes) {
    losses.add('notes', 'truncated')
    const fixedLength = join([fullTitle, 'x', checklistText, metadata]).length - 1
    const room = GOOGLE_LIMITS.notes - fixedLength
    body = room > TRUNCATED_MARKER.length + 1 ? truncate(body, room) : ''
    notes = truncate(join([fullTitle, body, checklistText, metadata]), GOOGLE_LIMITS.notes)
  }

  return {
    target: {
      title,
      notes,
      status: completed ? 'completed' : 'needsAction',
      ...(due ? { due: due.date } : {}),
      ...(completedAt ? { completedAt } : {}),
      subtasks,
    },
    losses: losses.notes,
  }
}
