import {
  ArrowRight,
  ExternalLink,
  EyeOff,
  Heart,
  LockKeyhole,
  Mail,
  MonitorSmartphone,
} from 'lucide-react'
import type { ReactNode, RefObject } from 'react'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { Account, AuthProvider } from '@/core/ports'
import { AUTHOR_NAME, AUTHOR_URL, CONTACT_EMAIL, SOURCE_URL } from '../config'
import { DESTINATIONS } from '../destinations'
import { strings } from '../strings'
import { useMicrosoftSignIn } from '../wizard/useMicrosoftSignIn'
import { AppPreview } from './AppPreview'
import { MigrationIllustration } from './MigrationIllustration'
import { RetirementNotice } from './RetirementNotice'

const t = strings.start

interface StartPageProps {
  /** Undefined when this build has no Microsoft client id. */
  auth: AuthProvider | undefined
  /** Whether Google Tasks can be chosen in this build. */
  googleAvailable: boolean
  onAccountChange: (account: Account) => void
  headingRef?: RefObject<HTMLHeadingElement | null>
  /** Injected in tests (retirement countdown). */
  now?: Date
}

/** What the visitor sees before connecting Microsoft (spec: start-page). */
export function StartPage({
  auth,
  googleAvailable,
  onAccountChange,
  headingRef,
  now,
}: StartPageProps) {
  const signIn = useMicrosoftSignIn(auth, (account) => {
    if (account) onAccountChange(account)
  })

  return (
    <div className="flex flex-col">
      <section className="relative overflow-hidden border-b">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="bg-primary/15 absolute -top-32 -left-24 size-[28rem] rounded-full blur-3xl" />
          <div className="bg-brand-soft absolute top-10 right-[-6rem] size-[26rem] rounded-full blur-3xl" />
          <div className="from-background absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t to-transparent" />
        </div>
        <div className="relative mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-12 sm:py-16">
          <div className="flex justify-center">
            <RetirementNotice {...(now ? { now } : {})} />
          </div>
          <div className="grid items-center gap-10 lg:grid-cols-[1.15fr_1fr]">
            <div className="flex flex-col items-center gap-6 text-center lg:items-start lg:text-left">
              <h1
                ref={headingRef}
                tabIndex={-1}
                className="text-4xl font-semibold tracking-tight text-balance outline-none sm:text-5xl"
              >
                {t.headline}
              </h1>
              <p className="text-muted-foreground max-w-xl text-lg text-pretty">
                {googleAvailable ? t.lead : t.leadFilesOnly}
              </p>

              {auth ? (
                <div className="flex flex-col items-center gap-3 lg:items-start">
                  <Button
                    size="lg"
                    className="shadow-primary/25 h-12 px-6 text-base shadow-lg"
                    disabled={signIn.busy}
                    onClick={() => void signIn.connect()}
                  >
                    {signIn.busy ? strings.microsoft.connecting : strings.microsoft.connect}
                    {!signIn.busy && <ArrowRight aria-hidden className="size-4" />}
                  </Button>
                  <p className="text-muted-foreground text-sm text-balance">
                    <LockKeyhole aria-hidden className="mr-1.5 inline size-3.5 align-[-2px]" />
                    {t.readOnly}
                  </p>
                </div>
              ) : (
                <Alert className="max-w-md text-left">
                  <AlertDescription>{strings.microsoft.notConfigured}</AlertDescription>
                </Alert>
              )}
              {signIn.error && (
                <Alert variant="destructive" className="max-w-md text-left">
                  <AlertDescription>{strings.authErrors[signIn.error]}</AlertDescription>
                </Alert>
              )}
              <p className="text-primary text-xs font-medium tracking-wide">{t.eyebrow}</p>
            </div>
            <MigrationIllustration google={googleAvailable} className="mx-auto w-full max-w-md" />
          </div>
        </div>
      </section>

      <div className="mx-auto flex w-full max-w-5xl flex-col gap-20 px-4 py-16">
        <section
          aria-labelledby="destinations-title"
          className="bg-muted/30 grid items-center gap-10 rounded-3xl border p-6 sm:p-10 lg:grid-cols-[1fr_1.1fr]"
        >
          <div className="flex flex-col gap-6">
            <SectionHeading id="destinations-title" title={t.destinationsTitle}>
              {t.destinationsLead}
            </SectionHeading>
            <ul className="flex flex-col gap-4">
              {DESTINATIONS.map(({ id, icon: Icon, name, pitch }) => {
                const unavailable = id === 'google' && !googleAvailable
                return (
                  <li key={id} className="flex gap-3">
                    <span className="bg-background text-primary flex size-9 shrink-0 items-center justify-center rounded-lg border">
                      <Icon aria-hidden className="size-4.5" />
                    </span>
                    <span className="flex flex-col gap-0.5">
                      <span className="flex flex-wrap items-center gap-2 text-sm font-medium">
                        {name}
                        {unavailable && (
                          <Badge variant="secondary">
                            {strings.destinations.google.unavailable}
                          </Badge>
                        )}
                      </span>
                      <span className="text-muted-foreground text-sm">{pitch}</span>
                    </span>
                  </li>
                )
              })}
            </ul>
          </div>
          <AppPreview google={googleAvailable} className="w-full" />
        </section>

        <section aria-labelledby="trust-title" className="flex flex-col gap-6">
          <SectionHeading id="trust-title" title={t.trustTitle} />
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <TrustItem
              icon={MonitorSmartphone}
              title={t.trust.browser.title}
              text={googleAvailable ? t.trust.browser.text : t.trust.browser.textFilesOnly}
            />
            <TrustItem icon={EyeOff} {...t.trust.tracking} />
            <TrustItem icon={LockKeyhole} {...t.trust.readOnly} />
            <TrustItem icon={Heart} title={t.trust.free.title} text={t.trust.free.text}>
              <a
                href={SOURCE_URL}
                target="_blank"
                rel="noreferrer"
                className="text-primary text-sm font-medium underline-offset-4 hover:underline"
              >
                {t.trust.free.link}
              </a>
            </TrustItem>
          </ul>
        </section>

        <section aria-labelledby="how-title" className="flex flex-col gap-6">
          <SectionHeading id="how-title" title={t.howTitle} />
          <ol className="grid gap-6 sm:grid-cols-3">
            {t.how.map((item, index) => {
              const step = googleAvailable || !('filesOnly' in item) ? item : item.filesOnly
              return (
                <li key={step.title} className="flex flex-col gap-2">
                  <span className="bg-primary text-primary-foreground flex size-8 items-center justify-center rounded-full text-sm font-semibold">
                    {index + 1}
                  </span>
                  <h3 className="font-medium">{step.title}</h3>
                  <p className="text-muted-foreground text-sm">{step.text}</p>
                </li>
              )
            })}
          </ol>
        </section>

        <section aria-labelledby="faq-title" className="flex flex-col gap-6">
          <SectionHeading id="faq-title" title={t.faqTitle} />
          <Accordion type="multiple" className="rounded-xl border">
            {t.faq.map((item) => (
              <AccordionItem key={item.q} value={item.q}>
                <AccordionTrigger>{item.q}</AccordionTrigger>
                <AccordionContent className="text-muted-foreground">
                  {googleAvailable || !('aFilesOnly' in item) ? item.a : item.aFilesOnly}
                  {'source' in item && (
                    <>
                      {' '}
                      <a
                        href={strings.retirement.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-primary font-medium underline-offset-4 hover:underline"
                      >
                        {strings.retirement.link}
                      </a>
                    </>
                  )}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>

        <section
          aria-labelledby="contact-title"
          className="bg-muted/30 flex flex-col items-start gap-5 rounded-3xl border p-6 sm:flex-row sm:items-center sm:justify-between sm:p-10"
        >
          <div className="flex max-w-xl flex-col gap-1">
            <h2 id="contact-title" className="text-2xl font-semibold tracking-tight">
              {t.contact.title}
            </h2>
            <p className="text-muted-foreground">{t.contact.text}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button asChild>
              <a href={`mailto:${CONTACT_EMAIL}`}>
                <Mail aria-hidden className="size-4" />
                {t.contact.email}
              </a>
            </Button>
            <Button asChild variant="outline">
              <a href={AUTHOR_URL} target="_blank" rel="noreferrer">
                <ExternalLink aria-hidden className="size-4" />
                {t.contact.site(AUTHOR_NAME)}
              </a>
            </Button>
          </div>
        </section>
      </div>
    </div>
  )
}

function SectionHeading(props: { id: string; title: string; children?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <h2 id={props.id} className="text-2xl font-semibold tracking-tight">
        {props.title}
      </h2>
      {props.children && <p className="text-muted-foreground">{props.children}</p>}
    </div>
  )
}

function TrustItem(props: {
  icon: typeof Heart
  title: string
  text: string
  children?: ReactNode
}) {
  const Icon = props.icon
  return (
    <li className="flex flex-col gap-2">
      <Icon aria-hidden className="text-primary size-6" />
      <h3 className="font-medium">{props.title}</h3>
      <p className="text-muted-foreground text-sm">{props.text}</p>
      {props.children}
    </li>
  )
}
