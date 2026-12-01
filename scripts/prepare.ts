/**
 * `pnpm install` lifecycle: installs the git hooks (lefthook) in a git
 * checkout only. Container builds (Coolify, Docker, Railpack) copy the source
 * without `.git`, where `lefthook install` would fail the install.
 */
import { execSync } from 'node:child_process'
import { existsSync } from 'node:fs'

if (existsSync('.git')) execSync('lefthook install', { stdio: 'inherit' })
