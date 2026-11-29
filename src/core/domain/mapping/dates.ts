import type { IsoDate, IsoInstant, ZonedDateTime } from '../models'
import { WINDOWS_TO_IANA } from './windows-zones'

/**
 * Date handling for Microsoft Graph `dateTimeTimeZone` values.
 *
 * Graph usually returns To Do dates converted to UTC: a task due "10 March"
 * for a user in Moscow comes back as `2026-03-09T21:00:00` UTC. Microsoft To
 * Do has no due *times*, so a due value that is midnight in its own zone is
 * taken as the intended calendar date; any other value is converted to the
 * user's zone first.
 */

interface WallClock {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
}

const WALL_CLOCK = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?)?$/

function parseWallClock(value: string): WallClock | undefined {
  const m = WALL_CLOCK.exec(value.trim())
  if (!m) return undefined
  const [year, month, day, hour = 0, minute = 0, second = 0] = m
    .slice(1)
    .map((part) => (part === undefined ? undefined : Number(part)))
  if (year === undefined || month === undefined || day === undefined) return undefined
  return { year, month, day, hour, minute, second }
}

const pad = (n: number, width = 2) => String(n).padStart(width, '0')
const dateOf = (w: WallClock): IsoDate => `${pad(w.year, 4)}-${pad(w.month)}-${pad(w.day)}`
const timeOf = (w: WallClock): string => `${pad(w.hour)}:${pad(w.minute)}`
const isMidnight = (w: WallClock) => w.hour === 0 && w.minute === 0 && w.second === 0

function isValidIanaZone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone })
    return true
  } catch {
    return false
  }
}

/** Windows or IANA zone name → IANA zone, or undefined if unknown. */
export function toIanaZone(zone: string): string | undefined {
  const name = zone.trim()
  if (/^(utc|gmt|z|etc\/utc|etc\/gmt)$/i.test(name)) return 'UTC'
  const fromWindows = WINDOWS_TO_IANA[name]
  if (fromWindows) return fromWindows
  return isValidIanaZone(name) ? name : undefined
}

const formatters = new Map<string, Intl.DateTimeFormat>()

function wallClockAt(instantMs: number, zone: string): WallClock {
  let formatter = formatters.get(zone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
    formatters.set(zone, formatter)
  }
  const parts: Record<string, number> = {}
  for (const part of formatter.formatToParts(instantMs)) {
    if (part.type !== 'literal') parts[part.type] = Number(part.value)
  }
  return {
    year: parts.year ?? 0,
    month: parts.month ?? 0,
    day: parts.day ?? 0,
    hour: parts.hour ?? 0,
    minute: parts.minute ?? 0,
    second: parts.second ?? 0,
  }
}

const utcMs = (w: WallClock) => Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second)

/** Offset of `zone` from UTC at the given instant, in ms. */
function offsetMs(instantMs: number, zone: string): number {
  return utcMs(wallClockAt(instantMs, zone)) - instantMs
}

function wallClockToInstantMs(w: WallClock, zone: string): number {
  const guess = utcMs(w)
  // Two passes settle the offset around DST changes.
  const first = guess - offsetMs(guess, zone)
  return guess - offsetMs(first, zone)
}

/** Absolute instant of a Graph date-time; undefined if it cannot be parsed. */
export function zonedToInstant(value: ZonedDateTime): IsoInstant | undefined {
  const wall = parseWallClock(value.dateTime)
  const zone = toIanaZone(value.timeZone)
  if (!wall || !zone) return undefined
  return new Date(wallClockToInstantMs(wall, zone)).toISOString()
}

export interface LocalDateTime {
  date: IsoDate
  /** `HH:mm`, omitted when the value is exactly midnight. */
  time?: string
  /** IANA zone the time is expressed in; set whenever `time` is. */
  zone?: string
}

function local(wall: WallClock, zone: string | undefined): LocalDateTime {
  if (isMidnight(wall)) return { date: dateOf(wall) }
  return zone
    ? { date: dateOf(wall), time: timeOf(wall), zone }
    : { date: dateOf(wall), time: timeOf(wall) }
}

/** A Graph date-time expressed in the user's zone, e.g. for reminders. */
export function toLocalDateTime(value: ZonedDateTime, userZone: string): LocalDateTime | undefined {
  const wall = parseWallClock(value.dateTime)
  if (!wall) return undefined
  const zone = toIanaZone(value.timeZone)
  const target = toIanaZone(userZone)
  // Unknown zone on either side: keep the value as written, in its own zone.
  if (!zone || !target) return local(wall, zone)
  return local(wallClockAt(wallClockToInstantMs(wall, zone), target), target)
}

/** Calendar date of an ISO instant (with offset or `Z`) in the user's zone. */
export function instantToLocalDate(instant: string, userZone: string): IsoDate | undefined {
  const ms = Date.parse(instant)
  const zone = toIanaZone(userZone)
  if (Number.isNaN(ms) || !zone) return undefined
  return dateOf(wallClockAt(ms, zone))
}

/**
 * The calendar date a To Do due value means, for Google Tasks (which stores
 * dates only), in the value's own zone (spec: migration-mapping "Due date").
 * Returns the time too when the value carries a real time of day.
 */
export function toGoogleDueDate(due: ZonedDateTime, userZone: string): LocalDateTime | undefined {
  const wall = parseWallClock(due.dateTime)
  if (!wall) return undefined
  // Midnight in its own zone: that wall-clock date is what the user picked,
  // whatever zone the browser is in now.
  if (isMidnight(wall)) return { date: dateOf(wall) }
  const zone = toIanaZone(due.timeZone)
  // Graph's UTC conversion of a local midnight: recover the user's date.
  if (zone === 'UTC') return toLocalDateTime(due, userZone)
  // A real zone: keep its own date and time.
  return local(wall, zone)
}
