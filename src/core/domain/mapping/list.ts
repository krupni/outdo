import type { ListTarget, SourceList, TargetListRef } from '../models'

/**
 * Decides where each Microsoft To Do list goes in Google Tasks
 * (spec: migration-mapping "List mapping", "Flagged-email list excluded by
 * default"; spec: google-tasks-target "Name conflict detected").
 */

export interface ListMappingOptions {
  /** Put the To Do default list into Google's default list ("My Tasks"). */
  defaultListToGoogleDefault: boolean
}

export interface ListMapping {
  source: SourceList
  /** Initial checkbox state in the list-selection step. */
  selectedByDefault: boolean
  target: ListTarget
  /** Existing Google list with the same name; the review step asks what to do. */
  conflict?: TargetListRef
}

export type ConflictChoice = 'createNew' | 'mergeIntoExisting'

const sameName = (a: string, b: string) =>
  a.trim().normalize('NFC').toLocaleLowerCase() === b.trim().normalize('NFC').toLocaleLowerCase()

export function mapLists(
  sources: SourceList[],
  existing: TargetListRef[],
  options: ListMappingOptions = { defaultListToGoogleDefault: true },
): ListMapping[] {
  return sources.map((source) => {
    const selectedByDefault = source.kind !== 'flaggedEmails'
    if (source.kind === 'default' && options.defaultListToGoogleDefault) {
      return { source, selectedByDefault, target: { kind: 'googleDefault' } }
    }
    const conflict = existing.find((list) => sameName(list.title, source.name))
    return {
      source,
      selectedByDefault,
      // Default for a conflict is a separate new list (spec: migration-run).
      target: { kind: 'new', title: source.name.trim() },
      ...(conflict ? { conflict } : {}),
    }
  })
}

/** Applies the user's choice for a list whose name already exists in Google Tasks. */
export function resolveConflict(mapping: ListMapping, choice: ConflictChoice): ListMapping {
  if (!mapping.conflict) return mapping
  const target: ListTarget =
    choice === 'mergeIntoExisting'
      ? { kind: 'existing', id: mapping.conflict.id, title: mapping.conflict.title }
      : { kind: 'new', title: mapping.source.name.trim() }
  return { ...mapping, target }
}
