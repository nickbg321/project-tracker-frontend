import {
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent,
  redirect,
  type RouterHistory,
} from '@tanstack/react-router'
import { Layout } from '@/components/layout'
import { ListSkeleton, NotFound } from '@/components/states'
import { parseProjectSearch, parseTaskSearch } from '@/lib/search'

const rootRoute = createRootRoute({
  component: Layout,
  notFoundComponent: () => <NotFound title="Page not found" />,
})

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  beforeLoad: () => {
    throw redirect({ to: '/projects' })
  },
})

const projectsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/projects',
  validateSearch: parseProjectSearch,
  component: lazyRouteComponent(() => import('@/pages/projects-page'), 'ProjectsPage'),
})

const projectRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/projects/$projectId',
  validateSearch: parseTaskSearch,
  component: lazyRouteComponent(() => import('@/pages/project-page'), 'ProjectPage'),
})

const routeTree = rootRoute.addChildren([indexRoute, projectsRoute, projectRoute])

export function createAppRouter(history?: RouterHistory) {
  return createRouter({
    routeTree,
    history,
    scrollRestoration: true,
    defaultPreload: 'intent',
    // While the code of a page loads, unless that is quick.
    defaultPendingMs: 300,
    defaultPendingComponent: () => <ListSkeleton label="Loading page" />,
  })
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createAppRouter>
  }
}
