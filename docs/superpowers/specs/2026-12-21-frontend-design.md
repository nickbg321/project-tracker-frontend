# Projects and Tasks frontend: design

**Intent:** a simple, good-looking web UI for the Projects and Tasks API (`../projects-and-tasks-api`).
**Status:** approved in chat, 2026-12-21. The tech choices were delegated to the author.

## Approaches

- **React + TypeScript + Vite single-page app (chosen).** Static output, nothing to run but nginx.
- **Next.js.** Adds a server that nothing here needs: no login, no SEO.
- **Server-rendered pages.** Least JavaScript, but clumsier inline editing.

## Constraints from the API

- No CORS headers: the browser calls same-origin `/api`, proxied by Vite in development and nginx in production.
- No sorting or task counts, so the UI has none. No authentication.
- Search was added later: see `2026-12-21-search-design.md`.
- Lists are paged by `limit`/`offset`, newest first. There can be 20,000+ projects.
- `overdue` comes from the server (UTC); the UI never calculates it.

## Behaviour

- `/projects` (`?page&q`): paged list, create project.
- `/projects/$projectId` (`?page&q&status&overdue`): details, edit, delete, filtered and paged tasks.
- Create, edit and delete projects and tasks. Deletes ask for confirmation. Status changes are optimistic.
- API field errors show beside their field; `project_name_taken` shows on the name.
- Loading, empty, error and not-found states. Light and dark themes, mobile layout, keyboard accessible.

## Technical

- TanStack Router and Query, Tailwind, shadcn/ui, types generated from a copy of `openapi.yaml`.
- Vitest component tests, a small Playwright run against the real API, linting, production Dockerfile, README.

**Non-goals:** authentication, API changes, CI, offline support.
