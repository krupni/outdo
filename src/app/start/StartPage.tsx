import { ArrowRight, EyeOff, Heart, LockKeyhole, MonitorSmartphone } from 'lucide-react'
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
import { SOURCE_URL } from '../config'
import { DESTINATIONS } from '../destinations'
import { strings } from '../strings'
import { useMicrosoftSignIn } from '../wizard/useMicrosoftSignIn'

const t = strings.start

interface StartPageProps {
  /** Undefined when this build has no Microsoft client id. */
  auth: AuthProvider | undefined
  /** Whether Google Tasks can be chosen in this build. */
  googleAvailable: boolean
  onAccountChange: (account: Account) => void
  headingRef?: RefObject<HTMLHeadingElement | null>
}

/** What the visitor sees before connecting Microsoft (spec: start-page). */
export function StartPage({ auth, googleAvailable, onAccountChange, headingRef }: StartPageProps) {
  const signIn = useMicrosoftSignIn(auth, (account) => {
    if (account) onAccountChange(account)
  })

  return (
    <div className="flex flex-col">
      <section className="relative overflow-hidden border-b">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,var(--brand-soft),transparent_70%)]"
        />
        <div className="relative mx-auto flex w-full max-w-3xl flex-col items-center gap-6 px-4 py-16 text-center sm:py-24">
          <p className="text-primary bg-background/70 rounded-full border px-3 py-1 text-xs font-medium">
            {t.eyebrow}
          </p>
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="text-4xl font-semibold tracking-tight text-balance outline-none sm:text-5xl"
          >
            {t.headline}
          </h1>
          <p className="text-muted-foreground max-w-2xl text-lg text-pretty">{t.lead}</p>

          {auth ? (
            <div className="flex flex-col items-center gap-3">
              <Button
                size="lg"
                className="h-12 px-6 text-base"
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
        </div>
      </section>

      <div className="mx-auto flex w-full max-w-5xl flex-col gap-20 px-4 py-16">
        <section aria-labelledby="destinations-title" className="flex flex-col gap-6">
          <SectionHeading id="destinations-title" title={t.destinationsTitle}>
            {t.destinationsLead}
          </SectionHeading>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {DESTINATIONS.map(({ id, icon: Icon, name, hint }) => {
              const unavailable = id === 'google' && !googleAvailable
              return (
                <li key={id} className="bg-card flex gap-3 rounded-xl border p-4">
                  <span className="bg-brand-soft text-primary flex size-10 shrink-0 items-center justify-center rounded-lg border">
                    <Icon aria-hidden className="size-5" />
                  </span>
                  <span className="flex flex-col gap-1">
                    <span className="flex flex-wrap items-center gap-2 font-medium">
                      {name}
                      {unavailable && (
                        <Badge variant="secondary">{strings.destinations.google.unavailable}</Badge>
                      )}
                    </span>
                    <span className="text-muted-foreground text-sm">{hint}</span>
                  </span>
                </li>
              )
            })}
          </ul>
        </section>

        <section aria-labelledby="trust-title" className="flex flex-col gap-6">
          <SectionHeading id="trust-title" title={t.trustTitle} />
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <TrustItem icon={MonitorSmartphone} {...t.trust.browser} />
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
            {t.how.map((step, index) => (
              <li key={step.title} className="flex flex-col gap-2">
                <span className="bg-primary text-primary-foreground flex size-8 items-center justify-center rounded-full text-sm font-semibold">
                  {index + 1}
                </span>
                <h3 className="font-medium">{step.title}</h3>
                <p className="text-muted-foreground text-sm">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="faq-title" className="flex flex-col gap-6">
          <SectionHeading id="faq-title" title={t.faqTitle} />
          <Accordion type="multiple" className="rounded-xl border">
            {t.faq.map(({ q, a }) => (
              <AccordionItem key={q} value={q}>
                <AccordionTrigger>{q}</AccordionTrigger>
                <AccordionContent className="text-muted-foreground">{a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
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
