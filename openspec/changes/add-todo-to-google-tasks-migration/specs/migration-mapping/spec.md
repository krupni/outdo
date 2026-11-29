# Spec Delta

## Purpose

Defines how each Microsoft To Do list, task and field becomes a Google Tasks
list and task, and how information that Google Tasks cannot represent is
preserved as text or reported as dropped.

## ADDED Requirements

### Requirement: List mapping
Each migrated Microsoft list SHALL become one Google task list with the same
name. The Microsoft default list SHALL map to the Google default list unless
the user chooses to create a separate list.

#### Scenario: Regular list
- **WHEN** the Microsoft list "Groceries" is migrated
- **THEN** the target is a Google list named "Groceries"

#### Scenario: Default list
- **WHEN** the Microsoft default list is migrated with default options
- **THEN** its tasks go into the Google default task list

### Requirement: Flagged-email list excluded by default
The Microsoft flagged-email list SHALL be unselected by default, and the user
SHALL be able to select it explicitly.

#### Scenario: Default selection
- **WHEN** the list-selection step opens
- **THEN** the flagged-email list is shown unselected with an explanation of what it contains

### Requirement: Title and notes
Task title SHALL map to title, and the task body SHALL map to notes as plain
text, with HTML converted to readable text.

#### Scenario: HTML body
- **WHEN** a task body is HTML with paragraphs and a bullet list
- **THEN** the notes contain the same text with line breaks and "- " bullets and no HTML tags

### Requirement: Status and completion
A completed Microsoft task SHALL become a completed Google task, keeping its
completion date when the API accepts it. Every other status SHALL become a
not-completed task, with the original status kept in notes.

#### Scenario: Completed task
- **WHEN** a task's status is completed
- **THEN** the Google task is completed

#### Scenario: Waiting on others
- **WHEN** a task's status is "waiting on others"
- **THEN** the Google task is not completed and its notes record the original status

### Requirement: Due date
The due date SHALL map to the Google due date as a calendar date in the
task's original time zone. A due time SHALL be kept in notes, because Google
Tasks stores only the date.

#### Scenario: Due date near midnight in another time zone
- **WHEN** a task is due on 2026-03-10 in time zone "Pacific Standard Time"
- **THEN** the Google task is due on 2026-03-10 regardless of the browser's time zone

### Requirement: Checklist items
Checklist items SHALL become subtasks with the same text and checked state. If
the user turns subtasks off, they SHALL be appended to notes as a checklist
instead.

#### Scenario: Subtasks off
- **WHEN** the subtask option is off and a task has items "milk" (checked) and "bread"
- **THEN** the notes end with "[x] milk" and "[ ] bread" lines and no subtasks are created

### Requirement: Fields without a Google equivalent
Importance, start date, recurrence, reminder, categories, original created
date and linked-resource URLs SHALL be written to a metadata block at the end
of the notes when present. Attachments SHALL be listed by file name only.

#### Scenario: Important recurring task
- **WHEN** a task has high importance and repeats weekly on Monday
- **THEN** the notes contain lines stating "Important" and "Repeats: weekly on Monday"

#### Scenario: Task with a start date
- **WHEN** a task starts on 2026-03-02 and is due on 2026-03-10
- **THEN** the Google task is due on 2026-03-10 and its notes contain the line "Starts: 2026-03-02"

#### Scenario: Metadata disabled
- **WHEN** the user turns off "keep extra details in notes"
- **THEN** no metadata block is added and the fields are reported as dropped

### Requirement: Length limits
Titles and notes longer than Google's limits SHALL be truncated with a visible
"[truncated]" marker, and a truncated title SHALL be kept in full in notes.

#### Scenario: Very long title
- **WHEN** a task title exceeds the Google title limit
- **THEN** the Google title is cut with a "[truncated]" marker and the full title is at the start of the notes

### Requirement: Lossy conversion report
Every conversion that drops or downgrades information SHALL be recorded per
task, and the review step SHALL show totals by kind before migration starts.

#### Scenario: Review shows losses
- **WHEN** selected tasks include 3 recurring tasks and 1 attachment
- **THEN** the review step shows "3 recurring tasks: schedule kept as text" and "1 attachment: not copied"
