# Spec Delta

## Purpose

The first screen a visitor sees before connecting Microsoft: what Relist
does, why now, where tasks can go, and why it is safe.

## ADDED Requirements

### Requirement: Retirement notice
The start page SHALL show, above the headline, that Microsoft To Do apps
retire on 30 June 2027, with a link to Microsoft's official announcement that
opens in a new tab, and the number of days left computed in the browser. On
and after that date it SHALL say the apps were retired instead.

#### Scenario: Before the date
- **WHEN** the start page is opened on 30 November 2026
- **THEN** the notice says the apps retire on 30 June 2027, shows 212 days left, and links to https://support.microsoft.com/en-us/planner/to-do-to-planner

#### Scenario: After the date
- **WHEN** the start page is opened on 1 July 2027
- **THEN** the notice says the apps were retired on 30 June 2027 and shows no countdown

### Requirement: Retirement FAQ
The FAQ SHALL answer whether Microsoft To Do is really closing and what
happens to existing tasks, using only statements from Microsoft's official
announcement, and SHALL link to it.

#### Scenario: Open the answer
- **WHEN** the user opens "Is Microsoft To Do really closing?"
- **THEN** the answer gives the retirement date, says tasks are not moved automatically, and links to Microsoft's announcement

### Requirement: Decorative illustration and preview
The start page SHALL show an illustration of tasks moving to destinations and
a preview of the destination screen. Both SHALL be hidden from assistive
technology, load no external assets, and SHALL NOT animate when the user
prefers reduced motion.

#### Scenario: Reduced motion
- **WHEN** the user's system asks for reduced motion
- **THEN** the illustration is shown without animation

#### Scenario: Screen reader
- **WHEN** a screen reader reads the start page
- **THEN** the illustration and the preview are skipped
