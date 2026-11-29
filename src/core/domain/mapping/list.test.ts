import { describe, expect, it } from 'vitest'
import type { SourceList, TargetListRef } from '../models'
import { mapLists, resolveConflict } from './list'

const list = (id: string, name: string, kind: SourceList['kind'] = 'regular'): SourceList => ({
  id,
  name,
  kind,
  shared: false,
})

const tasks = list('ms-default', 'Tasks', 'default')
const groceries = list('ms-1', 'Groceries')
const flagged = list('ms-flagged', 'Flagged email', 'flaggedEmails')
const googleLists: TargetListRef[] = [
  { id: 'g-default', title: 'My Tasks' },
  { id: 'g-1', title: 'groceries ' },
]

describe('mapLists', () => {
  it('creates a list with the same name for a regular list (spec: regular list)', () => {
    const [mapping] = mapLists([list('ms-2', 'Work')], googleLists)
    expect(mapping).toEqual({
      source: list('ms-2', 'Work'),
      selectedByDefault: true,
      target: { kind: 'new', title: 'Work' },
    })
  })

  it('sends the default list to the Google default list (spec: default list)', () => {
    const [mapping] = mapLists([tasks], googleLists)
    expect(mapping?.target).toEqual({ kind: 'googleDefault' })
  })

  it('can create a separate list for the default list instead', () => {
    const [mapping] = mapLists([tasks], googleLists, { defaultListToGoogleDefault: false })
    expect(mapping?.target).toEqual({ kind: 'new', title: 'Tasks' })
  })

  it('leaves the flagged-email list unselected (spec: default selection)', () => {
    const mappings = mapLists([tasks, groceries, flagged], [])
    expect(mappings.map((m) => m.selectedByDefault)).toEqual([true, true, false])
  })

  it('detects a name conflict, ignoring case and spaces, and defaults to a new list', () => {
    const [mapping] = mapLists([groceries], googleLists)
    expect(mapping?.conflict).toEqual({ id: 'g-1', title: 'groceries ' })
    expect(mapping?.target).toEqual({ kind: 'new', title: 'Groceries' })
  })
})

describe('resolveConflict', () => {
  const [conflicted] = mapLists([groceries], googleLists)
  if (!conflicted) throw new Error('fixture')

  it('merges into the existing list when asked', () => {
    expect(resolveConflict(conflicted, 'mergeIntoExisting').target).toEqual({
      kind: 'existing',
      id: 'g-1',
      title: 'groceries ',
    })
  })

  it('switches back to a new list', () => {
    const merged = resolveConflict(conflicted, 'mergeIntoExisting')
    expect(resolveConflict(merged, 'createNew').target).toEqual({ kind: 'new', title: 'Groceries' })
  })

  it('ignores the choice when there is no conflict', () => {
    const [plain] = mapLists([list('ms-3', 'Books')], googleLists)
    if (!plain) throw new Error('fixture')
    expect(resolveConflict(plain, 'mergeIntoExisting')).toBe(plain)
  })
})
