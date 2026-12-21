import { type FormEvent, type ReactNode, useState } from 'react'
import { FieldError } from '@/components/form'
import { PendingButton } from '@/components/pending-button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { type FormErrors, toFormErrors } from '@/lib/form-errors'

interface FormProps<Values> {
  initialValues: Values
  submitLabel: string
  pendingLabel: string
  validate: (values: Values) => FormErrors | undefined
  /** `initial` is what the form showed at first, which a later refetch does not change. */
  onSave: (values: Values, initial: Values) => Promise<unknown>
  children: (form: {
    values: Values
    change: (changes: Partial<Values>) => void
    errors: FormErrors
    pending: boolean
  }) => ReactNode
}

interface FormDialogProps<Values> extends FormProps<Values> {
  /** The button that opens the dialog. */
  trigger: ReactNode
  title: string
  description: string
}

/** A form in a dialog that stays open and locked until its save ends. */
export function FormDialog<Values extends object>({
  trigger,
  title,
  description,
  ...form
}: FormDialogProps<Values>) {
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  return (
    <Dialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-md" showCloseButton={!pending}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <Form {...form} pending={pending} setPending={setPending} onSaved={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}

interface LockableFormProps<Values> extends FormProps<Values> {
  pending: boolean
  setPending: (pending: boolean) => void
  onSaved: () => void
}

// Mounted only while the dialog is open, so it always starts from the current values.
function Form<Values extends object>({
  initialValues,
  submitLabel,
  pendingLabel,
  validate,
  onSave,
  children,
  pending,
  setPending,
  onSaved,
}: LockableFormProps<Values>) {
  const [initial] = useState(initialValues)
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState<FormErrors>({})

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (pending) return
    const invalid = validate(values)
    setErrors(invalid ?? {})
    if (invalid) return
    setPending(true)
    try {
      await onSave(values, initial)
      onSaved()
    } catch (error) {
      setErrors(toFormErrors(error, Object.keys(initial)))
    } finally {
      setPending(false)
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="grid gap-4">
      {children({
        values,
        change: (changes) => setValues((current) => ({ ...current, ...changes })),
        errors,
        pending,
      })}
      <FieldError message={errors.form} />
      <DialogFooter>
        <PendingButton type="submit" pending={pending} pendingLabel={pendingLabel}>
          {submitLabel}
        </PendingButton>
      </DialogFooter>
    </form>
  )
}
