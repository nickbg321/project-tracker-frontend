import { describe, expect, it } from 'vitest'
import { formatDueDate } from './format'
import {
  lastPage,
  pageNumbers,
  parsePage,
  parseProjectSearch,
  parseQuery,
  parseTaskSearch,
} from './search'

describe('formatDueDate', () => {
  it('shows the calendar day from the API, even west of UTC', () => {
    expect(new Date('2027-01-31').getDate()).toBe(30) // the test zone really is west of UTC
    expect(formatDueDate('2027-01-31')).toBe('31 Jan 2027')
  })
})

describe('search parameters', () => {
  it.each([-3, 0, 1.5, 'x', null, 1e12])('ignores the page %s', (value) => {
    expect(parsePage(value)).toBeUndefined()
  })

  it.each([
    ['relaunch', 'relaunch'],
    [123, '123'], // the router reads ?q=123 as a number
    [true, 'true'],
    ['   ', undefined],
    [null, undefined],
    [{ a: 1 }, undefined],
    ['a'.repeat(201), 'a'.repeat(200)],
  ])('reads the search text %j as %j', (value, expected) => {
    expect(parseQuery(value)).toBe(expected)
  })

  it('keeps the search text beside the page and filters', () => {
    expect(parseProjectSearch({ page: 2, q: 'web', status: 'done' })).toEqual({ page: 2, q: 'web' })
    expect(parseTaskSearch({ q: 'copy', status: 'done' })).toEqual({ q: 'copy', status: 'done' })
  })

  it('knows the statuses of projects from those of tasks', () => {
    expect(parseProjectSearch({ q: 'web', status: 'completed' })).toEqual({
      q: 'web',
      status: 'completed',
    })
    expect(parseProjectSearch({ status: 'done' })).toEqual({})
    expect(parseTaskSearch({ status: 'completed' })).toEqual({})
  })

  it('keeps valid values and drops the rest', () => {
    expect(parseTaskSearch({ page: 2, status: 'done', overdue: true })).toEqual({
      page: 2,
      status: 'done',
      overdue: true,
    })
    expect(parseTaskSearch({ page: -3, status: 'nope', overdue: 'maybe' })).toEqual({})
  })

  it.each([
    [1, 2, [1, 2]],
    [4, 7, [1, 2, 3, 4, 5, 6, 7]],
    [1, 1000, [1, 2, 3, 4, 5, null, 1000]],
    [4, 1000, [1, 2, 3, 4, 5, null, 1000]],
    [5, 1000, [1, null, 4, 5, 6, null, 1000]],
    [996, 1000, [1, null, 995, 996, 997, null, 1000]],
    [997, 1000, [1, null, 996, 997, 998, 999, 1000]],
    [1000, 1000, [1, null, 996, 997, 998, 999, 1000]],
  ])('on page %i of %i offers %j', (page, last, expected) => {
    expect(pageNumbers(page, last)).toEqual(expected)
  })

  it('finds the last page', () => {
    expect([0, 1, 20, 21, 20000].map(lastPage)).toEqual([1, 1, 1, 2, 1000])
  })
})
