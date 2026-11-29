import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js'

/**
 * Stable, opaque id derived from Microsoft ids. Graph To Do ids are Exchange
 * identifiers that embed the mailbox (and so the account), so exports never
 * write them as they are (spec: todo-export "Local and private").
 */
export function opaqueId(...parts: string[]): string {
  return bytesToHex(sha256(utf8ToBytes(parts.join('\u0000')))).slice(0, 32)
}
