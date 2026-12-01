# Spec Delta

## Purpose

Tells visitors who made OutDo and how to reach them, without a server.

## ADDED Requirements

### Requirement: Contact block on the start page
The start page SHALL end with a block that invites questions and ideas and
offers an email link to the contact address and a link to the author's
website.

#### Scenario: Visitor with a question
- **WHEN** a visitor scrolls to the end of the start page
- **THEN** they see the contact block with a `mailto:` link to the contact address and a link to the author's website

### Requirement: Author link in the footer
Every page SHALL name the author's website in its footer as a link.

#### Scenario: Footer on any page
- **WHEN** a visitor looks at the footer of the start, privacy or terms page
- **THEN** it says "Made by" followed by a link to the author's website

### Requirement: Contact in the legal pages
The privacy policy and terms of service SHALL list the contact email as a
way to get in touch, next to the issue tracker.

#### Scenario: Question about privacy
- **WHEN** a visitor reads the contact section of the privacy policy
- **THEN** it links the contact email and the GitHub issues

### Requirement: Contact details are configurable
The contact email and the author's website SHALL come from build-time
variables with the official values as defaults.

#### Scenario: Self-hosted copy
- **WHEN** a build sets its own contact email and website
- **THEN** every contact and author link on the site uses them
