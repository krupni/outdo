/**
 * Privacy policy and terms of service (spec: legal-pages). Plain language,
 * only what OutDo really does; keep in sync with the code and README.
 */

export interface LegalLink {
  label: string
  /**
   * Absolute URL, `issues` for the repository's issue tracker, or `contact`
   * for the contact email (the address replaces `label`, which is unused).
   */
  href: string
}

export interface LegalSection {
  heading: string
  paragraphs: readonly string[]
  links?: readonly LegalLink[]
}

export interface LegalDocument {
  title: string
  updated: string
  intro: string
  sections: readonly LegalSection[]
}

export const PRIVACY: LegalDocument = {
  title: 'Privacy Policy',
  updated: 'Last updated: 1 December 2026',
  intro:
    'OutDo is a free, open-source tool that runs entirely in your browser. There is no OutDo server, so we never receive your tasks or account data.',
  sections: [
    {
      heading: 'What OutDo accesses',
      paragraphs: [
        'Microsoft: read-only access to your Microsoft To Do lists and tasks, plus your name or email address to show which account is connected. OutDo never changes anything in Microsoft To Do.',
        'Google (only if you choose Google Tasks): access to Google Tasks to read your task lists and recently changed tasks (so nothing is created twice) and to create lists and tasks, plus your email address and account ID to show which account is connected.',
      ],
    },
    {
      heading: 'How your data is used',
      paragraphs: [
        'Your tasks are used only to show your lists, to build files you download, and to copy tasks into your Google Tasks when you ask for it.',
        'Data travels directly between your browser and Microsoft or Google. We do not collect, store, sell or share it, and we do not use it for advertising or to train AI models.',
        "The website host (for example GitHub Pages) only serves the app's files and may keep standard request logs such as IP addresses; it never receives your tasks or account data.",
      ],
    },
    {
      heading: 'What stays in your browser',
      paragraphs: [
        'Sign-in tokens are kept only in the open tab and are gone when you close it.',
        'To resume an interrupted copy without duplicates, your browser keeps IDs of the copied items in local storage, with no task titles or content.',
        'Your light or dark theme choice is also kept in local storage.',
      ],
    },
    {
      heading: 'How long data is kept',
      paragraphs: [
        'Sign-in tokens: until you close the tab. Resume IDs: until you click "Forget previous migrations" or clear site data. Theme: until you clear site data.',
        'OutDo keeps nothing on any server. Visit statistics are kept by Cloudflare under its own policy. Tasks you copy live in your Google Tasks, and files you download are yours; delete them there whenever you like.',
      ],
    },
    {
      heading: 'Visit statistics and cookies',
      paragraphs: [
        'The public OutDo website counts page views with Cloudflare Web Analytics. It sets no cookies and builds no profile of you. Cloudflare receives the page address, the referring site, your browser and device type, page-load timing, and your IP address (used to derive your country). OutDo sends it no tasks, lists or account details.',
        'OutDo sets no cookies and shows no ads. The Microsoft and Google sign-in windows are their pages and follow their own policies.',
      ],
      links: [
        { label: 'Cloudflare Privacy Policy', href: 'https://www.cloudflare.com/privacypolicy/' },
        {
          label: 'Microsoft Privacy Statement',
          href: 'https://privacy.microsoft.com/privacystatement',
        },
        { label: 'Google Privacy Policy', href: 'https://policies.google.com/privacy' },
      ],
    },
    {
      heading: 'Google user data',
      paragraphs: [
        "OutDo's use and transfer of information received from Google APIs adheres to the Google API Services User Data Policy, including the Limited Use requirements.",
      ],
      links: [
        {
          label: 'Google API Services User Data Policy',
          href: 'https://developers.google.com/terms/api-services-user-data-policy',
        },
      ],
    },
    {
      heading: 'Removing access',
      paragraphs: [
        'Disconnect in OutDo revokes Google access and signs Microsoft out in this browser. To remove the permission you gave OutDo, use your account settings at any time.',
      ],
      links: [
        { label: 'Google account permissions', href: 'https://myaccount.google.com/permissions' },
        {
          label: 'Microsoft personal account apps',
          href: 'https://account.live.com/consent/Manage',
        },
        { label: 'Microsoft work or school apps', href: 'https://myapplications.microsoft.com/' },
      ],
    },
    {
      heading: 'Changes and contact',
      paragraphs: [
        'If this policy changes, the new version is published on this page with a new date. Questions? Write to us by email or open an issue on GitHub.',
        'If you email us, we receive your email address and your message and use them only to reply.',
      ],
      links: [
        { label: 'Email', href: 'contact' },
        { label: 'GitHub issues', href: 'issues' },
      ],
    },
  ],
}

export const TERMS: LegalDocument = {
  title: 'Terms of Service',
  updated: 'Last updated: 1 December 2026',
  intro: 'By using OutDo you agree to these terms. They are short on purpose.',
  sections: [
    {
      heading: 'The service',
      paragraphs: [
        'OutDo is free and open source under the MIT license. It runs in your browser and helps you export Microsoft To Do lists to files or copy them into Google Tasks.',
      ],
    },
    {
      heading: 'No warranty',
      paragraphs: [
        'OutDo is provided "as is", without warranties of any kind. We do our best to keep it working, but cannot guarantee that every task or detail will be copied correctly. Keep a backup (the JSON export is a complete one) before you move anything important.',
      ],
    },
    {
      heading: 'Your responsibility',
      paragraphs: [
        'You are responsible for your Microsoft and Google accounts and for the data you export or copy. Use OutDo in line with the terms of Microsoft and Google.',
      ],
    },
    {
      heading: 'Not affiliated',
      paragraphs: [
        'OutDo is an independent project and is not affiliated with, endorsed by or sponsored by Microsoft or Google. Microsoft To Do and Google Tasks are trademarks of their owners.',
      ],
    },
    {
      heading: 'Liability',
      paragraphs: [
        'To the extent the law allows, the authors of OutDo are not liable for any loss or damage from using it.',
      ],
    },
    {
      heading: 'Changes and contact',
      paragraphs: [
        'We may update these terms; the new version is published on this page with a new date. Questions? Write to us by email or open an issue on GitHub.',
      ],
      links: [
        { label: 'Email', href: 'contact' },
        { label: 'GitHub issues', href: 'issues' },
      ],
    },
  ],
}
