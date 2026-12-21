import createClient from 'openapi-fetch'
import type { components, paths } from './schema.gen'

type ApiErrorBody = components['schemas']['Error']
type FieldError = components['schemas']['FieldError']

/** How long to wait for a complete answer, in ms. */
export const REQUEST_TIMEOUT = 15_000

export const api = createClient<paths>({
  baseUrl: `${window.location.origin}/api`,
  fetch: fetchWithTimeout,
})

export class ApiError extends Error {
  override name = 'ApiError'
  readonly status: number
  readonly code: string
  readonly fields: FieldError[]

  constructor(status: number, body: ApiErrorBody) {
    super(body.message)
    this.status = status
    this.code = body.code
    this.fields = body.fields ?? []
  }
}

function fetchWithTimeout(request: Request) {
  const timeout = new AbortController()
  // Not cleared when the headers arrive: the body can stall too, and once it
  // has been read, aborting does nothing.
  setTimeout(() => timeout.abort(timedOut(request.method)), REQUEST_TIMEOUT)
  return fetch(request, { signal: AbortSignal.any([request.signal, timeout.signal]) })
}

function timedOut(method: string) {
  const advice =
    method === 'GET'
      ? 'Try again in a moment.'
      : 'The change may still have been made, so check before trying again.'
  return new ApiError(0, {
    code: 'timeout',
    message: `The server took too long to answer. ${advice}`,
  })
}

export function isTimeout(error: unknown) {
  return error instanceof ApiError && error.code === 'timeout'
}

/** Returns the response body, or throws an ApiError whatever went wrong. */
export async function unwrap<T>(
  request: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<T> {
  let result
  try {
    result = await request
  } catch (cause) {
    if (isTimeout(cause)) throw cause
    if (cause instanceof Error && cause.name === 'AbortError') throw cause
    throw unreachable(0) // the network failed or the body was not JSON
  }
  const { data, error, response } = result
  if (response.ok) return data as T
  // A proxy in front of the API can answer with HTML or nothing at all.
  throw isErrorBody(error) ? new ApiError(response.status, error) : unreachable(response.status)
}

function unreachable(status: number) {
  return new ApiError(status, {
    code: 'unreachable',
    message: 'Could not reach the server. Try again in a moment.',
  })
}

function isErrorBody(value: unknown): value is ApiErrorBody {
  return typeof value === 'object' && value !== null && 'code' in value && 'message' in value
}

/** The project or task does not exist. A malformed ID in the URL gets a 400. */
export function isNotFound(error: unknown) {
  return error instanceof ApiError && (error.status === 404 || error.status === 400)
}

/** For deletes: something that is already gone counts as deleted. */
export async function ignoreMissing(request: Promise<unknown>) {
  try {
    await request
  } catch (error) {
    if (!(error instanceof ApiError && error.status === 404)) throw error
  }
}
