/** Made-up To Do data for export tests — never real content. */
import type { SourceList, SourceTask } from '../../models'
import type { ExportList, ExportOptions } from '../types'

export const options: ExportOptions = {
  timeZone: 'Europe/Berlin',
  exportedAt: '2026-03-10T09:00:00.000Z',
}

export function task(id: string, overrides: Partial<SourceTask> = {}): SourceTask {
  return {
    id,
    title: id,
    status: 'notStarted',
    importance: 'normal',
    categories: [],
    checklist: [],
    links: [],
    attachments: [],
    ...overrides,
  }
}

export const richTask = task('rich', {
  title: 'Plan the trip',
  status: 'inProgress',
  importance: 'high',
  body: { contentType: 'html', content: '<p>Book hotel</p><p>Call "Anna", then Bob</p>' },
  due: { dateTime: '2026-03-09T23:00:00.0000000', timeZone: 'UTC' },
  start: { dateTime: '2026-03-01T23:00:00.0000000', timeZone: 'UTC' },
  reminder: { dateTime: '2026-03-08T07:00:00.0000000', timeZone: 'UTC' },
  recurrence: {
    pattern: { type: 'weekly', interval: 2, daysOfWeek: ['monday', 'thursday'] },
    range: { type: 'noEnd' },
  },
  categories: ['Travel', 'Family'],
  createdAt: '2026-01-05T22:30:00Z',
  checklist: [
    { id: 'c1', text: 'milk', checked: true },
    { id: 'c2', text: 'bread', checked: false },
  ],
  links: [{ url: 'https://example.com/booking', name: 'Booking' }],
  attachments: ['ticket.pdf'],
})

export const doneTask = task('done', {
  title: 'Renew passport',
  status: 'completed',
  completedAt: { dateTime: '2026-02-01T08:00:00.0000000', timeZone: 'UTC' },
})

export const travelList: SourceList = { id: 'L1', name: 'Travel', kind: 'regular', shared: false }
export const emptyList: SourceList = { id: 'L2', name: 'Empty', kind: 'regular', shared: true }

export const lists: ExportList[] = [
  { list: travelList, tasks: [richTask, doneTask] },
  { list: emptyList, tasks: [] },
]
