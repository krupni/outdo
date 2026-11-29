import { describe, expect, it } from 'vitest'
import { ProviderError, type SourceList, type SourceTask } from '../domain'
import { FakeSourceReader } from '../testing/fakes'
import { Discovery } from './discovery'

const list = (id: string, name: string, kind: SourceList['kind'] = 'regular'): SourceList => ({
  id,
  name,
  kind,
  shared: false,
})

const task = (id: string, status: SourceTask['status'] = 'notStarted'): SourceTask => ({
  id,
  title: id,
  status,
  importance: 'normal',
  categories: [],
  checklist: [],
  links: [],
  attachments: [],
})

const lists = [
  list('L1', 'Tasks', 'default'),
  list('L2', 'Work'),
  list('L3', 'Flagged', 'flaggedEmails'),
]
const tasks = {
  L1: [task('a'), task('b', 'completed')],
  L2: [task('c')],
  L3: [],
}

describe('Discovery', () => {
  it('reads every list and counts its tasks (spec: lists shown after sign-in)', async () => {
    const discovery = new Discovery(new FakeSourceReader(lists, tasks))
    expect(discovery.getSnapshot().status).toBe('idle')
    await discovery.start()
    const snapshot = discovery.getSnapshot()
    expect(snapshot.status).toBe('ready')
    expect(snapshot.lists.map((l) => [l.list.name, l.state, l.total, l.completed])).toEqual([
      ['Tasks', 'ready', 2, 1],
      ['Work', 'ready', 1, 0],
      ['Flagged', 'ready', 0, 0],
    ])
    expect(discovery.tasks('L1')?.map((t) => t.id)).toEqual(['a', 'b'])
  })

  it('shows lists before their counts arrive', async () => {
    const reader = new FakeSourceReader(lists, tasks)
    const discovery = new Discovery(reader)
    const seen: string[] = []
    discovery.subscribe(() => {
      const { lists: current } = discovery.getSnapshot()
      if (current.length > 0) seen.push(current.map((l) => l.state[0]).join(''))
    })
    await discovery.start()
    expect(seen[0]).toBe('lll') // names first, all still loading
    expect(seen.at(-1)).toBe('rrr')
  })

  it('is started once even if asked twice', async () => {
    const reader = new FakeSourceReader(lists, tasks)
    const discovery = new Discovery(reader)
    await Promise.all([discovery.start(), discovery.start()])
    expect(reader.readCalls).toEqual(['L1', 'L2', 'L3'])
  })

  it('marks a list that cannot be read and lets the user retry it (spec: persistent failure)', async () => {
    const reader = new FakeSourceReader(lists, tasks)
    const original = reader.readTasks.bind(reader)
    let failWork = true
    reader.readTasks = async (id) => {
      if (id === 'L2' && failWork) {
        throw new ProviderError('transient', 'down', { provider: 'microsoft', status: 503 })
      }
      return original(id)
    }
    const discovery = new Discovery(reader)
    await discovery.start()
    expect(discovery.getSnapshot().status).toBe('ready')
    expect(discovery.getSnapshot().lists[1]).toMatchObject({
      state: 'failed',
      error: { kind: 'transient', provider: 'microsoft', status: 503 },
    })
    expect(discovery.tasks('L2')).toBeUndefined()

    failWork = false
    await discovery.retry('L2')
    expect(discovery.getSnapshot().lists[1]).toMatchObject({ state: 'ready', total: 1 })
  })

  it('stops and asks for sign-in when the token is gone', async () => {
    const reader = new FakeSourceReader(lists, tasks)
    reader.readTasks = async () => {
      throw new ProviderError('auth', 'expired', {
        provider: 'microsoft',
        reason: 'signInRequired',
      })
    }
    const discovery = new Discovery(reader)
    await discovery.start()
    expect(discovery.getSnapshot()).toMatchObject({ status: 'failed', reauth: 'microsoft' })
    expect(reader.readCalls).toHaveLength(0) // stopped at the first list
  })

  it('reports when the lists themselves cannot be read, and can start over', async () => {
    const reader = new FakeSourceReader(lists, tasks)
    const original = reader.readLists.bind(reader)
    reader.readLists = async () => {
      throw new ProviderError('transient', 'down', { provider: 'microsoft' })
    }
    const discovery = new Discovery(reader)
    await discovery.start()
    expect(discovery.getSnapshot()).toMatchObject({
      status: 'failed',
      lists: [],
      error: { kind: 'transient' },
    })

    reader.readLists = original
    await discovery.restart()
    expect(discovery.getSnapshot().status).toBe('ready')
  })
})
