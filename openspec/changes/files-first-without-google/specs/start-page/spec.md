# Spec Delta

## ADDED Requirements

### Requirement: Start page copy without Google Tasks
When Google Tasks is not available in the build, the hero lead, the "Runs
in your browser" trust item, the how-it-works steps and the FAQ answers
SHALL describe file export only and SHALL NOT promise moving tasks to
Google Tasks. The destinations list SHALL still show Google Tasks marked as
not available yet. When Google Tasks is available, the copy SHALL mention
both Google Tasks and files.

#### Scenario: Official site without Google
- **WHEN** the start page renders in a build without a Google client ID
- **THEN** the hero lead names the file formats, and the trust item, how-it-works steps and FAQ answers mention only the downloaded file

#### Scenario: Self-hosted build with Google
- **WHEN** the start page renders in a build with Google Tasks available
- **THEN** the hero lead mentions Google Tasks and files

### Requirement: Start page pictures without Google Tasks
When Google Tasks is not available in the build, the illustration and the
decorative app preview SHALL show the file formats only.

#### Scenario: Pictures on the official site
- **WHEN** the start page renders in a build without a Google client ID
- **THEN** neither the illustration nor the app preview shows a Google Tasks target
