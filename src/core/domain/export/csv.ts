import Papa from 'papaparse'
import { formatLocal, taskView } from './task-view'
import { type ExportFile, type ExportList, type ExportOptions, fileName } from './types'

/**
 * Spreadsheet CSV (spec: "CSV is spreadsheet-safe"): RFC 4180 via papaparse,
 * one row per task, UTF-8 with BOM, formula injection neutralized (OWASP).
 */

export const CSV_HEADER = [
  'List',
  'Title',
  'Status',
  'Importance',
  'Due date',
  'Due time',
  'Start date',
  'Reminder',
  'Repeats',
  'Completed at',
  'Categories',
  'Notes',
  'Checklist',
  'Links',
  'Attachments',
  'Created',
] as const

// Leading spaces too: some spreadsheets trim them on import (OWASP CSV injection).
const FORMULA_START = /^\s*[=+\-@]|^[\t\r]/

/** A spreadsheet would run these as formulas; a leading apostrophe makes them text. */
export function neutralizeFormula(value: string): string {
  return FORMULA_START.test(value) ? `'${value}` : value
}

export function toCsv(lists: readonly ExportList[], options: ExportOptions): ExportFile {
  const rows = lists.flatMap(({ list, tasks }) =>
    tasks.map((task) => {
      const view = taskView(task, options.timeZone)
      const cells = [
        list.name,
        view.title,
        view.status,
        view.importance,
        view.due?.date ?? '',
        view.due?.time ? `${view.due.time}${view.due.zone ? ` (${view.due.zone})` : ''}` : '',
        formatLocal(view.start),
        view.reminder ?? '',
        view.repeats ?? '',
        view.completedAt ?? '',
        view.categories.join('; '),
        view.notes,
        view.checklist.map((item) => `[${item.checked ? 'x' : ' '}] ${item.text}`).join('; '),
        view.links.map((link) => (link.name ? `${link.name} <${link.url}>` : link.url)).join('; '),
        view.attachments.join('; '),
        view.created ?? '',
      ]
      return cells.map(neutralizeFormula)
    }),
  )
  const csv = Papa.unparse({ fields: [...CSV_HEADER], data: rows }, { newline: '\r\n' })
  return {
    name: fileName('csv', options),
    mimeType: 'text/csv;charset=utf-8',
    // BOM so Excel opens the file as UTF-8.
    content: `﻿${csv}\r\n`,
  }
}
