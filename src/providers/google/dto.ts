import * as v from 'valibot'

/**
 * Valibot schemas for the Google Tasks API v1 responses we read (ADR 0004).
 * Only fields we use are declared; unknown fields are dropped.
 * Reference: https://developers.google.com/workspace/tasks/reference/rest
 */

export const TaskList = v.object({
  id: v.string(),
  title: v.nullish(v.string(), ''),
})

export const TaskListsPage = v.object({
  items: v.nullish(v.array(TaskList), []),
  nextPageToken: v.optional(v.string()),
})

export const Task = v.object({
  id: v.string(),
  title: v.nullish(v.string(), ''),
  notes: v.nullish(v.string(), ''),
  parent: v.optional(v.string()),
  deleted: v.nullish(v.boolean(), false),
})

export const TasksPage = v.object({
  items: v.nullish(v.array(Task), []),
  nextPageToken: v.optional(v.string()),
})

/** OpenID userinfo: stable account id and, with the `email` scope, the address. */
export const Userinfo = v.object({ sub: v.string(), email: v.optional(v.string()) })

/** What a create returns: we only need the new id. */
export const Created = v.object({ id: v.string() })

export type TaskListDto = v.InferOutput<typeof TaskList>
export type TaskDto = v.InferOutput<typeof Task>
