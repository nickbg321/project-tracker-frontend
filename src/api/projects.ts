import {
  keepPreviousData,
  type QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { PAGE_SIZE, type ProjectSearch } from '@/lib/search'
import { api, ignoreMissing, unwrap } from './client'
import type { components } from './schema.gen'

export type Project = components['schemas']['Project']
export type ProjectStatus = components['schemas']['ProjectStatus']
export type ProjectPatch = components['schemas']['ProjectPatch']

export const projectKeys = {
  lists: ['projects', 'list'] as const,
  list: (search: ProjectSearch) => [...projectKeys.lists, search] as const,
  detail: (id: string) => ['projects', 'detail', id] as const,
}

export function useProjects(search: ProjectSearch) {
  return useQuery({
    queryKey: projectKeys.list(search),
    queryFn: ({ signal }) =>
      unwrap(
        api.GET('/projects', {
          params: {
            query: {
              limit: PAGE_SIZE,
              offset: ((search.page ?? 1) - 1) * PAGE_SIZE,
              q: search.q,
              status: search.status,
            },
          },
          signal,
        }),
      ),
    placeholderData: keepPreviousData,
  })
}

export function useProject(projectId: string) {
  return useQuery({
    queryKey: projectKeys.detail(projectId),
    queryFn: ({ signal }) =>
      unwrap(api.GET('/projects/{projectId}', { params: { path: { projectId } }, signal })),
  })
}

export function useCreateProject() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: { name: string; description: string }) =>
      unwrap(api.POST('/projects', { body })),
    onSuccess: (project) => {
      queryClient.setQueryData(projectKeys.detail(project.id), project)
      void queryClient.invalidateQueries({ queryKey: projectKeys.lists })
    },
  })
}

/** For changes made while no list is on screen: going back must not show the old one. */
function dropLists(queryClient: QueryClient) {
  queryClient.removeQueries({ queryKey: projectKeys.lists })
}

/** For changes to a project's tasks, which can change its status. */
export function refreshProject(queryClient: QueryClient, projectId: string) {
  void queryClient.invalidateQueries({ queryKey: projectKeys.detail(projectId) })
  // Going back must not show the old status. A list already on screen reloads instead.
  queryClient.removeQueries({ queryKey: projectKeys.lists, type: 'inactive' })
  // Without the cancel, a first load that is still running would not start again.
  void queryClient
    .cancelQueries({ queryKey: projectKeys.lists })
    .then(() => queryClient.invalidateQueries({ queryKey: projectKeys.lists }))
}

export function useUpdateProject(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: ProjectPatch) =>
      unwrap(api.PATCH('/projects/{projectId}', { params: { path: { projectId } }, body })),
    onSuccess: (project) => {
      queryClient.setQueryData(projectKeys.detail(projectId), project)
      dropLists(queryClient)
    },
  })
}

export function useDeleteProject(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () =>
      ignoreMissing(
        unwrap(api.DELETE('/projects/{projectId}', { params: { path: { projectId } } })),
      ),
    onSuccess: () => dropLists(queryClient),
  })
}
