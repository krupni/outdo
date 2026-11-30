import { describe, expect, it } from 'vitest'
import type { ExportFormat } from '@/core/domain'
import { DEFAULT_DESTINATION, DESTINATIONS, isFileFormat } from './destinations'

describe('destinations (task 2.1)', () => {
  it('lists the six destinations in spec order', () => {
    expect(DESTINATIONS.map((d) => d.id)).toEqual([
      'google',
      'csv',
      'json',
      'markdown',
      'ical',
      'todoist',
    ])
  })

  it('has an entry with name and hint for every export format', () => {
    const formats: ExportFormat[] = ['json', 'csv', 'markdown', 'ical', 'todoist']
    for (const format of formats) {
      const entry = DESTINATIONS.find((d) => d.id === format)
      expect(entry?.name).toBeTruthy()
      expect(entry?.hint).toBeTruthy()
    }
  })

  it('says Todoist leaves out completed tasks', () => {
    expect(DESTINATIONS.find((d) => d.id === 'todoist')?.hint).toMatch(
      /completed tasks are left out/i,
    )
  })

  it('defaults to CSV and tells files from Google', () => {
    expect(DEFAULT_DESTINATION).toBe('csv')
    expect(isFileFormat('google')).toBe(false)
    expect(isFileFormat('ical')).toBe(true)
  })
})
