import {
  type ListMapping,
  type ListTarget,
  type LossField,
  type LossHandling,
  type LossNote,
  type MappingOptions,
  mapTask,
  type SourceTask,
  toIanaZone,
} from '../domain'
import type { TaskPayload } from '../ports'
import { keys, type MigrationAccounts } from './journal'

/**
 * Builds the migration plan: everything that will be written, in order, with
 * stable operation keys and expected losses. Pure — the review step renders
 * it before anything is written (spec: migration-run "Review before writing").
 */

export interface PlanOptions extends MappingOptions {
  includeCompleted: boolean
}

export interface PlanInput {
  accounts: MigrationAccounts
  /** Selected lists only, in display order, with all their source tasks. */
  lists: ReadonlyArray<{ mapping: ListMapping; tasks: readonly SourceTask[] }>
  options: PlanOptions
}

export interface PlannedSubtask {
  key: string
  sourceId: string
  payload: TaskPayload
}

export interface PlannedTask {
  key: string
  sourceId: string
  payload: TaskPayload
  subtasks: PlannedSubtask[]
  losses: LossNote[]
}

export interface PlannedList {
  key: string
  sourceId: string
  sourceName: string
  target: ListTarget
  /** Another selected list would create a Google list with the same name. */
  duplicateName: boolean
  tasks: PlannedTask[]
}

export interface LossTotal {
  field: LossField
  handling: LossHandling
  /** Tasks affected. */
  tasks: number
  /** Items affected (e.g. attachments); equals `tasks` for one-per-task fields. */
  items: number
}

export interface PlanTotals {
  lists: number
  newLists: number
  tasks: number
  subtasks: number
  /** Create requests to Google, for the review step's estimate. */
  writeRequests: number
}

export interface MigrationPlan {
  accounts: MigrationAccounts
  lists: PlannedList[]
  totals: PlanTotals
  losses: LossTotal[]
}

const normalizeName = (name: string) => name.trim().normalize('NFC').toLocaleLowerCase()

export function plan(input: PlanInput): MigrationPlan {
  const { accounts, options } = input
  if (!toIanaZone(options.timeZone)) {
    throw new RangeError(`Unknown time zone: ${options.timeZone}`)
  }

  const newListNames = input.lists
    .filter(({ mapping }) => mapping.target.kind === 'new')
    .map(({ mapping }) => normalizeName(mapping.target.kind === 'new' ? mapping.target.title : ''))
  const duplicates = new Set(newListNames.filter((name, i) => newListNames.indexOf(name) !== i))

  const lossTotals = new Map<string, LossTotal>()
  const lists: PlannedList[] = input.lists.map(({ mapping, tasks }) => {
    const listId = mapping.source.id
    const plannedTasks = tasks
      .filter((task) => options.includeCompleted || task.status !== 'completed')
      .map((task): PlannedTask => {
        const { target, losses } = mapTask(task, options)
        for (const loss of losses) {
          const id = `${loss.field}:${loss.handling}`
          const total = lossTotals.get(id) ?? { ...loss, tasks: 0, items: 0 }
          total.tasks += 1
          total.items += loss.count
          lossTotals.set(id, total)
        }
        const { subtasks, ...payload } = target
        return {
          key: keys.task(accounts, listId, task.id),
          sourceId: task.id,
          payload,
          subtasks: subtasks.map((sub) => ({
            key: keys.subtask(accounts, listId, task.id, sub.sourceId),
            sourceId: sub.sourceId,
            payload: { title: sub.title, notes: '', status: sub.status },
          })),
          losses,
        }
      })
    return {
      key: keys.list(accounts, listId),
      sourceId: listId,
      sourceName: mapping.source.name,
      target: mapping.target,
      duplicateName:
        mapping.target.kind === 'new' && duplicates.has(normalizeName(mapping.target.title)),
      tasks: plannedTasks,
    }
  })

  const newLists = lists.filter((list) => list.target.kind === 'new').length
  const taskCount = lists.reduce((sum, list) => sum + list.tasks.length, 0)
  const subtaskCount = lists.reduce(
    (sum, list) => sum + list.tasks.reduce((s, task) => s + task.subtasks.length, 0),
    0,
  )

  return {
    accounts,
    lists,
    totals: {
      lists: lists.length,
      newLists,
      tasks: taskCount,
      subtasks: subtaskCount,
      writeRequests: newLists + taskCount + subtaskCount,
    },
    losses: [...lossTotals.values()],
  }
}
