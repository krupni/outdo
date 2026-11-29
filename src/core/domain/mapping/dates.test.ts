import { describe, expect, it } from 'vitest'
import { toGoogleDueDate, toIanaZone, toLocalDateTime, zonedToInstant } from './dates'

describe('toIanaZone', () => {
  it.each([
    ['Pacific Standard Time', 'America/Los_Angeles'],
    ['Russian Standard Time', 'Europe/Moscow'],
    ['W. Europe Standard Time', 'Europe/Berlin'],
    ['UTC', 'UTC'],
    ['Etc/UTC', 'UTC'],
    ['Europe/Moscow', 'Europe/Moscow'],
    ['  Asia/Tokyo ', 'Asia/Tokyo'],
  ])('%s → %s', (zone, iana) => {
    expect(toIanaZone(zone)).toBe(iana)
  })

  it('returns undefined for unknown zones', () => {
    expect(toIanaZone('Mars Standard Time')).toBeUndefined()
  })
})

describe('toGoogleDueDate', () => {
  it('keeps a midnight due date in its own zone regardless of the user zone (spec scenario)', () => {
    const due = { dateTime: '2026-03-10T00:00:00.0000000', timeZone: 'Pacific Standard Time' }
    for (const userZone of ['Pacific/Honolulu', 'Asia/Tokyo', 'Europe/Moscow', 'UTC']) {
      expect(toGoogleDueDate(due, userZone)).toEqual({ date: '2026-03-10' })
    }
  })

  // Graph returns To Do due dates as local midnight converted to UTC.
  it.each([
    ['Europe/Moscow (UTC+3)', 'Europe/Moscow', '2026-03-09T21:00:00.0000000'],
    ['Asia/Kolkata (UTC+5:30)', 'Asia/Kolkata', '2026-03-09T18:30:00.0000000'],
    ['Pacific/Kiritimati (UTC+14)', 'Pacific/Kiritimati', '2026-03-09T10:00:00.0000000'],
    [
      'America/New_York (EDT since 8 March, UTC-4)',
      'America/New_York',
      '2026-03-10T04:00:00.0000000',
    ],
    ['Pacific/Honolulu (UTC-10)', 'Pacific/Honolulu', '2026-03-10T10:00:00.0000000'],
  ])('recovers the date from UTC for %s', (_name, userZone, dateTime) => {
    expect(toGoogleDueDate({ dateTime, timeZone: 'UTC' }, userZone)).toEqual({
      date: '2026-03-10',
    })
  })

  it('handles daylight saving time', () => {
    // New York is UTC-4 in July: local midnight is 04:00 UTC.
    const due = { dateTime: '2026-07-15T04:00:00.0000000', timeZone: 'UTC' }
    expect(toGoogleDueDate(due, 'America/New_York')).toEqual({ date: '2026-07-15' })
  })

  it('keeps a real time of day in the user zone', () => {
    const due = { dateTime: '2026-03-10T14:30:00.0000000', timeZone: 'UTC' }
    expect(toGoogleDueDate(due, 'Europe/Berlin')).toEqual({
      date: '2026-03-10',
      time: '15:30',
      zone: 'Europe/Berlin',
    })
  })

  it('keeps a non-UTC value in its own zone even if the user zone crosses midnight', () => {
    const due = { dateTime: '2026-03-10T23:30:00', timeZone: 'Pacific Standard Time' }
    expect(toGoogleDueDate(due, 'Asia/Tokyo')).toEqual({
      date: '2026-03-10',
      time: '23:30',
      zone: 'America/Los_Angeles',
    })
  })

  it('accepts Windows zone names for the user zone too', () => {
    const due = { dateTime: '2026-03-09T21:00:00', timeZone: 'UTC' }
    expect(toGoogleDueDate(due, 'Russian Standard Time')).toEqual({ date: '2026-03-10' })
  })

  it('falls back to the wall-clock date when the zone is unknown', () => {
    const due = { dateTime: '2026-03-10T09:15:00', timeZone: 'Mars Standard Time' }
    expect(toGoogleDueDate(due, 'Europe/Berlin')).toEqual({ date: '2026-03-10', time: '09:15' })
  })

  it('returns undefined for malformed values', () => {
    expect(toGoogleDueDate({ dateTime: 'next tuesday', timeZone: 'UTC' }, 'UTC')).toBeUndefined()
  })
})

describe('toLocalDateTime', () => {
  it('converts a reminder to the user zone', () => {
    const reminder = { dateTime: '2026-03-10T06:00:00.0000000', timeZone: 'UTC' }
    expect(toLocalDateTime(reminder, 'Europe/Moscow')).toEqual({
      date: '2026-03-10',
      time: '09:00',
      zone: 'Europe/Moscow',
    })
  })
})

describe('zonedToInstant', () => {
  it.each([
    [{ dateTime: '2026-03-10T08:00:00.0000000', timeZone: 'UTC' }, '2026-03-10T08:00:00.000Z'],
    [
      { dateTime: '2026-07-01T12:00:00', timeZone: 'W. Europe Standard Time' },
      '2026-07-01T10:00:00.000Z',
    ],
    [{ dateTime: '2026-01-01T12:00:00', timeZone: 'Europe/Berlin' }, '2026-01-01T11:00:00.000Z'],
  ])('%j → %s', (value, instant) => {
    expect(zonedToInstant(value)).toBe(instant)
  })

  it('returns undefined for unknown zones', () => {
    expect(zonedToInstant({ dateTime: '2026-01-01T00:00:00', timeZone: 'Nowhere' })).toBeUndefined()
  })
})
