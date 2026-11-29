import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { strings } from '../../strings'

/** Step 3: connect Google (implemented in task group 5). */
export function ConnectGoogle({ onBack }: { onBack: () => void }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{strings.connectGoogle.title}</CardTitle>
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
