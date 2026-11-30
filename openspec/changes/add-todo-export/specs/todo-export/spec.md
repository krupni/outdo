# Spec Delta

## Purpose

Lets the user download their selected Microsoft To Do lists as a JSON, CSV,
Markdown or iCalendar file, built entirely in the browser, without Google.

## ADDED Requirements

### Requirement: Export without Google
After choosing lists, the user SHALL be able to export them to a file
without connecting a Google account.

#### Scenario: Export from the list selection
- **WHEN** the user has chosen lists and a file format as the destination, and has not connected Google
- **THEN** the main action reads "Download <format>" and downloads the file on the same screen

### Requirement: Format choice
The user SHALL choose one format per download: JSON, CSV, Markdown,
iCalendar or Todoist CSV. The file name SHALL contain the export date and the
format's extension.

#### Scenario: File name
- **WHEN** the user downloads CSV on 2026-03-10
- **THEN** the file is named `relist-microsoft-todo-2026-03-10.csv`

#### Scenario: Several Todoist files
- **WHEN** the user downloads Todoist CSV for three lists on 2026-03-10
- **THEN** one file `relist-todoist-2026-03-10.zip` is downloaded, containing one CSV per list

### Requirement: Complete read with progress
The export SHALL read every task of each selected list, apply the
"include completed tasks" choice, and show progress. If a list cannot be
read, the export SHALL stop, name the list and offer to retry.

#### Scenario: Completed tasks excluded
- **WHEN** "include completed tasks" is off
- **THEN** the file contains no completed tasks

#### Scenario: A list fails to read
- **WHEN** reading one selected list fails
- **THEN** no file is downloaded and the user sees which list failed and a retry action

#### Scenario: Sign-in expired during export
- **WHEN** Microsoft rejects the session while a list is read
- **THEN** no file is downloaded and the user is asked to sign in to Microsoft again

### Requirement: Local and private
The file SHALL be generated in the browser and handed to the browser's
download. Nothing SHALL be sent to any server or stored by Relist, and the
file SHALL NOT contain account ids, tokens or e-mail addresses.

#### Scenario: Download
- **WHEN** the user clicks "Download"
- **THEN** the only network requests are reads from Microsoft and the file is saved locally

### Requirement: JSON is a complete, versioned backup
The JSON file SHALL contain every list and task field Relist reads, including
checklist items, linked-resource URLs, attachment names, recurrence and dates
as given by Microsoft, under a top-level format name and version. Microsoft
ids SHALL be replaced by stable hashes, because they embed the mailbox.

#### Scenario: No Microsoft ids
- **WHEN** the same lists are exported twice
- **THEN** both files have the same hashed ids and neither contains a Microsoft list, task or checklist id

#### Scenario: Round-trip fields
- **WHEN** a task has a checklist, a recurrence and a reminder
- **THEN** the JSON contains all three with their original values

### Requirement: CSV is spreadsheet-safe
The CSV file SHALL have a header row and one row per task, follow RFC 4180,
be UTF-8 with a byte-order mark, join multi-value fields into one cell, and
neutralize cells that a spreadsheet would run as a formula.

#### Scenario: Formula injection
- **WHEN** a task title starts with `=`, `+`, `-`, `@`, a tab or a carriage return
- **THEN** the cell is prefixed with an apostrophe so the spreadsheet shows text

#### Scenario: Commas, quotes and line breaks
- **WHEN** notes contain commas, quotes and several lines
- **THEN** the file opens with the notes in a single cell, unchanged

### Requirement: Markdown is readable
The Markdown file SHALL show each list as a heading and each task as a
checkbox item (`- [ ]` or `- [x]`), with checklist items as nested checkboxes
and other details as indented lines. Markdown syntax in titles SHALL be
escaped.

#### Scenario: Checklist
- **WHEN** a task has checklist items "milk" (checked) and "bread"
- **THEN** they appear under the task as nested `- [x] milk` and `- [ ] bread`

### Requirement: iCalendar follows RFC 5545
The iCalendar file SHALL contain one VTODO per task with summary,
description, status, due date, start date, completion time, priority,
categories and creation time; recurrence as an RRULE where it can be
expressed; an enabled reminder as a VALARM; and checklist items as VTODOs
related to their task.

#### Scenario: Weekly recurring task
- **WHEN** a task repeats every 2 weeks on Monday and Thursday
- **THEN** its VTODO has `RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TH`

#### Scenario: Importable file
- **WHEN** the generated file is parsed by a standard iCalendar parser
- **THEN** it parses without errors and yields one VTODO per task and checklist item

### Requirement: Todoist CSV follows Todoist's import template
Each selected list SHALL become a CSV in Todoist's import template (header
TYPE, CONTENT, DESCRIPTION, PRIORITY, INDENT, AUTHOR, RESPONSIBLE, DATE,
DATE_LANG, TIMEZONE, DURATION, DURATION_UNIT, meta, DEADLINE, DEADLINE_LANG,
IS_COLLAPSED), UTF-8 without a byte-order mark. Tasks are `task` rows with
INDENT 1, open checklist items INDENT 2 rows under their task, notes and
details in DESCRIPTION, and every row has an explicit PRIORITY.

#### Scenario: Priority mapping
- **WHEN** a task has high importance and another normal importance
- **THEN** the first row has PRIORITY 1 and the second PRIORITY 4, never empty (Todoist reads empty as p1)

#### Scenario: Checklist as subtasks
- **WHEN** a task has open item "bread" and checked item "milk"
- **THEN** "bread" is an INDENT 2 task row below it and "milk" is listed as done in the task's DESCRIPTION

### Requirement: Todoist CSV respects Todoist's limits
A list with more than 300 task rows SHALL be split into numbered files,
never separating a task from its subtasks. Completed tasks SHALL be left out,
because Todoist cannot import them as completed, and the step SHALL say so.

#### Scenario: Large list
- **WHEN** a list has 450 tasks without checklists
- **THEN** it becomes two files, "<list> (part 1 of 2).csv" with 300 tasks and "<list> (part 2 of 2).csv" with 150

#### Scenario: Due date and recurrence
- **WHEN** a task is due on 2026-03-10 and repeats weekly on Monday
- **THEN** its DATE is `every monday starting 2026-03-10` and DATE_LANG is `en`

