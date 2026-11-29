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
