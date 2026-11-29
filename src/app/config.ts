/**
 * Public source repository, shown in the footer. CI sets VITE_SOURCE_URL from
 * the GitHub repository it builds; `.env` holds the default for local builds.
 */
export const SOURCE_URL: string = import.meta.env.VITE_SOURCE_URL ?? 'https://github.com/'
