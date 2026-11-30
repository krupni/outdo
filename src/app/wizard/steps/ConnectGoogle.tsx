import type { RefObject } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card'
import { strings } from '../../strings'

/** First Google step: connect Google (implemented by add-todo-to-google-tasks-migration). */
export function ConnectGoogle({
  onBack,
  headingRef,
}: {
  onBack: () => void
  headingRef?: RefObject<HTMLHeadingElement | null>
}) {
  return (
    <Card>
      <CardHeader>
        <h1 ref={headingRef} tabIndex={-1} className="text-xl font-semibold outline-none">
          {strings.connectGoogle.title}
        </h1>
        <CardDescription>{strings.connectGoogle.comingSoon}</CardDescription>
      </CardHeader>
      <CardContent>
        <Button variant="ghost" onClick={onBack}>
          {strings.wizard.back}
        </Button>
      </CardContent>
    </Card>
  )
}
