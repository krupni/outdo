import conventional from '@commitlint/config-conventional'

/** Conventional Commits, plus `spec:` for OpenSpec-only changes (CONTRIBUTING.md). */
export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'type-enum': [2, 'always', [...conventional.rules['type-enum'][2], 'spec']],
  },
}
