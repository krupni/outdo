# Tasks

All work is in `src/app` (plus `index.html`, README). Decisions are in
`design.md`; behavior in `specs/start-page` and `specs/destination-choice`.

## 1. Align in-flight specs

- [x] 1.1 Amend `add-todo-to-google-tasks-migration/specs/migration-run` "Guided steps" (connect Microsoft, choose lists and destination; Google steps only for Google Tasks) and `add-todo-export/specs/todo-export` "Export without Google" (download triggered from the destination choice); verify `pnpm openspec validate --all --strict` passes

## 2. Shared building blocks

- [x] 2.1 Add `destinations.ts` (order, icon, name and hint per destination; Todoist hint about completed tasks) and the copy for `start`, `destinations` and `choose` in `strings.ts`; verify a unit test that the six destinations are in spec order and every export format has an entry
- [x] 2.2 Extract `useMicrosoftSignIn` (busy state, error mapping) from `ConnectMicrosoft`; verify the existing sign-in tests pass against the hook (cancelled, pop-up blocked, admin consent)
- [x] 2.3 Split `Export.tsx` into `useExport` and `ExportStatus` (progress, saved confirmation, read failure with retry, session expired with sign-in); verify the existing export tests pass after moving them to the new units
- [x] 2.4 Add optional `google?: AuthProvider` to `Services` without wiring an adapter; verify `pnpm typecheck` and `composition.test.ts` pass

## 3. Visual system and shell

- [x] 3.1 Add the indigo `--primary` and `--brand-soft` tokens for light and dark in `index.css`; verify contrast of `--primary` on `--primary-foreground` is at least 4.5:1 in both themes (record the ratios in the PR)
- [x] 3.2 Update `AppShell` (logo mark, wordmark, source link, theme toggle; footer privacy statement on every screen; width per screen) and `index.html` title and description; verify `App.test.tsx` still finds the privacy statement and source link

## 4. Start page

- [x] 4.1 Build `StartPage` with hero and connect action, sign-in errors, and the "not configured" notice; verify component tests for: first visit shows the headline and button and no stepper, pop-up blocked message, not-configured notice
- [x] 4.2 Add the destinations, trust, how-it-works and FAQ sections; verify tests that all six destinations are listed, Google is marked "not available yet" without a Google service, each privacy statement is present, the source link uses `SOURCE_URL`, and a FAQ answer opens with the keyboard

## 5. Lists and destination screen

- [x] 5.1 Add the account bar (name, Disconnect) and the "Where to?" radio group to `ChooseLists`, CSV by default, Google disabled without a Google service; verify tests for default choice, arrow-key movement, disabled Google tile, and Disconnect returning to the start page
- [x] 5.2 Make the main action follow the destination ("Download <format>", "Continue to Google Tasks"), disabled with a reason when no list is selected; verify tests for each label and the disabled state
- [x] 5.3 Run the export in place with `useExport`/`ExportStatus`, lock lists and destination while it runs, keep the selection afterwards; verify tests for progress, saved confirmation, a second download in another format with the same lists, read failure and session expired
- [x] 5.4 Make the summary and main action sticky below 640 px; verify in the browser at 375 px with 30 fake lists that both stay visible while scrolling (screenshot in the PR)

## 6. Wizard flow

- [x] 6.1 Replace the step index in `Wizard` with the `start | choose | google` screen model, render `Stepper` with the four Google steps only on the Google path, move focus to the new screen's heading on change; remove the old Export screen; verify `Wizard.test.tsx` for: reload while signed in lands on choose, file path never shows a stepper, Google path shows connect Google as current
- [x] 6.2 Add a flow test that goes start → connect → download CSV with fakes and asserts `document.cookie` is empty and no `fetch` targets an origin outside the CSP allowlist; verify it passes

## 7. Docs and integration check

- [x] 7.1 Update README ("How it works", export section) to the new flow; verify links and that described labels match `strings.ts`
- [x] 7.2 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` and `pnpm smoke`; check the start page and the choose screen in light and dark mode at 320, 375 and 1280 px in the browser; run the `architecture-reviewer` and `privacy-reviewer` subagents on the diff and fix blocking findings

## Workflow follow-up

- Archive with `openspec archive redesign-start-and-destination` after merge, after `add-todo-export` is archived.
