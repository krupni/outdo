# Spec Delta

## ADDED Requirements

### Requirement: Destination lead without Google Tasks
When Google Tasks is not available in the build, the text above the
destination choice SHALL mention downloading a file only and SHALL NOT
promise copying to Google Tasks.

#### Scenario: Choosing a destination without Google
- **WHEN** the user picks lists in a build without a Google client ID
- **THEN** the destination lead offers a file download and does not mention Google Tasks
