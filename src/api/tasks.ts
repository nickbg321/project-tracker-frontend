import {
  keepPreviousData,
  type QueryClient,
  queryOptions,
  useMutation,
  usePrefetchQuery,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { PAGE_SIZE, type TaskSearch } from '@/lib/search'
import { api, ignoreMissing, unwrap } from './client'
import { refreshProject } from './projects'
import type { components } from './schema.gen'

export type Task = components['schemas']['Task']
export type TaskStatus = components['schemas']['TaskStatus']
export type TaskPatch = components['schemas']['TaskPatch']
type TaskList = components['schemas']['TaskList']

const taskKeys = {
  lists: (projectId: string) => ['tasks', projectId] as const,
  list: (projectId: string, search: TaskSearch) => [...taskKeys.lists(projectId), search] as const,
}

function taskListOptions(projectId: string, search: TaskSearch) {
  return queryOptions({
    queryKey: taskKeys.list(projectId, search),
    queryFn: ({ signal }) =>
      unwrap(
        api.GET('/projects/{projectId}/tasks', {
          params: {
            path: { projectId },
            query: {
              limit: PAGE_SIZE,
              offset: ((search.page ?? 1) - 1) * PAGE_SIZE,
              q: search.q,
              status: search.status,
              overdue: search.overdue,
            },
          },
          signal,
        }),
      ),
  })
}

export function useTasks(projectId: string, search: TaskSearch) {
  return useQuery({ ...taskListOptions(projectId, search), placeholderData: keepPreviousData })
}

/** Starts loading the tasks before the component that shows them is rendered. */
export function usePrefetchTasks(projectId: string, search: TaskSearch) {
  usePrefetchQuery(taskListOptions(projectId, search))
}

/** The project is not waited for: a dialog need not stay open until its status is here. */
function refreshTasks(queryClient: QueryClient, projectId: string) {
  refreshProject(queryClient, projectId)
  return queryClient.invalidateQueries({ queryKey: taskKeys.lists(projectId) })
}

export function useCreateTask(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: { description: string; dueDate?: string }) =>
      unwrap(api.POST('/projects/{projectId}/tasks', { params: { path: { projectId } }, body })),
    onSuccess: () => refreshTasks(queryClient, projectId),
  })
}

function patchTask(task: Task, body: TaskPatch) {
  return unwrap(
    api.PATCH('/projects/{projectId}/tasks/{taskId}', {
      params: { path: { projectId: task.projectId, taskId: task.id } },
      body,
    }),
  )
}

export function useUpdateTask(task: Task) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: TaskPatch) => patchTask(task, body),
    onSuccess: () => refreshTasks(queryClient, task.projectId),
  })
}

/** While it runs, `variables` is the status to show. Quick changes to one task go out in order. */
export function useSetTaskStatus(task: Task) {
  const queryClient = useQueryClient()
  const queryKey = taskKeys.lists(task.projectId)
  return useMutation({
    scope: { id: `task-status-${task.id}` },
    mutationFn: (status: TaskStatus) => patchTask(task, { status }),
    // Keeps the new status on screen until the reload ends.
    onSuccess: (updated) =>
      queryClient.setQueriesData<TaskList>(
        { queryKey },
        (list) =>
          list && { ...list, items: list.items.map((t) => (t.id === updated.id ? updated : t)) },
      ),
    onSettled: () => void refreshTasks(queryClient, task.projectId),
  })
}

export function useDeleteTask(task: Task) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () =>
      ignoreMissing(
        unwrap(
          api.DELETE('/projects/{projectId}/tasks/{taskId}', {
            params: { path: { projectId: task.projectId, taskId: task.id } },
          }),
        ),
      ),
    onSuccess: () => refreshTasks(queryClient, task.projectId),
  })
}
