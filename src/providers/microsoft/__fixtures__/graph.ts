/**
 * Microsoft Graph v1.0 To Do responses for tests. Shapes follow the Graph
 * reference (todoTaskList, todoTask, checklistItem, linkedResource,
 * patternedRecurrence); all content is made up — never paste real data here.
 */

import { HttpResponse, http } from 'msw/http'

export const GRAPH = 'https://graph.microsoft.com/v1.0'

export const listsPage1 = {
  '@odata.context': `${GRAPH}/$metadata#users('me')/todo/lists`,
  value: [
    {
      '@odata.etag': 'W/"etag-1"',
      displayName: 'Tasks',
      isOwner: true,
      isShared: false,
      wellknownListName: 'defaultList',
      id: 'list-default',
    },
    {
      '@odata.etag': 'W/"etag-2"',
      displayName: 'Flagged email',
      isOwner: true,
      isShared: false,
      wellknownListName: 'flaggedEmails',
      id: 'list-flagged',
    },
  ],
  '@odata.nextLink': `${GRAPH}/me/todo/lists?$skiptoken=page2`,
}

export const listsPage2 = {
  value: [
    {
      displayName: 'Groceries',
      isOwner: false,
      isShared: true,
      wellknownListName: 'none',
      id: 'list-groceries',
    },
    {
      displayName: 'From the future',
      isShared: false,
      wellknownListName: 'unknownFutureValue',
      id: 'list-future',
    },
  ],
}

type Json = Record<string, unknown>

/** A todoTask as Graph returns it, with defaults for every field we read. */
export function todoTask(id: string, overrides: Json = {}): Json {
  return {
    '@odata.etag': `W/"${id}"`,
    importance: 'normal',
    isReminderOn: false,
    status: 'notStarted',
    title: `Task ${id}`,
    createdDateTime: '2026-01-05T22:30:00.1234567Z',
    lastModifiedDateTime: '2026-01-06T08:00:00.0000000Z',
    hasAttachments: false,
    categories: [],
    id,
    body: { content: '', contentType: 'text' },
    ...overrides,
  }
}

export const richTask = todoTask('task-rich', {
  title: 'Plan the trip',
  importance: 'high',
  status: 'waitingOnOthers',
  isReminderOn: true,
  hasAttachments: true,
  categories: ['Travel'],
  body: {
    content: '<html><body><p>Book <b>hotel</b></p><ul><li>passport</li></ul></body></html>',
    contentType: 'html',
  },
  dueDateTime: { dateTime: '2026-03-09T23:00:00.0000000', timeZone: 'UTC' },
  startDateTime: { dateTime: '2026-03-01T23:00:00.0000000', timeZone: 'UTC' },
  reminderDateTime: { dateTime: '2026-03-08T07:00:00.0000000', timeZone: 'UTC' },
  recurrence: {
    pattern: {
      type: 'weekly',
      interval: 2,
      month: 0,
      dayOfMonth: 0,
      daysOfWeek: ['monday', 'thursday'],
      firstDayOfWeek: 'sunday',
      index: 'first',
    },
    range: {
      type: 'noEnd',
      startDate: '2026-03-02',
      endDate: '0001-01-01',
      recurrenceTimeZone: 'UTC',
      numberOfOccurrences: 0,
    },
  },
  checklistItems: [
    {
      displayName: 'Passport',
      createdDateTime: '2026-01-05T22:31:00Z',
      isChecked: true,
      id: 'check-1',
    },
    {
      displayName: 'Tickets',
      createdDateTime: '2026-01-05T22:32:00Z',
      isChecked: false,
      id: 'check-2',
    },
  ],
  linkedResources: [
    {
      webUrl: 'https://example.com/booking/123',
      applicationName: 'Example Travel',
      displayName: 'Booking 123',
      externalId: 'booking-123',
      id: 'link-1',
    },
    { applicationName: 'Outlook', displayName: 'Email', externalId: 'mail-1', id: 'link-2' },
  ],
})

export const completedTask = todoTask('task-done', {
  title: 'Renew passport',
  status: 'completed',
  completedDateTime: { dateTime: '2026-02-01T00:00:00.0000000', timeZone: 'UTC' },
  checklistItems: [],
  linkedResources: [],
})

export const attachmentsPage = {
  value: [
    { '@odata.type': '#microsoft.graph.taskFileAttachment', id: 'att-1', name: 'ticket.pdf' },
    { '@odata.type': '#microsoft.graph.taskFileAttachment', id: 'att-2', name: 'map.png' },
  ],
}

/** A sub-request of a Graph JSON batch, as Relist sends it. */
export interface BatchSub {
  id: string
  method: string
  url: string
}

/**
 * Fake `POST /$batch`: runs every sub-request against the other registered
 * handlers (msw intercepts the inner fetch), like Graph does, and reports
 * each sub-request so tests can check it is a GET.
 */
export function batchHandler(onSub: (sub: BatchSub) => void = () => {}) {
  return http.post(`${GRAPH}/$batch`, ({ request }) => answerBatch(request, onSub))
}

/** The body of the fake `$batch` answer, for handlers that wrap it. */
export async function answerBatch(
  request: Request,
  onSub: (sub: BatchSub) => void = () => {},
): Promise<Response> {
  const { requests } = (await request.json()) as { requests: BatchSub[] }
  const responses = await Promise.all(
    requests.map(async (sub) => {
      onSub(sub)
      const response = await fetch(GRAPH + sub.url, { method: sub.method })
      const body = await response.json().catch(() => undefined)
      return {
        id: sub.id,
        status: response.status,
        headers: Object.fromEntries(response.headers),
        body,
      }
    }),
  )
  return HttpResponse.json({ responses })
}
