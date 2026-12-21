const date = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const number = new Intl.NumberFormat('en')

/** Formats a calendar day (YYYY-MM-DD) without moving it to another time zone. */
export function formatDueDate(value: string) {
  const [year, month, day] = value.split('-').map(Number) as [number, number, number]
  return date.format(new Date(year, month - 1, day))
}

/** Formats a point in time as the day it was for the reader. */
export function formatTimestamp(value: string) {
  return date.format(new Date(value))
}

export function formatNumber(value: number) {
  return number.format(value)
}
