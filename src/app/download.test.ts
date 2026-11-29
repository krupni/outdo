import { afterEach, describe, expect, it, vi } from 'vitest'
import { REVOKE_AFTER_MS, saveFile } from './download'

describe('saveFile (task 3.1)', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it('downloads through a temporary link and revokes the object URL', async () => {
    vi.useFakeTimers()
    const create = vi.fn((_blob: Blob) => 'blob:relist/1')
    const revoke = vi.fn()
    URL.createObjectURL = create
    URL.revokeObjectURL = revoke
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const clicks: HTMLAnchorElement[] = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clicks.push(this)
    })

    saveFile({ name: 'tasks.csv', mimeType: 'text/csv;charset=utf-8', content: 'a,b' })

    expect(clicks).toHaveLength(1)
    expect(clicks[0]?.download).toBe('tasks.csv')
    expect(clicks[0]?.href).toBe('blob:relist/1')
    expect(document.querySelector('a')).toBeNull() // link removed again
    const blob = create.mock.calls[0]?.[0]
    expect(blob?.type).toBe('text/csv;charset=utf-8')
    expect(await blob?.text()).toBe('a,b')

    expect(revoke).not.toHaveBeenCalled()
    vi.advanceTimersByTime(REVOKE_AFTER_MS - 1)
    expect(revoke).not.toHaveBeenCalled() // early revoke cancels downloads in some browsers
    vi.advanceTimersByTime(1)
    expect(revoke).toHaveBeenCalledWith('blob:relist/1')
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('keeps binary content (zip) byte for byte', async () => {
    const create = vi.fn((_blob: Blob) => 'blob:relist/2')
    URL.createObjectURL = create
    URL.revokeObjectURL = vi.fn()
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    saveFile({
      name: 'a.zip',
      mimeType: 'application/zip',
      content: new Uint8Array([80, 75, 3, 4]),
    })

    const blob = create.mock.calls[0]?.[0]
    expect([...new Uint8Array((await blob?.arrayBuffer()) ?? new ArrayBuffer(0))]).toEqual([
      80, 75, 3, 4,
    ])
  })
})
