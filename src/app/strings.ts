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
/** Microsoft's announced retirement day of the To Do apps, as shown in copy. */
const RETIREMENT_DAY = '30 June 2027'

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
  retirement: {
    /** Microsoft's announced retirement of the To Do apps (spec: start-page "Retirement notice"). */
    date: '2027-06-30',
    url: 'https://support.microsoft.com/en-us/planner/to-do-to-planner',
    notice: (days: number) =>
      `Microsoft To Do apps retire on ${RETIREMENT_DAY} — ${days} ${days === 1 ? 'day' : 'days'} left`,
    retired: `Microsoft To Do apps were retired on ${RETIREMENT_DAY}`,
    link: "Microsoft's announcement",
  },
  start: {
    eyebrow: 'Free · Open source · No sign-up',
    headline: 'Microsoft To Do is closing. Take your tasks with you.',
    lead: "Your tasks won't move by themselves. Download them as CSV, JSON, Markdown, iCalendar or Todoist files — or copy them straight into Google Tasks. Everything happens in your browser.",
    readOnly: 'Read-only access. Relist never changes your tasks.',
    previewTitle: 'One screen, one click',
    previewLead: 'Pick your lists, pick where they go. The file is ready in seconds.',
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
        text: 'Relist only reads your Microsoft To Do and basic profile, and forgets both sign-ins when you close the tab.',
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
        q: 'Is Microsoft To Do really closing?',
        a: `Yes. Microsoft announced that the To Do apps on the web, Windows, Mac, iOS and Android retire on ${RETIREMENT_DAY}, for personal and work or school accounts. Your tasks are not moved automatically.`,
        source: true,
      },
      {
        q: 'What happens to my tasks?',
        a: 'Microsoft says existing tasks and lists will not move to Planner. Planner is meant for work or school accounts and is not available for personal accounts. Microsoft says it will provide a way to export To Do data before the retirement. Relist can save your tasks today.',
        source: true,
      },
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
        q: 'Why do the sign-in windows set cookies?',
        a: "The sign-in windows are Microsoft's and Google's own pages, and they use cookies there to sign you in. Relist itself sets no cookies.",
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
    reading: (done: number, total: number) => `Reading lists: ${done} of ${total}…`,
    building: 'Building the file…',
    saved: (name: string) => `Saved ${name}.`,
    savedHint: 'Pick another format to download the same lists again.',
    failed: (list: string) => `The list "${list}" could not be read.`,
    failedUnknown: 'The file could not be created. Please try again.',
    retry: 'Try again',
  },
  waits: {
    throttled: (provider: string, seconds: number) =>
      `${provider} asked Relist to slow down. Trying again in ${seconds} s…`,
    transient: (provider: string, seconds: number) =>
      `${provider} did not answer. Trying again in ${seconds} s…`,
    providers: { microsoft: 'Microsoft', google: 'Google' },
  },
  connectGoogle: {
    title: 'Connect Google Tasks',
    description:
      'Relist asks Google for access to your task lists and your email address, nothing else. Relist forgets the access when you close this tab; Disconnect also revokes it with Google.',
    connect: 'Connect Google',
    connecting: 'Waiting for the Google window…',
    loading: 'Loading Google sign-in…',
    loadFailed: 'Google sign-in could not be loaded. Check your connection and try again.',
    tryAgain: 'Try again',
    connectedAs: 'Connected as',
    disconnect: 'Disconnect',
    continue: 'Review the migration',
    listsFailed: 'Your Google task lists could not be read. Try again.',
    network: 'Google could not be reached. Check your connection and try again.',
    tasksRequired:
      'Relist needs access to Google Tasks to copy your tasks. Please allow it in the Google window.',
  },
  review: {
    title: 'Review before anything is written',
    description: 'Nothing has been written to Google yet. Check where each list goes, then start.',
    reading: 'Reading your tasks from Microsoft…',
    readFailed: (list: string) => `The list "${list}" could not be read.`,
    tryAgain: 'Try again',
    target: {
      googleDefault: 'My Tasks (Google default list)',
      new: 'New list',
      existing: 'Existing list',
    },
    conflict: (name: string) => `Google already has a list named "${name}".`,
    createNew: 'Create a new list',
    merge: 'Add to the existing list',
    counts: (tasks: number, subtasks: number) =>
      `${tasks} ${tasks === 1 ? 'task' : 'tasks'}${subtasks ? `, ${subtasks} ${subtasks === 1 ? 'subtask' : 'subtasks'}` : ''}`,
    options: 'Options',
    subtasks: 'Copy steps as Google subtasks',
    subtasksHint: 'Off: steps are written into the task notes as a checklist.',
    keepDetails: 'Keep extra details in notes',
    keepDetailsHint:
      'Importance, reminders, repeats, categories and links that Google Tasks cannot store.',
    totals: (lists: number, tasks: number, subtasks: number, requests: number) =>
      `${lists} ${lists === 1 ? 'list' : 'lists'}, ${tasks} ${tasks === 1 ? 'task' : 'tasks'}, ${subtasks} ${subtasks === 1 ? 'subtask' : 'subtasks'} — about ${requests} requests to Google.`,
    lossesTitle: 'What changes in Google Tasks',
    noLosses: 'Everything fits into Google Tasks as it is.',
    loss: (field: string, handling: string, tasks: number) =>
      `${field}: ${handling} (${tasks} ${tasks === 1 ? 'task' : 'tasks'})`,
    fields: {
      title: 'Long titles',
      notes: 'Long notes',
      status: 'Status',
      dueTime: 'Due times',
      startDate: 'Start dates',
      importance: 'Importance',
      recurrence: 'Repeats',
      reminder: 'Reminders',
      categories: 'Categories',
      links: 'Links',
      attachments: 'Attachments',
      checklist: 'Steps',
      completedAt: 'Completion dates',
      createdAt: 'Creation dates',
    },
    handling: {
      keptAsText: 'kept as text in notes',
      dropped: 'not copied',
      truncated: 'shortened',
      notCopied: 'not copied',
    },
    order: 'Tasks keep the order Microsoft returns them in.',
    reauth: (provider: string) => `Your ${provider} sign-in expired. Reconnect to read your lists.`,
    reconnect: (provider: string) => `Reconnect ${provider}`,
    start: 'Start migration',
    back: 'Back',
  },
  migrate: {
    title: 'Copying your tasks to Google',
    keepOpen: 'Keep this tab open until it is done.',
    current: (list: string) => `Now: ${list}`,
    counts: (created: number, skipped: number, failed: number, total: number) =>
      `${created} created, ${skipped} skipped, ${failed} failed of ${total}`,
    pause: 'Pause',
    resume: 'Resume',
    cancel: 'Cancel',
    paused: 'Paused. Nothing is lost: resume whenever you like.',
    rateLimited:
      'Google limited how much Relist can write for now. Resume later; what was copied stays.',
    offline: 'Google could not be reached. Check your connection and resume.',
    reauth: (provider: string) =>
      `Your ${provider} sign-in expired. Reconnect to continue where it stopped.`,
    reconnect: (provider: string) => `Reconnect ${provider}`,
    otherAccount: (provider: string) =>
      `That is a different ${provider} account. Reconnect with the account you started with to continue.`,
    leaveWarning: 'A migration is running. Leave anyway?',
  },
  report: {
    titleDone: 'Migration finished',
    titleCancelled: 'Migration cancelled',
    titleStopped: 'Migration stopped',
    journalUnavailable:
      'Your browser stopped Relist from saving its progress, so it stopped to avoid creating duplicates. Check Google Tasks before running it again.',
    unexpected:
      'Something unexpected stopped the migration. What was created stays in Google Tasks.',
    summary: (created: number, skipped: number, failed: number) =>
      `${created} created, ${skipped} skipped, ${failed} failed.`,
    failedTitle: 'Not copied',
    skippedTitle: 'Skipped',
    reasons: {
      alreadyMigrated: 'already copied in an earlier run',
      parentFailed: 'its task could not be copied',
      listFailed: 'its list could not be created',
    },
    retryFailed: 'Retry failed',
    download: 'Download report',
    forget: 'Forget previous migrations',
    forgetHint: 'The next run copies everything again, even what is already in Google.',
    forgotten: 'Previous migrations forgotten.',
    openGoogle: 'Open Google Tasks',
    again: 'Back to my lists',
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
