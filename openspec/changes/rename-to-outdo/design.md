# Design

## Decisions

- **Whole-word replacement** of `Relist` → `OutDo` and `relist` → `outdo`
  (case-sensitive, word boundaries), so identifiers such as `ensureList`
  are untouched. Accepted ADRs in `docs/adr/` and `pnpm-lock.yaml` are
  excluded.
- **Spelling:** `OutDo` in prose and UI; `outdo` in identifiers, file names
  and keys.
- **Base path:** `BASE_PATH: ${{ vars.PAGES_BASE_PATH || format('/{0}/',
  github.event.repository.name) }}` in the deploy workflow. For a subdomain
  set `PAGES_BASE_PATH=/` and the custom domain in Settings → Pages (with
  Actions deployments no `CNAME` file is needed).

### External API endpoints and OAuth scopes

None changed. The OAuth app names shown in Microsoft's and Google's sign-in
windows are set in their consoles by the owner.
