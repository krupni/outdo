# Spec Delta

## Purpose

Lets search engines and link previewers describe OutDo correctly: titles,
descriptions, social-preview cards, `robots.txt` and a sitemap, without
tying self-hosted copies to the official site.

## ADDED Requirements

### Requirement: Page titles and descriptions
Each public page (start, privacy policy, terms of service) SHALL have its
own `<title>` and meta description that say what the page is.

#### Scenario: Start page in search results
- **WHEN** a crawler reads the start page
- **THEN** it finds a title naming OutDo and Microsoft To Do and a description listing the export targets and that it runs in the browser

### Requirement: Social preview
Each public page SHALL carry Open Graph and Twitter/X card tags with its
title, description and site name, and, when the build knows the site's
public origin, a 1200×630 preview image with alt text served from the site
itself.

#### Scenario: Link shared in a chat or social network
- **WHEN** a link to the start page of a build with its public origin is shared on a service that reads Open Graph tags
- **THEN** the preview shows the OutDo title, description and preview image

### Requirement: Absolute URLs only when the site URL is known
The build SHALL add the canonical link, `og:url`, absolute image URLs and
`sitemap.xml` only when it is given the site's public origin, plus
`robots.txt` with a sitemap reference when the site is served from the
origin root, and SHALL leave them out otherwise.

#### Scenario: Official build
- **WHEN** the site is built with its public origin
- **THEN** every public page has a canonical URL on that origin, `og:image` is an absolute URL, and `sitemap.xml` lists the three public pages

#### Scenario: Build without a site URL
- **WHEN** the site is built without a public origin
- **THEN** no canonical link, `og:url`, `robots.txt` or `sitemap.xml` is produced and no page references another site's URL

### Requirement: Sign-in redirect is not indexed
The sign-in redirect page SHALL ask search engines not to index it.

#### Scenario: Crawler finds the redirect page
- **WHEN** a crawler reads `redirect.html`
- **THEN** it finds `noindex`
