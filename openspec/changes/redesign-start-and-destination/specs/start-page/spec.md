# Spec Delta

## Purpose

The first screen a visitor sees before connecting Microsoft: it explains
what OutDo does, where tasks can go, why it is safe and free, and offers
one clear action to start.

## ADDED Requirements

### Requirement: Start page before connecting
While no Microsoft account is connected, the app SHALL show the start page
instead of the step indicator and the list selection. The start page SHALL
contain a headline, a one-sentence explanation and a primary "Connect
Microsoft To Do" action.

#### Scenario: First visit
- **WHEN** a user opens the app with no Microsoft account connected
- **THEN** the start page is shown with its headline and the "Connect Microsoft To Do" button, and no step indicator is shown

#### Scenario: Already connected in this tab
- **WHEN** the user reloads the tab while still signed in to Microsoft
- **THEN** the lists-and-destination screen is shown instead of the start page

#### Scenario: Microsoft sign-in not configured
- **WHEN** the build has no Microsoft client id
- **THEN** the start page is shown and the connect action is replaced by a notice explaining that sign-in is not configured

### Requirement: Sign-in feedback on the start page
The connect action SHALL show that a sign-in window is open while waiting,
and sign-in errors SHALL be shown next to it with the existing messages.

#### Scenario: Pop-up blocked
- **WHEN** the browser blocks the Microsoft sign-in window
- **THEN** the start page shows the pop-up-blocked message next to the connect button and the button can be used again

### Requirement: Destinations listed up front
The start page SHALL list every destination the app offers: Google Tasks,
CSV, JSON, Markdown, iCalendar and Todoist CSV, each with a short
description of what it is for.

#### Scenario: Formats visible before sign-in
- **WHEN** the start page is shown
- **THEN** all six destinations are listed with their names and descriptions

#### Scenario: Google not available in this build
- **WHEN** the build has no Google sign-in configured
- **THEN** Google Tasks is still listed, marked as not available yet

### Requirement: Privacy and cost statements
The start page SHALL state that the app runs in the browser without a
server of the project, collects at most cookieless visit counts, sets no cookies of its own,
only reads from Microsoft, keeps sign-in only for the browser session, and
is free and open source with a link to the source code.

#### Scenario: Statements present
- **WHEN** the start page is shown
- **THEN** each statement above is visible and the source link points to the configured source repository

#### Scenario: Statements stay true
- **WHEN** the user goes through the start page, connects Microsoft and downloads a file
- **THEN** the app has set no cookie on its own origin and has made no request to an origin outside the Content Security Policy allowlist

### Requirement: How it works and FAQ
The start page SHALL explain the flow in three steps (connect, choose lists
and destination, download or migrate) and SHALL offer a short FAQ whose
answers are collapsed until opened and work with keyboard only.

#### Scenario: Open a FAQ answer by keyboard
- **WHEN** the user focuses a FAQ question with Tab and presses Enter
- **THEN** its answer expands and is announced to screen readers as expanded

### Requirement: Accessible and responsive start page
The start page SHALL use one top-level heading, keep a logical heading
order, meet WCAG 2.1 AA contrast in light and dark themes, and be usable
from 320 px wide without horizontal scrolling.

#### Scenario: Narrow screen
- **WHEN** the viewport is 320 px wide
- **THEN** all start page content is readable without horizontal scrolling and the connect button is fully visible
