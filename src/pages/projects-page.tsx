import { getRouteApi, Link, Navigate } from '@tanstack/react-router'
import { FolderOpenIcon, PlusIcon, SearchXIcon } from 'lucide-react'
import { type Project, useCreateProject, useProjects } from '@/api/projects'
import { Pagination } from '@/components/pagination'
import { ProjectFilter } from '@/components/project-filter'
import { ProjectFormDialog, type ProjectValues } from '@/components/project-form-dialog'
import { ProjectStatusBadge } from '@/components/project-status'
import { SearchBox } from '@/components/search-box'
import { EmptyState, QueryList } from '@/components/states'
import { Button } from '@/components/ui/button'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { formatTimestamp } from '@/lib/format'
import { lastPage } from '@/lib/search'

const route = getRouteApi('/projects')

export function ProjectsPage() {
  useDocumentTitle('Projects')
  return (
    <>
      <div className="mb-6 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Projects</h1>
        <NewProject />
      </div>
      <ProjectFilters />
      <ProjectList />
    </>
  )
}

function NewProject() {
  const create = useCreateProject()
  const navigate = route.useNavigate()

  async function save(values: ProjectValues) {
    const { id } = await create.mutateAsync(values)
    await navigate({ to: '/projects/$projectId', params: { projectId: id } })
  }

  return (
    <ProjectFormDialog
      trigger={
        <Button>
          <PlusIcon /> New project
        </Button>
      }
      title="New project"
      submitLabel="Create project"
      pendingLabel="Creating…"
      onSave={save}
    />
  )
}

function ProjectFilters() {
  const { q, status } = route.useSearch()
  const navigate = route.useNavigate()
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <SearchBox
        label="Search projects"
        value={q}
        onSearch={(q) =>
          void navigate({
            search: ({ status }) => ({ q, status }),
            replace: true,
            resetScroll: false,
          })
        }
        className="min-w-40 flex-1"
      />
      <ProjectFilter
        status={status}
        onChange={(status) =>
          void navigate({ search: ({ q }) => ({ q, status }), resetScroll: false })
        }
      />
    </div>
  )
}

function ProjectList() {
  const search = route.useSearch()
  const { page = 1, q, status } = search
  const query = useProjects(search)

  return (
    <QueryList query={query} label="Loading projects">
      {(data) => {
        if (data.items.length === 0) {
          // Happens after deleting the last project of the last page.
          if (page > 1) {
            const last = lastPage(data.total)
            return (
              <Navigate
                to="/projects"
                search={{ q, status, page: last === 1 ? undefined : last }}
                replace
              />
            )
          }
          if (q || status) {
            const title = status
              ? 'No projects match these filters'
              : 'No projects match your search'
            return <EmptyState icon={SearchXIcon} title={title} />
          }
          return (
            <EmptyState icon={FolderOpenIcon} title="No projects yet">
              <p className="text-sm text-muted-foreground">Create one to start adding tasks.</p>
            </EmptyState>
          )
        }
        return (
          <>
            <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-card">
              {data.items.map((project) => (
                <ProjectRow key={project.id} project={project} />
              ))}
            </ul>
            <Pagination page={page} total={data.total} />
          </>
        )
      }}
    </QueryList>
  )
}

function ProjectRow({ project }: { project: Project }) {
  return (
    <li className="relative flex h-18 items-center justify-between gap-4 px-4 py-3 transition-colors focus-within:bg-muted/50 hover:bg-muted/50">
      <div className="min-w-0">
        {/* The ::after covers the row, so all of it is clickable. */}
        <Link
          to="/projects/$projectId"
          params={{ projectId: project.id }}
          className="block truncate font-medium outline-none after:absolute after:inset-0 focus-visible:underline"
        >
          {project.name}
        </Link>
        {project.description && (
          <p className="mt-0.5 truncate text-sm text-muted-foreground">{project.description}</p>
        )}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-4">
        <ProjectStatusBadge status={project.status} />
        <time dateTime={project.createdAt} className="text-xs text-muted-foreground tabular-nums">
          {formatTimestamp(project.createdAt)}
        </time>
      </div>
    </li>
  )
}
