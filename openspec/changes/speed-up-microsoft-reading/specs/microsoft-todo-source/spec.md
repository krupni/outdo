# Spec Delta

## Purpose

Reading the user's Microsoft To Do lists and tasks through Microsoft Graph,
completely and read-only, within Graph's limits.

## ADDED Requirements

### Requirement: Bounded request count
Reading a list SHALL NOT send per-task requests one at a time. Reads that
must be made per task (checklist items, linked resources, attachment names)
SHALL be grouped into Graph JSON batches of at most 20 sub-requests.

#### Scenario: Expansion fully supported
- **WHEN** a list has 100 tasks on one page and Graph accepts expanding checklist items and linked resources
- **THEN** the list's tasks are read with one request and no per-task requests

#### Scenario: Links cannot be expanded
- **WHEN** a list has 100 tasks on one page and Graph rejects the combined expansion but accepts expanding checklist items alone
- **THEN** the checklist items come from the expanded response and the linked resources are read in at most 5 batch requests

#### Scenario: Nothing can be expanded
- **WHEN** a list has 100 tasks on one page and Graph rejects every expansion
- **THEN** checklist items and linked resources for all tasks are read in at most 10 batch requests

### Requirement: Batches contain only reads
Every sub-request in a batch SHALL be a GET to a Microsoft To Do read
endpoint. A batch SHALL be retried like a read.

#### Scenario: Batch content
- **WHEN** the app sends a batch to Microsoft Graph
- **THEN** every sub-request in it uses the GET method and a path under `/me/todo/lists/`

### Requirement: Concurrency limit
The app SHALL keep at most 4 requests to Microsoft in progress at once,
counting a batch as 4 because Graph runs up to 4 of its sub-requests in
parallel.

#### Scenario: Several lists exported
- **WHEN** the user exports 10 lists
- **THEN** several lists are read at the same time and no more than 4 requests are ever in progress

### Requirement: Throttling inside batches
When a batch response contains throttled sub-responses, the app SHALL wait at
least their retry time and resend only those sub-requests, within the same
retry limits as single requests.

#### Scenario: Two of twenty throttled
- **WHEN** a batch of 20 returns 18 successes and 2 responses with status 429 and a retry time of 3 seconds
- **THEN** after at least 3 seconds the app sends only those 2 sub-requests again and reports the wait to its wait listener

#### Scenario: A task deleted while reading
- **WHEN** a sub-response for a task's details has status 404
- **THEN** that task is skipped and the rest of the list is read normally

### Requirement: Same result as sequential reading
Batching and parallel reading SHALL NOT change what is read: the tasks of
each list, their order and every field SHALL be identical to reading the
same data one request at a time.

#### Scenario: Export file unchanged
- **WHEN** the same To Do data is exported before and after this change
- **THEN** the two files are identical apart from the export timestamp
