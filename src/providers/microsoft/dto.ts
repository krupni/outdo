import * as v from 'valibot'

/**
 * Valibot schemas for the Microsoft Graph v1.0 To Do responses we read
 * (ADR 0004). Only fields we use are declared; unknown fields are dropped.
 * Graph enums that may grow ("unknownFutureValue") fall back to a safe value
 * instead of failing the whole read.
 */

const nullishString = v.nullish(v.string())

export const DateTimeTimeZone = v.object({
  dateTime: v.string(),
  timeZone: v.string(),
})

const Weekday = v.picklist([
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
])

export const Recurrence = v.object({
  pattern: v.object({
    type: v.string(),
    interval: v.nullish(v.number(), 1),
    month: v.nullish(v.number(), 0),
    dayOfMonth: v.nullish(v.number(), 0),
    daysOfWeek: v.nullish(v.array(Weekday), []),
    index: v.nullish(v.string(), 'first'),
  }),
  range: v.object({
    type: v.string(),
    startDate: nullishString,
    endDate: nullishString,
    numberOfOccurrences: v.nullish(v.number(), 0),
  }),
})

export const ChecklistItem = v.object({
  id: v.string(),
  displayName: v.nullish(v.string(), ''),
  isChecked: v.nullish(v.boolean(), false),
})

export const LinkedResource = v.object({
  webUrl: nullishString,
  displayName: nullishString,
  applicationName: nullishString,
})

export const TodoTaskList = v.object({
  id: v.string(),
  displayName: v.nullish(v.string(), ''),
  isShared: v.nullish(v.boolean(), false),
  wellknownListName: v.fallback(
    v.nullish(v.picklist(['none', 'defaultList', 'flaggedEmails']), 'none'),
    'none',
  ),
})

export const TodoTask = v.object({
  id: v.string(),
  title: v.nullish(v.string(), ''),
  body: v.nullish(
    v.object({
      content: v.nullish(v.string(), ''),
      contentType: v.fallback(v.picklist(['text', 'html']), 'text'),
    }),
  ),
  status: v.fallback(
    v.picklist(['notStarted', 'inProgress', 'completed', 'waitingOnOthers', 'deferred']),
    'notStarted',
  ),
  importance: v.fallback(v.picklist(['low', 'normal', 'high']), 'normal'),
  isReminderOn: v.nullish(v.boolean(), false),
  reminderDateTime: v.nullish(DateTimeTimeZone),
  dueDateTime: v.nullish(DateTimeTimeZone),
  startDateTime: v.nullish(DateTimeTimeZone),
  completedDateTime: v.nullish(DateTimeTimeZone),
  recurrence: v.nullish(Recurrence),
  categories: v.nullish(v.array(v.string()), []),
  createdDateTime: nullishString,
  hasAttachments: v.nullish(v.boolean(), false),
  /** Present only when requested with $expand; may be cut off (then the nextLink is set). */
  checklistItems: v.nullish(v.array(ChecklistItem)),
  'checklistItems@odata.nextLink': v.optional(v.string()),
  linkedResources: v.nullish(v.array(LinkedResource)),
  'linkedResources@odata.nextLink': v.optional(v.string()),
})

export const AttachmentName = v.object({ name: nullishString })

/** For counting: only what $select=id,status returns. */
export const TaskStatusOnly = v.object({
  id: v.string(),
  status: v.fallback(v.string(), 'notStarted'),
})

/** One page of a Graph collection. */
export function page<T extends v.GenericSchema>(item: T) {
  return v.object({
    value: v.array(item),
    '@odata.nextLink': v.optional(v.string()),
  })
}

export type TodoTaskListDto = v.InferOutput<typeof TodoTaskList>
export type TodoTaskDto = v.InferOutput<typeof TodoTask>
export type RecurrenceDto = v.InferOutput<typeof Recurrence>
export type ChecklistItemDto = v.InferOutput<typeof ChecklistItem>
export type LinkedResourceDto = v.InferOutput<typeof LinkedResource>
