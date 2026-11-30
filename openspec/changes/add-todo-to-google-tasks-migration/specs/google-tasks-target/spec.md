# Spec Delta

## Purpose

Lets the user connect a Google account and writes migrated lists and tasks
into Google Tasks reliably, in order, and within the API's limits.

## ADDED Requirements

### Requirement: Google sign-in with Tasks access
The app SHALL let the user sign in with a Google account and grant access to
Google Tasks plus the account's basic identity (email and account id), and
nothing else.

#### Scenario: Successful sign-in
- **WHEN** the user clicks "Connect Google" and grants access
- **THEN** the app shows the account's email and enables the review step

#### Scenario: Access not granted
- **WHEN** the user closes the consent window or unticks the Tasks permission
- **THEN** the app stays on the connect step and explains that Tasks access is required

### Requirement: Read existing Google task lists
The app SHALL read the user's existing Google task lists so that name
conflicts can be shown during review.

#### Scenario: Name conflict detected
- **WHEN** a selected Microsoft list has the same name as an existing Google task list
- **THEN** the review step marks that list as a conflict

### Requirement: Create lists and tasks
The app SHALL create a Google task list for each migrated list unless the user
chose to merge into an existing list, and SHALL create one Google task per
migrated task.

#### Scenario: New list created
- **WHEN** a list is migrated without a merge target
- **THEN** a new Google task list with the mapped name exists and contains the migrated tasks

#### Scenario: Merge into existing list
- **WHEN** the user chose to merge a list into an existing Google list
- **THEN** tasks are added to that list and no new list is created

### Requirement: Subtasks
The app SHALL create mapped subtasks as children of their parent task.

#### Scenario: Task with checklist items
- **WHEN** a migrated task has checklist items and the subtask option is on
- **THEN** each item appears in Google Tasks as a subtask of that task, in the original order

### Requirement: Task order preserved
Tasks in each target list SHALL appear in the same relative order as in the
source data.

#### Scenario: Order after migration
- **WHEN** a list with tasks A, B, C in that order is migrated
- **THEN** Google Tasks shows A, B, C in that order

### Requirement: Rate limits and token expiry
The app SHALL pace write requests, retry rate-limit and transient errors with
backoff, and SHALL ask the user to re-authorize if the Google token expires
mid-migration without losing progress.

#### Scenario: Rate limited
- **WHEN** Google responds with a rate-limit error
- **THEN** the app backs off, retries, and the task is created exactly once

#### Scenario: Token expired during migration
- **WHEN** the Google access token expires before the migration finishes
- **THEN** the app pauses, asks the user to reconnect Google, and continues from where it stopped

### Requirement: Google session lifetime
Google tokens SHALL be kept only in memory for the current page, and the user
SHALL be able to disconnect and revoke access.

#### Scenario: Disconnect
- **WHEN** the user clicks "Disconnect" for Google
- **THEN** the app revokes the token with Google and returns to the connect step
