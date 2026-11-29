import { describe, expect, it } from 'vitest'
import type { SourceTask } from '../models'
import { doneTask, richTask, task } from './__fixtures__/lists'
import { formatLocal, SAFE_URL, taskView } from './task-view'

describe('taskView', () => {
  it('reads a task with no optional fields', () => {
    expect(taskView(task('bare', { title: '  Bare  ' }), 'Europe/Berlin')).toEqual({
      title: 'Bare',
      status: 'Not started',
      completed: false,
      importance: 'Normal',
      categories: [],
      notes: '',
      checklist: [],
      links: [],
      attachments: [],
    })
  })

  it('shows dates in the user zone (rich task, Berlin)', () => {
    const view = taskView(richTask, 'Europe/Berlin')
    expect(view).toMatchObject({
      title: 'Plan the trip',
      status: 'In progress',
      importance: 'High',
      due: { date: '2026-03-10' },
      start: { date: '2026-03-02' },
      reminder: '2026-03-08 08:00 (Europe/Berlin)',
      repeats: 'every 2 weeks on Monday and Thursday',
      created: '2026-01-05',
      notes: 'Book hotel\nCall "Anna", then Bob',
      checklist: [
        { text: 'milk', checked: true },
        { text: 'bread', checked: false },
      ],
    })
  })

  it.each<[string, string, string]>([
    ['UTC', 'UTC', '2026-02-01 08:00 (UTC)'],
    ['Berlin', 'Europe/Berlin', '2026-02-01 09:00 (Europe/Berlin)'],
    ['Tokyo', 'Asia/Tokyo', '2026-02-01 17:00 (Asia/Tokyo)'],
    ['New York', 'America/New_York', '2026-02-01 03:00 (America/New_York)'],
  ])('converts the completion time to %s', (_name, zone, expected) => {
    const view = taskView(doneTask, zone)
    expect(view.completed).toBe(true)
    expect(view.status).toBe('Completed')
    expect(view.completedAt).toBe(expected)
  })

  it.each<[string, SourceTask['body'], string]>([
    ['plain text, trimmed', { contentType: 'text', content: '  hello\nworld  ' }, 'hello\nworld'],
    ['HTML as text', { contentType: 'html', content: '<p>a</p><p>b &amp; c</p>' }, 'a\nb & c'],
    ['empty HTML', { contentType: 'html', content: '<p></p>' }, ''],
  ])('reads the body: %s', (_name, body, expected) => {
    expect(taskView(task('t', { body }), 'UTC').notes).toBe(expected)
  })

  it('does not share arrays with the source task', () => {
    const view = taskView(richTask, 'UTC')
    view.categories.push('x')
    view.links.push({ url: 'y' })
    expect(richTask.categories).toEqual(['Travel', 'Family'])
    expect(richTask.links).toHaveLength(1)
  })
})

describe('formatLocal', () => {
  it.each([
    [undefined, ''],
    [{ date: '2026-03-10' }, '2026-03-10'],
    [{ date: '2026-03-10', time: '09:30' }, '2026-03-10 09:30'],
    [{ date: '2026-03-10', time: '09:30', zone: 'UTC' }, '2026-03-10 09:30 (UTC)'],
  ])('%j → %s', (value, expected) => {
    expect(formatLocal(value)).toBe(expected)
  })
})

describe('SAFE_URL', () => {
  it.each([
    ['https://example.com', true],
    ['HTTP://example.com', true],
    ['mailto:a@example.com', true],
    ['javascript:alert(1)', false],
    ['data:text/html,x', false],
    ['file:///etc/passwd', false],
    ['  https://example.com', false],
  ])('%s → %s', (url, safe) => {
    expect(SAFE_URL.test(url)).toBe(safe)
  })
})
