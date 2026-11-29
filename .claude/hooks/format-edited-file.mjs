#!/usr/bin/env node
// Claude Code PostToolUse hook: after the agent edits or writes a file, apply
// Biome's safe fixes and formatting to that file only, so agent edits always
// match `pnpm lint`. Never blocks the agent: any failure exits 0 silently.
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join, relative } from 'node:path'

const FORMATTABLE = /\.(ts|tsx|js|mjs|cjs|jsx|json|jsonc|css|md|yml|yaml|html)$/

let input = ''
for await (const chunk of process.stdin) input += chunk

try {
  const { tool_input: toolInput, cwd } = JSON.parse(input)
  const projectDir = process.env.CLAUDE_PROJECT_DIR ?? cwd
  const filePath = toolInput?.file_path
  if (!filePath || !FORMATTABLE.test(filePath) || !existsSync(filePath)) process.exit(0)

  const rel = relative(projectDir, filePath)
  if (rel.startsWith('..')) process.exit(0) // outside the project

  const biome = join(projectDir, 'node_modules', '.bin', 'biome')
  if (!existsSync(biome)) process.exit(0) // dependencies not installed yet

  execFileSync(biome, ['check', '--write', '--no-errors-on-unmatched', rel], {
    cwd: projectDir,
    stdio: 'ignore',
  })
} catch {
  // Lint errors that cannot be auto-fixed are reported by `pnpm lint` later.
}
process.exit(0)
