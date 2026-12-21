import {
  CalendarIcon,
  CircleCheckIcon,
  CircleDotIcon,
  CircleIcon,
  Loader2Icon,
  PencilIcon,
  Trash2Icon,
} from 'lucide-react'
import { useId } from 'react'
import { toast } from 'sonner'
import { type Task, type TaskStatus, useDeleteTask, useSetTaskStatus } from '@/api/tasks'
import { ConfirmDelete } from '@/components/confirm-delete'
import { EditTaskDialog } from '@/components/task-form-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { formatDueDate } from '@/lib/format'
import { TASK_STATUSES } from '@/lib/search'
import { cn } from '@/lib/utils'

const STATUS_ICONS = {
  open: <CircleIcon className="text-muted-foreground" />,
  in_progress: <CircleDotIcon className="text-amber-600 dark:text-amber-400" />,
  done: <CircleCheckIcon className="text-emerald-600 dark:text-emerald-400" />,
}

export function TaskRow({ task }: { task: Task }) {
  const setStatus = useSetTaskStatus(task)
  const deleteTask = useDeleteTask(task)
  const descriptionId = useId()
  // Shown at once; the spinner says that it is not saved yet.
  const status = setStatus.isPending ? setStatus.variables : task.status
  const done = status === 'done'

  const changeStatus = (status: TaskStatus) =>
    setStatus.mutate(status, {
      onError: (error) =>
        toast.error('Could not change the status', { description: error.message }),
    })

  return (
    <li
      aria-labelledby={descriptionId}
      aria-busy={setStatus.isPending}
      className="flex flex-wrap items-start gap-x-2 gap-y-1 px-3 py-3 sm:flex-nowrap"
    >
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`${done ? 'Reopen' : 'Mark done'}: ${task.description}`}
        onClick={() => changeStatus(done ? 'open' : 'done')}
        className="[&_svg:not([class*='size-'])]:size-5"
      >
        {setStatus.isPending ? (
          <Loader2Icon className="animate-spin text-muted-foreground" />
        ) : (
          STATUS_ICONS[status]
        )}
      </Button>

      <div className="min-w-0 flex-1 basis-3/4 pt-1 sm:basis-auto">
        <p
          id={descriptionId}
          className={cn(
            'text-sm wrap-anywhere whitespace-pre-wrap',
            done && 'text-muted-foreground line-through',
          )}
        >
          {task.description}
        </p>
        {task.dueDate && (
          <p className="mt-1.5 flex items-center gap-2 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <CalendarIcon className="size-3.5" aria-hidden />
              {formatDueDate(task.dueDate)}
            </span>
            {task.overdue && !done && <Badge variant="destructive">Overdue</Badge>}
          </p>
        )}
      </div>

      <div className="ml-auto flex items-center gap-1">
        <Select value={status} onValueChange={(value) => changeStatus(value as TaskStatus)}>
          <SelectTrigger size="sm" className="w-32" aria-label={`Status of ${task.description}`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper">
            {Object.entries(TASK_STATUSES).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <EditTaskDialog
          task={task}
          trigger={
            <Button variant="ghost" size="icon-sm" aria-label={`Edit task: ${task.description}`}>
              <PencilIcon />
            </Button>
          }
        />
        <ConfirmDelete
          trigger={
            <Button variant="ghost" size="icon-sm" aria-label={`Delete task: ${task.description}`}>
              <Trash2Icon />
            </Button>
          }
          title="Delete this task?"
          description={task.description}
          confirmLabel="Delete task"
          onConfirm={() => deleteTask.mutateAsync()}
        />
      </div>
    </li>
  )
}
