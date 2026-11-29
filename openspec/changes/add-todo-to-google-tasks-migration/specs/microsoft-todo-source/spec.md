# Spec Delta

## Purpose

Lets the user connect a Microsoft account with read-only consent and reads
their complete Microsoft To Do data so it can be migrated.

## ADDED Requirements

### Requirement: Microsoft sign-in with read-only consent
The app SHALL let the user sign in with a personal Microsoft account or a
work/school account, requesting only read access to To Do tasks plus the
standard OpenID sign-in scopes.

#### Scenario: Successful sign-in
- **WHEN** the user clicks "Connect Microsoft" and completes consent
- **THEN** the app shows the signed-in account's name or email and enables the next step

#### Scenario: Consent declined or popup closed
- **WHEN** the user closes the sign-in window or declines consent
- **THEN** the app stays on the connect step and shows a message that no access was granted

#### Scenario: Organization blocks the app
- **WHEN** the tenant requires admin consent for the requested permission
- **THEN** the app explains that the organization's administrator must approve the app

### Requirement: Read all task lists
The app SHALL read every task list the user can access, including shared
lists, and SHALL mark the built-in default list and the flagged-email list.

#### Scenario: Lists shown after sign-in
- **WHEN** sign-in succeeds
- **THEN** the app shows every list with its name, task count, and whether it is the default, flagged-email or shared list

### Requirement: Read every task completely
For each selected list the app SHALL read all tasks, including completed ones,
following server pagination until no pages remain, and SHALL read each task's
checklist items and linked-resource URLs.

#### Scenario: List with more tasks than one page
- **WHEN** a list contains more tasks than the server returns in one response
- **THEN** the app follows pagination and the task count equals the total number of tasks in the list

#### Scenario: Task with checklist items
- **WHEN** a task has checklist items
- **THEN** every checklist item is read with its text and checked state

### Requirement: Read-only behavior
The app SHALL NOT create, modify or delete anything in Microsoft To Do.

#### Scenario: Full migration completes
- **WHEN** a migration finishes, succeeds or fails
- **THEN** no write request has been sent to Microsoft

### Requirement: Throttling and transient errors
The app SHALL respect the server's retry instructions when throttled and SHALL
retry transient failures with backoff before reporting an error.

#### Scenario: Throttled by the server
- **WHEN** Microsoft responds that the app is sending too many requests and specifies a wait time
- **THEN** the app waits at least that long, retries, and shows that it is waiting

#### Scenario: Persistent failure
- **WHEN** a request still fails after the retry limit
- **THEN** the app shows which list could not be read and lets the user retry or skip it

### Requirement: Microsoft session lifetime
Microsoft tokens SHALL be kept only for the browser session, and the user
SHALL be able to disconnect at any time.

#### Scenario: Disconnect
- **WHEN** the user clicks "Disconnect" for Microsoft
- **THEN** the app discards the tokens and cached account and returns to the connect step

#### Scenario: Browser tab closed
- **WHEN** the user closes the tab and opens the app again later
- **THEN** the user must sign in to Microsoft again
