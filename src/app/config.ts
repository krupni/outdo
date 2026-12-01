/**
 * Public source repository, shown in the footer and used for the issues link.
 * Forks set VITE_SOURCE_URL (the Pages workflow does it automatically).
 */
export const SOURCE_URL: string =
  import.meta.env.VITE_SOURCE_URL || 'https://github.com/krupni/outdo'
