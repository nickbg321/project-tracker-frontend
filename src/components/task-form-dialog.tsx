import type { ReactNode } from 'react'
import { type Task, type TaskPatch, useCreateTask, useUpdateTask } from '@/api/tasks'
import { Field } from '@/components/form'
import { FormDialog } from '@/components/form-dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'

interface TaskValues {
  description: string
  dueDate: string // empty for none
}

interface AddTaskDialogProps {
  projectId: string
  trigger: ReactNode
  onAdded: () => void
}

export function AddTaskDialog({ projectId, trigger, onAdded }: AddTaskDialogProps) {
  const create = useCreateTask(projectId)

  async function save({ description, dueDate }: TaskValues) {
    await create.mutateAsync({ description, ...(dueDate && { dueDate }) })
    onAdded()
  }

  return (
    <TaskDialog
      trigger={trigger}
      title="Add task"
      submitLabel="Add task"
      pendingLabel="Adding…"
      onSave={save}
    />
  )
}

export function EditTaskDialog({ task, trigger }: { task: Task; trigger: ReactNode }) {
  const update = useUpdateTask(task)

  async function save(values: TaskValues, initial: TaskValues) {
    const changes: TaskPatch = {}
    if (values.description !== initial.description) changes.description = values.description
    if (values.dueDate !== initial.dueDate) changes.dueDate = values.dueDate || null
    if (Object.keys(changes).length > 0) await update.mutateAsync(changes)
  }

  return (
    <TaskDialog
      trigger={trigger}
      title="Edit task"
      submitLabel="Save changes"
      pendingLabel="Saving…"
      task={task}
      onSave={save}
    />
  )
}

interface TaskDialogProps {
  trigger: ReactNode
  title: string
  submitLabel: string
  pendingLabel: string
  task?: Task
  onSave: (values: TaskValues, initial: TaskValues) => Promise<void>
}

function TaskDialog({ task, onSave, ...dialog }: TaskDialogProps) {
  return (
    <FormDialog<TaskValues>
      {...dialog}
      description="Leave the due date empty if there is none."
      initialValues={{ description: task?.description ?? '', dueDate: task?.dueDate ?? '' }}
      validate={({ description }) =>
        description.trim() ? undefined : { description: 'Describe the task' }
      }
      onSave={({ description, dueDate }, initial) =>
        onSave({ description: description.trim(), dueDate }, initial)
      }
    >
      {({ values, change, errors, pending }) => (
        <>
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
          <Field label="Due date" error={errors.dueDate}>
            {(control) => (
              <Input
                {...control}
                readOnly={pending}
                type="date"
                max="9999-12-31"
                value={values.dueDate}
                onChange={(event) => change({ dueDate: event.target.value })}
              />
            )}
          </Field>
        </>
      )}
    </FormDialog>
  )
}
