# Spec Delta

## Purpose

The user-facing flow that takes the user from connecting accounts to a
finished, verified migration, including progress, resumption without
duplicates, and a final report.

## ADDED Requirements

### Requirement: Guided steps
The app SHALL guide the user through these steps in order: connect Microsoft,
choose lists and destination, then, when Google Tasks is the destination,
connect Google, review, migrate, report. A step SHALL be reachable only after
the previous step is complete. The Google steps SHALL be shown with a step
indicator once the user continues to Google Tasks.

#### Scenario: Skipping ahead
- **WHEN** the user has not connected Microsoft
- **THEN** only the start page is shown and the later steps cannot be reached

#### Scenario: Continue to Google
- **WHEN** the user chose Google Tasks and clicks "Continue to Google Tasks"
- **THEN** a step indicator shows connect Google, review, migrate and report, with connect Google current

### Requirement: List selection
The user SHALL be able to select and deselect individual lists, select all,
and choose whether to include completed tasks.

#### Scenario: Exclude completed tasks
- **WHEN** the user turns off "include completed tasks"
- **THEN** the review counts and the migration exclude completed tasks and their subtasks

### Requirement: Review before writing
Before any write to Google, the app SHALL show per list: target list name,
new or merge, number of tasks and subtasks, name conflicts, and the lossy
conversion totals. Nothing SHALL be written until the user confirms.

#### Scenario: Confirm
- **WHEN** the user clicks "Start migration" on the review step
- **THEN** the first write request to Google is sent only after this click

#### Scenario: Resolve a name conflict
- **WHEN** a list has a name conflict
- **THEN** the user can choose "merge into existing" or "create new list" and the default is "create new list"

### Requirement: Live progress
During migration the app SHALL show overall progress, the current list, and
counts of created, skipped and failed items, and SHALL warn before the tab is
closed.

#### Scenario: Closing the tab mid-run
- **WHEN** the user tries to close or reload the tab while a migration runs
- **THEN** the browser asks for confirmation

### Requirement: Pause and cancel
The user SHALL be able to pause and resume, or cancel, a running migration.
Cancel SHALL stop new writes and keep what was already created.

#### Scenario: Cancel
- **WHEN** the user cancels mid-run
- **THEN** no further items are created and the report lists what was created before cancelling

### Requirement: Resume without duplicates
The app SHALL record which source items were created in Google and SHALL skip
them on a later run of the same migration, even after a page reload. The
record SHALL contain only opaque IDs, no task content.

#### Scenario: Re-run after interruption
- **WHEN** a migration stopped after 40 of 100 tasks and the user runs it again with the same accounts and lists
- **THEN** only the remaining 60 tasks are created

#### Scenario: Clear history
- **WHEN** the user clicks "Forget previous migrations"
- **THEN** the stored record is deleted and a new run copies everything again

### Requirement: Final report
After the run the app SHALL show created lists and tasks, skipped items with
reasons, failed items with error messages, and lossy conversions, and SHALL
let the user download the report as a file and retry failed items.

#### Scenario: Partial failure
- **WHEN** 2 tasks failed permanently
- **THEN** the report lists both with their titles and errors and offers "Retry failed"

#### Scenario: Download report
- **WHEN** the user clicks "Download report"
- **THEN** the browser saves a JSON file locally and no network request is made
