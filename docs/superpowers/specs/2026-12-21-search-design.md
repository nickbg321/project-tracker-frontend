# Search: design

Covers both `projects-and-tasks-api` and `projects-and-tasks-frontend`.
**Status:** approved in chat, 2026-12-21. Items marked † are the author's calls.

**Intent:** find a project, or a task within a project, by typing part of its text. The project list can hold
20,000+ projects and today can only be paged through.

**Non-goals:** searching tasks across projects (a task is never looked for outside its project), relevance ranking,
typo tolerance, highlighting matches.

## Approaches

1. **Substring match, trigram index on projects (chosen).** Finds fragments and stays fast as projects grow. Needs the
   `pg_trgm` extension.
2. **Substring match, no index.** No migration, but every project search scans the table.
3. **Postgres full-text search.** Word variants and ranking, but tied to a language and misses fragments inside words.

## API

- `GET /projects` and `GET /projects/{projectId}/tasks` take an optional `q`.
- Projects match on name or description; tasks match on description, combined with `status` and `overdue`.
- Case is ignored. The text is matched as one phrase†, and `%`, `_` and `\` are ordinary characters.
- Surrounding spaces are trimmed†. Blank means no search†. More than 200 characters, or a NUL, gets a 422†.
- Order stays newest first; `total` counts the matches.
- Migration `00002` enables `pg_trgm` and adds trigram indexes on project name and description. The database user that
  runs migrations must be allowed to create the extension. Tasks need no new index: the existing one narrows to the project.
- One- and two-letter project searches cannot use the index well and may scan the table.

## Frontend

- A search box above the project list, and one above the task list with a filter menu beside it. The menu's button names
  the filters in effect. Tasks are added in a dialog behind an "Add task" button, to keep the page calm.
- The list updates about 300 ms after typing stops†. The text lives in the URL as `q`, so refresh, sharing and Back
  work. Typing replaces the history entry instead of adding one per pause†.
- A new search returns to page 1. Paging and the task filters keep `q`.
- A clear button empties the box†. Old results stay dimmed while new ones load, as paging does now.
- No matches: "No projects match your search", or "No tasks match these filters".
- Adding a task clears the search along with the filters, as filters already do, so the new task is visible.

## Checks

- API: integration tests for matching, case, literal `%` and `_`, totals, filters combined with `q`, and limits.
- Frontend: component tests for typing, URL, paging, clearing and no matches; a search step in the Playwright test.
- Update both READMEs, the HTTP client requests, and the old frontend design's statement that there is no search.
