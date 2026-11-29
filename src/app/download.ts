import type { ExportFile } from '@/core/domain'

/** Long enough for any browser to start the download. */
export const REVOKE_AFTER_MS = 30_000

/**
 * Hands a generated file to the browser's download (spec: todo-export "Local
 * and private"). No network request: a temporary object URL that is revoked
 * right after the download starts.
 */
export function saveFile(file: ExportFile, doc: Document = document): void {
  const part = typeof file.content === 'string' ? file.content : new Uint8Array(file.content)
  const url = URL.createObjectURL(new Blob([part], { type: file.mimeType }))
  const link = doc.createElement('a')
  link.href = url
  link.download = file.name
  link.rel = 'noopener'
  link.style.display = 'none'
  doc.body.append(link)
  try {
    link.click()
  } finally {
    link.remove()
    // Revoke later, not right away: Firefox and Safari can still be reading
    // the URL after click(), and an early revoke cancels the download.
    setTimeout(() => URL.revokeObjectURL(url), REVOKE_AFTER_MS)
  }
}
