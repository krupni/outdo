import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { allowedOrigins } from '../../csp.config'
import { App } from './App'
import { microsoftServices } from './composition'
import { strings } from './strings'
import { FakeMicrosoftAuth } from './testing/fakeAuth'

const GRAPH = 'https://graph.microsoft.com/v1.0'

/** Minimal Graph To Do responses; made-up content only. */
function graph(url: URL): unknown {
  if (url.pathname === '/v1.0/me/todo/lists') {
    return {
      value: [{ id: 'L1', displayName: 'Groceries', isShared: false, wellknownListName: 'none' }],
    }
  }
  if (url.pathname.endsWith('/tasks')) {
    return {
      value: ['t1', 't2'].map((id) => ({
        id,
        title: `Task ${id}`,
        status: id === 't2' ? 'completed' : 'notStarted',
        importance: 'normal',
        isReminderOn: false,
        hasAttachments: false,
        categories: [],
        createdDateTime: '2026-01-05T22:30:00Z',
        lastModifiedDateTime: '2026-01-06T08:00:00Z',
        body: { content: '', contentType: 'text' },
        checklistItems: [],
        linkedResources: [],
      })),
    }
  }
  return { value: [] }
}

/** Fake sign-in that also hands the Graph client a token, like the MSAL adapter. */
class FakeMicrosoftSession extends FakeMicrosoftAuth {
  async getAccessToken() {
    return 'test-token'
  }
}

describe('privacy claims stay true (task 6.2, spec: statements stay true)', () => {
  const fetchSpy = vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(input instanceof Request ? input.url : String(input))
    return new Response(JSON.stringify(graph(url)), {
      headers: { 'content-type': 'application/json' },
    })
  })
  let clicked: string[]

  beforeEach(() => {
    clicked = []
    fetchSpy.mockClear()
    vi.stubGlobal('fetch', fetchSpy)
    vi.stubGlobal(
      'URL',
      Object.assign(class extends URL {}, {
        createObjectURL: vi.fn(() => 'blob:relist-test'),
        revokeObjectURL: vi.fn(),
      }),
    )
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clicked.push(this.href)
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('goes start → connect → download CSV with the real Graph client, no cookies, no foreign origins', async () => {
    render(<App services={microsoftServices(new FakeMicrosoftSession())} />)
    await userEvent.click(screen.getByRole('button', { name: strings.microsoft.connect }))
    await screen.findByText(strings.chooseLists.summary(1, 2))
    await userEvent.click(screen.getByRole('button', { name: strings.choose.download('CSV') }))
    await screen.findByRole('status')

    expect(clicked).toEqual(['blob:relist-test'])
    expect(document.cookie).toBe('')
    // Lists, counts and full reads all went through fetch…
    expect(fetchSpy.mock.calls.length).toBeGreaterThanOrEqual(3)
    // …and only to origins in the Content Security Policy allowlist.
    const allowed = new Set([window.location.origin, ...allowedOrigins['connect-src']])
    for (const [input] of fetchSpy.mock.calls) {
      const url = new URL(input instanceof Request ? input.url : String(input))
      expect(allowed).toContain(url.origin)
      expect(url.href.startsWith(GRAPH)).toBe(true)
    }
  })
})
