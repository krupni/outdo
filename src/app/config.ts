/**
 * Public source repository, shown in the footer and used for the issues link.
 * Forks set VITE_SOURCE_URL (the Pages workflow does it automatically).
 */
export const SOURCE_URL: string =
  import.meta.env.VITE_SOURCE_URL || 'https://github.com/krupni/outdo'

/** Where visitors write with questions and ideas (spec: site-contact). */
export const CONTACT_EMAIL: string = import.meta.env.VITE_CONTACT_EMAIL || 'contact@krupni.com'

/** The author's website, linked in the footer and the contact block. */
export const AUTHOR_URL: string = webUrlOr(import.meta.env.VITE_AUTHOR_URL, 'https://krupni.com')

/** Link text for AUTHOR_URL: its host name, e.g. `krupni.com`. */
export const AUTHOR_NAME: string = hostOf(AUTHOR_URL)

/** `value` if it is an http(s) URL, else `fallback` (never a `javascript:` link). */
function webUrlOr(value: string | undefined, fallback: string): string {
  try {
    const { protocol } = new URL(value ?? '')
    return protocol === 'https:' || protocol === 'http:' ? (value as string) : fallback
  } catch {
    return fallback
  }
}

function hostOf(url: string): string {
  try {
    return new URL(url).host
  } catch {
    return url
  }
}
