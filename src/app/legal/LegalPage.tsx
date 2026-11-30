import { SOURCE_URL } from '../config'
import type { LegalDocument, LegalLink } from './content'

const resolve = (link: LegalLink) =>
  link.href === 'issues' ? `${SOURCE_URL.replace(/\/$/, '')}/issues` : link.href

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
              {section.links.map((link) => (
                <li key={link.label}>
                  <a
                    href={resolve(link)}
                    target="_blank"
                    rel="noreferrer"
                    className="text-primary text-sm font-medium underline-offset-4 hover:underline"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </article>
  )
}
