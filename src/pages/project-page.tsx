import { getRouteApi, Link, Navigate } from '@tanstack/react-router'
import { ArrowLeftIcon, ListTodoIcon, PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { isNotFound } from '@/api/client'
import {
  type Project,
  type ProjectPatch,
  useDeleteProject,
  useProject,
  useUpdateProject,
} from '@/api/projects'
import { usePrefetchTasks, useTasks } from '@/api/tasks'
import { ConfirmDelete } from '@/components/confirm-delete'
import { Pagination } from '@/components/pagination'
import { ProjectFormDialog, type ProjectValues } from '@/components/project-form-dialog'
import { ProjectStatusBadge } from '@/components/project-status'
import { SearchBox } from '@/components/search-box'
import { EmptyState, ListSkeleton, LoadError, NotFound, QueryList } from '@/components/states'
import { TaskFilters } from '@/components/task-filters'
import { AddTaskDialog } from '@/components/task-form-dialog'
import { TaskRow } from '@/components/task-row'
import { Button } from '@/components/ui/button'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { lastPage } from '@/lib/search'

const route = getRouteApi('/projects/$projectId')

export function ProjectPage() {
  const { projectId } = route.useParams()
  const { data: project, error, refetch } = useProject(projectId)
  // The task list only renders once the project is here, but its request need not wait.
  usePrefetchTasks(projectId, route.useSearch())
  useDocumentTitle(project?.name ?? 'Project')

  if (isNotFound(error)) return <NotFound title="Project not found" />
  if (!project) {
    return error ? (
      <LoadError error={error} onRetry={() => void refetch()} />
    ) : (
      <ListSkeleton label="Loading project" />
    )
  }
  // The key gives each project its own form and dialog state.
  return (
    <div key={projectId}>
      <Button variant="link" className="mb-3 px-0 text-muted-foreground" asChild>
        <Link to="/projects">
          <ArrowLeftIcon /> All projects
        </Link>
      </Button>
      <ProjectHeader project={project} />
      <Tasks projectId={projectId} />
    </div>
  )
}

function ProjectHeader({ project }: { project: Project }) {
  const update = useUpdateProject(project.id)
  const remove = useDeleteProject(project.id)
  const navigate = route.useNavigate()

  async function save({ name, description }: ProjectValues, initial: ProjectValues) {
    const changes: ProjectPatch = {}
    if (name !== initial.name) changes.name = name
    if (description !== initial.description) changes.description = description
    if (Object.keys(changes).length > 0) await update.mutateAsync(changes)
  }

  async function confirmDelete() {
    await remove.mutateAsync()
    await navigate({ to: '/projects' })
  }

  return (
    <div className="mb-8 flex flex-wrap items-start justify-between gap-4 sm:flex-nowrap">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h1 className="text-2xl font-semibold tracking-tight wrap-anywhere">{project.name}</h1>
          <ProjectStatusBadge status={project.status} />
        </div>
        {project.description && (
          <p className="mt-2 text-sm wrap-anywhere whitespace-pre-wrap text-muted-foreground">
            {project.description}
          </p>
        )}
      </div>
      <div className="flex shrink-0 gap-2">
        <ProjectFormDialog
          trigger={
            <Button variant="outline">
              <PencilIcon /> Edit
            </Button>
          }
          title="Edit project"
          submitLabel="Save changes"
          pendingLabel="Saving…"
          project={project}
          onSave={save}
        />
        <ConfirmDelete
          trigger={
            <Button variant="destructive">
              <Trash2Icon /> Delete
            </Button>
          }
          title="Delete this project?"
          description={`“${project.name}” and all of its tasks will be deleted for good.`}
          confirmLabel="Delete project"
          onConfirm={confirmDelete}
        />
      </div>
    </div>
  )
}

function Tasks({ projectId }: { projectId: string }) {
  const search = route.useSearch()
  const navigate = route.useNavigate()

  return (
    <section aria-label="Tasks" className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-lg font-semibold tracking-tight">Tasks</h2>
        <AddTaskDialog
          projectId={projectId}
          trigger={
            <Button>
              <PlusIcon /> Add task
            </Button>
          }
          // New tasks are open and come first, so go where this one is visible.
          onAdded={() => void navigate({ search: {}, resetScroll: false })}
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <SearchBox
          label="Search tasks"
          value={search.q}
          onSearch={(q) =>
            void navigate({
              search: ({ status, overdue }) => ({ q, status, overdue }),
              replace: true,
              resetScroll: false,
            })
          }
          className="min-w-40 flex-1"
        />
        <TaskFilters
          filters={search}
          onChange={(filters) =>
            void navigate({ search: ({ q }) => ({ q, ...filters }), resetScroll: false })
          }
        />
      </div>
      <TaskList projectId={projectId} />
    </section>
  )
}

function TaskList({ projectId }: { projectId: string }) {
  const search = route.useSearch()
  const { page = 1, q, status, overdue } = search
  const query = useTasks(projectId, search)

  return (
    <QueryList query={query} label="Loading tasks">
      {(data) => {
        if (data.items.length === 0) {
          // Happens after deleting the last task of the last page.
          if (page > 1) {
            const last = lastPage(data.total)
            return (
              <Navigate
                to="/projects/$projectId"
                params={{ projectId }}
                search={{ q, status, overdue, page: last === 1 ? undefined : last }}
                replace
              />
            )
          }
          return (
            <EmptyState
              icon={ListTodoIcon}
              title={q || status || overdue ? 'No tasks match these filters' : 'No tasks yet'}
            />
          )
        }
        return (
          <>
            <ul className="divide-y rounded-xl border bg-card shadow-card">
              {data.items.map((task) => (
                <TaskRow key={task.id} task={task} />
              ))}
            </ul>
            <Pagination page={page} total={data.total} />
          </>
        )
      }}
    </QueryList>
  )
}
