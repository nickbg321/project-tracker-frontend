# Projects and Tasks frontend

A web UI for the [Projects and Tasks API](../projects-and-tasks-api), built with React, TypeScript, Vite, TanStack
Router and Query, Tailwind and [shadcn/ui](https://ui.shadcn.com).

> **There is no login**, because the API has none. Anyone who can open the app can change everything.

## Quick start

You need Node 22.12 or newer and the API running (`make dev` in its folder).

```sh
npm install
npm run dev     # http://localhost:5173
```

If the API is not on `http://localhost:8080`, put `API_URL=http://localhost:9090` in a `.env` file.

The API sends no CORS headers, so the browser calls `/api` on the app's own address and the server passes it on:
Vite in development, nginx in production.

Projects can be searched by name or description and filtered by status, and a project's tasks by description, status and
whether they are overdue. The search, filters and page are kept in the URL, so a link shows the same list.

## Commands

| Command                                               |                                                                                            |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `npm test`                                            | Component and unit tests; needs no API                                                     |
| `npm run test:e2e`                                    | Browser test in Google Chrome against the real API. Creates a project and deletes it again |
| `npm run typecheck`, `npm run lint`, `npm run format` |                                                                                            |
| `npm run generate`                                    | Rebuild the API types after changing `openapi/openapi.yaml`                                |

## Structure

```
openapi/openapi.yaml   copy of the API contract
src/api                typed client, queries and mutations
src/pages              one file per page
src/components         shared pieces; ui/ comes from shadcn/ui
src/lib                formatting, URL parameters, form errors
```

When the API changes, copy its `api/openapi.yaml` to `openapi/` and run `npm run generate`. `npm run typecheck` then
points at the code that no longer fits.

## Production

```sh
docker build -t projects-and-tasks-frontend .
docker run -p 3000:8080 -e API_URL=http://api-host:8080 projects-and-tasks-frontend
```

`API_URL` is where nginx finds the API, seen from inside the container, without a trailing slash.
