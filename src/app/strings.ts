/**
 * All user-facing copy lives here so the UI can be translated later.
 */
export const strings = {
  appName: 'Relist',
  tagline: 'Move your tasks from Microsoft To Do to Google Tasks',
  privacy:
    'Your data is processed only in this browser. Relist has no server: tasks go straight from Microsoft to Google.',
  sourceLink: 'Source code',
  steps: {
    connectMicrosoft: 'Connect Microsoft',
    chooseLists: 'Choose lists',
    connectGoogle: 'Connect Google',
    review: 'Review',
    migrate: 'Migrate',
    report: 'Report',
  },
  comingSoon: 'The migration wizard is under construction.',
  microsoft: {
    title: 'Connect Microsoft To Do',
    description:
      'Sign in with a personal or work Microsoft account. Relist only asks to read your tasks and never changes them.',
    connect: 'Connect Microsoft',
    connecting: 'Waiting for the Microsoft window…',
    connectedAs: 'Connected as',
    disconnect: 'Disconnect',
    notConfigured:
      'Microsoft sign-in is not configured. Set VITE_MS_CLIENT_ID in .env.local (see README).',
  },
  wizard: {
    back: 'Back',
    continue: 'Continue',
  },
  chooseLists: {
    title: 'Choose lists to migrate',
    description:
      'Relist reads your lists to count their tasks. Nothing is copied until you confirm on the review step.',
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
  export: {
    download: 'Download',
    title: 'Download your tasks',
    description:
      'The file is built in this browser and saved to your device. Nothing is uploaded, and Google is not needed.',
    formatLegend: 'Format',
    formats: {
      json: {
        label: 'JSON',
        hint: 'Complete backup with every detail, for programs or a later migration.',
      },
      csv: { label: 'CSV', hint: 'Spreadsheet for Excel, Numbers or Google Sheets.' },
      markdown: {
        label: 'Markdown',
        hint: 'Readable notes for Obsidian, Notion or any text editor.',
      },
      ical: {
        label: 'iCalendar (.ics)',
        hint: 'Tasks for Thunderbird, Nextcloud Tasks, Evolution and similar apps.',
      },
      todoist: {
        label: 'Todoist CSV',
        hint: "Todoist's import format, one file per list (zipped if several). Completed tasks are left out because Todoist cannot import them. For importing into Todoist, not for opening in a spreadsheet.",
      },
    },
    reading: (list: string, done: number, total: number) =>
      `Reading ${list} (${done + 1} of ${total})…`,
    building: 'Building the file…',
    saved: (name: string) => `Saved ${name}.`,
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
