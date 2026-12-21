import type { ReactNode } from 'react'
import type { Project } from '@/api/projects'
import { Field } from '@/components/form'
import { FormDialog } from '@/components/form-dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'

export interface ProjectValues {
  name: string
  description: string
}

interface ProjectFormDialogProps {
  trigger: ReactNode
  title: string
  submitLabel: string
  pendingLabel: string
  project?: Project
  onSave: (values: ProjectValues, initial: ProjectValues) => Promise<unknown>
}

export function ProjectFormDialog({ project, onSave, ...dialog }: ProjectFormDialogProps) {
  return (
    <FormDialog<ProjectValues>
      {...dialog}
      description="Every project needs its own name."
      initialValues={{ name: project?.name ?? '', description: project?.description ?? '' }}
      validate={({ name }) => (name.trim() ? undefined : { name: 'Enter a name' })}
      onSave={({ name, description }, initial) =>
        onSave({ name: name.trim(), description: description.trim() }, initial)
      }
    >
      {({ values, change, errors, pending }) => (
        <>
          <Field label="Name" error={errors.name}>
            {(control) => (
              <Input
                {...control}
                readOnly={pending}
                value={values.name}
                onChange={(event) => change({ name: event.target.value })}
                maxLength={200}
                autoComplete="off"
              />
            )}
          </Field>
          <Field label="Description" error={errors.description}>
            {(control) => (
              <Textarea
                {...control}
                readOnly={pending}
                value={values.description}
                onChange={(event) => change({ description: event.target.value })}
                maxLength={5000}
                className="max-h-60"
              />
            )}
          </Field>
        </>
      )}
    </FormDialog>
  )
}
