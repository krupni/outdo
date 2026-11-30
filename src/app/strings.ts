/**
 * All user-facing copy lives here so the UI can be translated later.
 *
 * The privacy claims under `privacy` and `start.trust` describe what the code
 * does today (no server, no analytics, no cookies set by Relist, read-only
 * Microsoft access, session-only sign-in). Keep them true: Flow.test.tsx runs
 * the flow with the real Graph client and checks that no cookie is set and
 * every request goes to an allowlisted origin. MSAL itself is not part of
 * that test; its session-only cache is set in providers/microsoft/auth.ts.
 */
export const strings = {
  appName: 'Relist',
  tagline: 'Take your Microsoft To Do tasks anywhere',
  privacy:
    'Your data is processed only in this browser. Relist has no server: tasks go straight from Microsoft to your device or to Google.',
  sourceLink: 'Source code',
  steps: {
    label: 'Google Tasks steps',
    connectGoogle: 'Connect Google',
    review: 'Review',
    migrate: 'Migrate',
    report: 'Report',
  },
  destinations: {
    google: {
      name: 'Google Tasks',
      short: 'Google Tasks',
      hint: 'Copy your lists and tasks straight into your Google account.',
      unavailable: 'Not available yet',
    },
    csv: {
      name: 'CSV',
      short: 'CSV',
      hint: 'Spreadsheet for Excel, Numbers or Google Sheets.',
    },
    json: {
      name: 'JSON',
      short: 'JSON',
      hint: 'Complete backup with every detail, for programs or a later migration.',
    },
    markdown: {
      name: 'Markdown',
      short: 'Markdown',
      hint: 'Readable notes for Obsidian, Notion or any text editor.',
    },
    ical: {
      name: 'iCalendar (.ics)',
      short: 'iCalendar',
      hint: 'Tasks for Thunderbird, Nextcloud Tasks, Evolution and similar apps.',
    },
    todoist: {
      name: 'Todoist CSV',
      short: 'Todoist CSV',
      hint: "Todoist's import format, one file per list. Completed tasks are left out because Todoist cannot import them.",
    },
  },
  start: {
    eyebrow: 'Free · Open source · No sign-up',
    headline: 'Take your Microsoft To Do tasks anywhere',
    lead: 'Download your lists as CSV, JSON, Markdown, iCalendar or Todoist files — or move them straight into Google Tasks. Everything happens in your browser.',
    readOnly: 'Read-only access. Relist never changes your tasks.',
    destinationsTitle: 'Where your tasks can go',
    destinationsLead: 'Pick one after you connect. You can download as many formats as you like.',
    trustTitle: 'Private by design',
    trust: {
      browser: {
        title: 'Runs in your browser',
        text: 'Relist has no server. Tasks go from Microsoft straight to your device or to Google.',
      },
      tracking: {
        title: 'No tracking',
        text: 'No analytics, no ads, and no cookies set by Relist.',
      },
      readOnly: {
        title: 'Read-only and temporary',
        text: 'Relist can only read your tasks and basic profile, and forgets your sign-in when you close the tab.',
      },
      free: {
        title: 'Free and open source',
        text: 'No accounts, no payments. The code is public under the MIT license.',
        link: 'Read the source code',
      },
    },
    howTitle: 'How it works',
    how: [
      {
        title: 'Connect Microsoft To Do',
        text: 'Sign in with a personal, work or school account in a Microsoft window.',
      },
      {
        title: 'Pick lists and where they go',
        text: 'Choose the lists, whether to include completed tasks, and a format or Google Tasks.',
      },
      {
        title: 'Download or move',
        text: 'The file is built in your browser and saved to your device, or your tasks are copied into Google Tasks.',
      },
    ],
    faqTitle: 'Questions',
    faq: [
      {
        q: 'Which Microsoft accounts work?',
        a: 'Personal accounts (Outlook.com, Hotmail, Live) and work or school accounts. Some organizations require an administrator to approve Relist first; Relist tells you when that happens.',
      },
      {
        q: 'Can Relist see my tasks?',
        a: 'Only this browser tab does. Relist has no server, so your tasks are never sent to us. They are read from Microsoft and written into the file you download or into Google Tasks.',
      },
      {
        q: 'Which format should I pick?',
        a: 'CSV for a spreadsheet, JSON for a complete backup, Markdown for notes apps, iCalendar for task apps such as Thunderbird or Nextcloud, and Todoist CSV to import into Todoist.',
      },
      {
        q: 'Why does the Microsoft window set cookies?',
        a: "The sign-in window is Microsoft's own page, and Microsoft uses cookies there to sign you in. Relist itself sets no cookies.",
      },
      {
        q: 'Is it really free?',
        a: 'Yes. Relist is an open-source project with no paid plan, no ads and no account to create.',
      },
    ],
  },
  microsoft: {
    connect: 'Connect Microsoft To Do',
    connecting: 'Waiting for the Microsoft window…',
    connectedAs: 'Connected as',
    disconnect: 'Disconnect',
    notConfigured:
      'Microsoft sign-in is not configured. Set VITE_MS_CLIENT_ID in .env.local (see README).',
  },
  wizard: {
    back: 'Back',
  },
  chooseLists: {
    title: 'Your lists',
    description:
      'Relist reads your lists to count their tasks. Nothing is copied until you press the button below.',
    loadingLists: 'Reading your lists…',
    counting: 'Counting tasks…',
    tasks: (n: number) => `${n} ${n === 1 ? 'task' : 'tasks'}`,
    completedPart: (n: number) => `${n} completed`,
    selectAll: 'Select all',
    selectNone: 'Select none',
    includeCompleted: 'Include completed tasks',
    badges: { default: 'Default list', shared: 'Shared', flaggedEmails: 'Flagged email' },
    flaggedHint:
      'Emails you flagged in Outlook. Unselected by default: they link to mail that stays in Outlook.',
    listFailed: 'This list could not be read.',
    retry: 'Retry',
    readFailed: 'Your lists could not be read from Microsoft.',
    tryAgain: 'Try again',
    reconnect: 'Sign in to Microsoft again',
    summary: (lists: number, tasks: number) =>
      `${lists} ${lists === 1 ? 'list' : 'lists'}, ${tasks} ${tasks === 1 ? 'task' : 'tasks'} selected`,
    noneSelected: 'Select at least one list to continue.',
    progress: (counted: number, total: number) => `Counting tasks: ${counted} of ${total} lists`,
    waitingForCounts: 'Waiting for task counts of the selected lists…',
  },
  choose: {
    title: 'Pick your lists and where they go',
    destinationTitle: 'Where to?',
    destinationLead: 'Download a file, or copy everything into Google Tasks.',
    download: (format: string) => `Download ${format}`,
    continueToGoogle: 'Continue to Google Tasks',
  },
  export: {
    reading: (list: string, done: number, total: number) =>
      `Reading ${list} (${done + 1} of ${total})…`,
    building: 'Building the file…',
    saved: (name: string) => `Saved ${name}.`,
    savedHint: 'Pick another format to download the same lists again.',
    failed: (list: string) => `The list "${list}" could not be read.`,
    failedUnknown: 'The file could not be created. Please try again.',
    retry: 'Try again',
  },
  connectGoogle: {
    title: 'Connect Google Tasks',
    comingSoon: 'Google sign-in is the next step being built.',
  },
  authErrors: {
    cancelled: 'Sign-in was cancelled, so no access was granted.',
    popupBlocked: 'The sign-in window was blocked. Allow pop-ups for this site and try again.',
    busy: 'A sign-in window is already open. Finish or close it first.',
    consentDeclined: 'Access was not granted. Relist needs permission to read your tasks.',
    adminConsentRequired:
      'Your organization requires an administrator to approve Relist before you can sign in. Ask your IT administrator, or use a personal Microsoft account.',
    signInRequired: 'Please sign in again.',
    network: 'Microsoft could not be reached. Check your connection and try again.',
    unknown: 'Sign-in failed. Please try again.',
  },
} as const
