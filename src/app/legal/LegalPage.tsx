import { CONTACT_EMAIL, SOURCE_URL } from '../config'
import type { LegalDocument, LegalLink } from './content'

/** Turns the `issues` and `contact` tokens into real links. */
const resolve = (link: LegalLink): { href: string; label: string; external: boolean } => {
  if (link.href === 'contact')
    return { href: `mailto:${CONTACT_EMAIL}`, label: CONTACT_EMAIL, external: false }
  if (link.href === 'issues')
    return { href: `${SOURCE_URL.replace(/\/$/, '')}/issues`, label: link.label, external: true }
  return { href: link.href, label: link.label, external: true }
}

/** A privacy policy or terms page in the app shell (spec: legal-pages). */
export function LegalPage({ document: doc }: { document: LegalDocument }) {
  return (
    <article className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-4 py-12">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">{doc.title}</h1>
        <p className="text-muted-foreground text-sm">{doc.updated}</p>
        <p className="text-lg">{doc.intro}</p>
      </header>
      {doc.sections.map((section) => (
        <section key={section.heading} className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">{section.heading}</h2>
          {section.paragraphs.map((text) => (
            <p key={text} className="text-muted-foreground leading-relaxed">
              {text}
            </p>
          ))}
          {section.links && (
            <ul className="flex flex-col gap-1">
              {section.links.map((link) => {
                const { href, label, external } = resolve(link)
                return (
                  <li key={link.href + link.label}>
                    <a
                      href={href}
                      {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}
                      className="text-primary text-sm font-medium underline-offset-4 hover:underline"
                    >
                      {label}
                    </a>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      ))}
    </article>
  )
}
