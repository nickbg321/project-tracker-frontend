import { ApiError } from '@/api/client'

export type FormErrors = Record<string, string>

/** Splits an error from a save into messages per field. `form` holds what fits no field. */
export function toFormErrors(error: unknown, fields: string[]): FormErrors {
  if (error instanceof ApiError) {
    if (error.code === 'project_name_taken') {
      return { name: 'Another project already has this name' }
    }
    const known = error.fields.filter(({ field }) => fields.includes(field))
    if (known.length > 0) {
      return Object.fromEntries(known.map(({ field, message }) => [field, message]))
    }
  }
  return { form: error instanceof Error ? error.message : 'Something went wrong' }
}
