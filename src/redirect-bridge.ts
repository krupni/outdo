/**
 * MSAL 5 redirect bridge (redirect.html): passes the sign-in response from
 * the popup back to the app window over BroadcastChannel, then closes.
 * Same origin only, no third-party code. Errors are not logged: the URL and
 * error may carry auth codes.
 */
import { broadcastResponseToMainFrame } from '@azure/msal-browser/redirect-bridge'

broadcastResponseToMainFrame().catch(() => {
  const status = document.getElementById('status')
  if (status)
    status.textContent = 'Sign-in could not be completed. Close this window and try again.'
})
