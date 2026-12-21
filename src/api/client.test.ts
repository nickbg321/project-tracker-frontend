import { delay, http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { server } from '@/test/server'
import { createQueryClient } from '@/lib/query-client'
import { api, ApiError, REQUEST_TIMEOUT, unwrap } from './client'

const list = () => unwrap(api.GET('/projects'))

it('keeps the code and fields of an API error', async () => {
  const fields = [{ field: 'limit', message: 'limit is too big' }]
  server.use(
    http.get('*/api/projects', () =>
      HttpResponse.json({ code: 'validation_failed', message: 'invalid', fields }, { status: 422 }),
    ),
  )
  await expect(list()).rejects.toMatchObject({ status: 422, code: 'validation_failed', fields })
})

it.each([
  ['an HTML error page', () => new HttpResponse('<h1>Bad Gateway</h1>', { status: 502 })],
  ['an empty error', () => new HttpResponse(null, { status: 500 })],
  ['HTML with status 200', () => HttpResponse.html('<html></html>')],
  ['a network failure', () => HttpResponse.error()],
])('gives a readable message for %s', async (_, respond) => {
  server.use(http.get('*/api/projects', respond))
  await expect(list()).rejects.toMatchObject({
    name: 'ApiError',
    message: 'Could not reach the server. Try again in a moment.',
  })
})

describe('timeout', () => {
  beforeEach(() => void vi.useFakeTimers({ shouldAdvanceTime: true }))
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  /** Runs the request until just before the limit, then past it. */
  async function outcome(request: Promise<unknown>) {
    let settled = false
    const result = request.then(
      () => 'answered',
      (error: unknown) => error,
    )
    void result.then(() => (settled = true))
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT - 1000)
    expect(settled).toBe(false)
    await vi.advanceTimersByTimeAsync(1000)
    return result
  }

  it('gives up on a load that gets no answer', async () => {
    server.use(http.get('*/api/projects', () => delay('infinite')))
    expect(await outcome(list())).toMatchObject({
      name: 'ApiError',
      code: 'timeout',
      message: 'The server took too long to answer. Try again in a moment.',
    })
  })

  it('gives up on an answer that stops halfway', async () => {
    // Stubbed because msw's sockets crash when a response is cut off.
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_, init) => {
      const { signal } = init!
      const body = new ReadableStream({
        start(controller) {
          controller.enqueue(new TextEncoder().encode('{"items":'))
          signal!.addEventListener('abort', () => controller.error(signal!.reason))
        },
      })
      return new Response(body, { headers: { 'Content-Type': 'application/json' } })
    })
    expect(await outcome(list())).toMatchObject({ name: 'ApiError', code: 'timeout' })
  })

  it('warns that a change may have been made anyway', async () => {
    server.use(http.post('*/api/projects', () => delay('infinite')))
    const create = unwrap(api.POST('/projects', { body: { name: 'x', description: '' } }))
    expect(await outcome(create)).toMatchObject({
      code: 'timeout',
      message:
        'The server took too long to answer. The change may still have been made, so check before trying again.',
    })
  })

  it('still lets the caller cancel', async () => {
    server.use(http.get('*/api/projects', () => delay('infinite')))
    const controller = new AbortController()
    const request = unwrap(api.GET('/projects', { signal: controller.signal }))
    controller.abort()
    await expect(request).rejects.toMatchObject({ name: 'AbortError' })
  })
})

it('retries a load after a server error but not after a timeout', () => {
  const retry = createQueryClient().getDefaultOptions().queries!.retry as (
    failures: number,
    error: Error,
  ) => boolean
  expect(retry(0, new ApiError(502, { code: 'unreachable', message: '' }))).toBe(true)
  expect(retry(0, new ApiError(0, { code: 'timeout', message: '' }))).toBe(false)
})
