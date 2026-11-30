# Spec Delta

## Purpose

One screen where the user picks which To Do lists to take and where they go
— Google Tasks or a file format — so that someone who only wants a file
never sees the Google migration steps.

## ADDED Requirements

### Requirement: Lists and destination on one screen
After Microsoft is connected, the app SHALL show one screen with the
connected account, the list selection and a "Where to?" choice. The
existing list selection behavior (select lists, select all, include
completed tasks, counts, retry) SHALL stay as it is.

#### Scenario: After connecting
- **WHEN** the user connects Microsoft on the start page
- **THEN** the lists-and-destination screen is shown with the account name, the lists and the destination choice

#### Scenario: Disconnect
- **WHEN** the user clicks "Disconnect" on this screen
- **THEN** the user is signed out and the start page is shown again

### Requirement: Single destination choice
The destination SHALL be one choice among six options: Google Tasks, CSV,
JSON, Markdown, iCalendar and Todoist CSV, each with a one-line hint, and
SHALL behave as one radio group operable by keyboard. CSV SHALL be chosen
by default.

#### Scenario: Default destination
- **WHEN** the screen is first shown
- **THEN** CSV is the chosen destination

#### Scenario: Keyboard choice
- **WHEN** the destination group has focus and the user presses the arrow keys
- **THEN** the choice moves between the available options and the main action's label follows it

#### Scenario: Todoist hint
- **WHEN** the user chooses Todoist CSV
- **THEN** the hint says that completed tasks are left out because Todoist cannot import them

### Requirement: Google Tasks option availability
The Google Tasks option SHALL be chosen and continued only when Google
sign-in is available in this build; otherwise it SHALL be shown disabled
with the reason.

#### Scenario: Google not configured
- **WHEN** the build has no Google sign-in configured
- **THEN** the Google Tasks option is disabled, says it is not available yet, and cannot be chosen

### Requirement: Main action follows the destination
The screen SHALL have one main action whose label names the result: for a
file format "Download <format>", for Google Tasks "Continue to Google
Tasks". It SHALL be disabled until at least one list is selected, with the
reason shown.

#### Scenario: CSV chosen
- **WHEN** CSV is chosen and two lists are selected
- **THEN** the main action reads "Download CSV" and is enabled

#### Scenario: Nothing selected
- **WHEN** no list is selected
- **THEN** the main action is disabled and the screen says to select at least one list

#### Scenario: Continue to Google
- **WHEN** Google Tasks is available and chosen and the selected lists are counted
- **THEN** "Continue to Google Tasks" opens the Google steps (connect Google, review, migrate, report)

### Requirement: Export in place
A file download SHALL run on the same screen: it SHALL show progress, then
a confirmation naming the saved file, and SHALL keep the list selection so
the user can download another format without starting over. While it
runs, the lists and destination SHALL NOT be changeable.

#### Scenario: Download a CSV
- **WHEN** the user clicks "Download CSV"
- **THEN** progress is shown on the same screen, the file is saved, and a confirmation names the file

#### Scenario: Another format afterwards
- **WHEN** a download finished and the user chooses Markdown
- **THEN** the main action reads "Download Markdown" and the same lists are exported when it is clicked

#### Scenario: Read failure
- **WHEN** a list cannot be read during the download
- **THEN** no file is saved and the screen names the list and offers to try again

#### Scenario: Session expired
- **WHEN** Microsoft rejects the session during the download
- **THEN** no file is saved and the screen offers to sign in to Microsoft again

### Requirement: Step indicator only on the Google path
The lists-and-destination screen and the file download SHALL NOT show a
multi-step indicator. The Google steps SHALL show a step indicator for
their own steps once the user continues to Google Tasks.

#### Scenario: File path
- **WHEN** the user downloads a file
- **THEN** no step indicator is shown at any point

#### Scenario: Google path
- **WHEN** the user continues to Google Tasks
- **THEN** a step indicator shows connect Google, review, migrate and report, with connect Google current

### Requirement: Action reachable on small screens
On viewports narrower than 640 px the main action and the selection summary
SHALL stay visible at the bottom of the screen while the list scrolls.

#### Scenario: Long list on a phone
- **WHEN** the viewport is 375 px wide and the user scrolls through 30 lists
- **THEN** the selection summary and the main action remain visible
