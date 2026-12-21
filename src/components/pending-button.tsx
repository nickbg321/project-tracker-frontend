import { Loader2Icon } from 'lucide-react'
import type { ComponentProps } from 'react'
import { Button } from '@/components/ui/button'

interface PendingButtonProps extends ComponentProps<typeof Button> {
  pending: boolean
  /** Replaces the label while the request runs, such as "Saving…". */
  pendingLabel: string
}

export function PendingButton({ pending, pendingLabel, children, ...props }: PendingButtonProps) {
  return (
    <Button {...props} disabled={pending}>
      {pending ? (
        <>
          <Loader2Icon className="animate-spin" aria-hidden /> {pendingLabel}
        </>
      ) : (
        children
      )}
    </Button>
  )
}
