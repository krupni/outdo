# Spec Delta

## Purpose

Plain-language privacy policy and terms of service at stable URLs, linked
from every page, stating only what OutDo actually does.

## ADDED Requirements

### Requirement: Privacy policy page
The site SHALL serve a privacy policy at `privacy.html` under its base path,
stating what data OutDo accesses and why, that it has no server and does not
collect, sell or share data, what is kept in the browser, that it sets no
cookies and which visit statistics it collects, if any, how to revoke access, that its use of Google
API data follows the Google API Services User Data Policy including the
Limited Use requirements, and how to get in touch.

#### Scenario: Open the policy
- **WHEN** a visitor opens `privacy.html`
- **THEN** the policy is shown with its last-updated date and a link to the Google API Services User Data Policy

### Requirement: Terms of service page
The site SHALL serve terms of service at `terms.html` under its base path,
stating that OutDo is free, open source under the MIT license and provided as
is, that users are responsible for their accounts and data, and that OutDo
is not affiliated with Microsoft or Google.

#### Scenario: Open the terms
- **WHEN** a visitor opens `terms.html`
- **THEN** the terms are shown with their last-updated date

### Requirement: Links on every page
Every page SHALL link to the privacy policy and the terms of service in its
footer, and the header logo SHALL link to the start page.

#### Scenario: From the start page
- **WHEN** a visitor clicks "Privacy" in the footer of the start page
- **THEN** the privacy policy opens

### Requirement: Legal pages make no outside requests
The legal pages SHALL NOT load sign-in libraries or make network requests
other than to the site's own origin.

#### Scenario: Open the terms
- **WHEN** a visitor opens `terms.html`
- **THEN** every request made by the page targets the site's own origin
