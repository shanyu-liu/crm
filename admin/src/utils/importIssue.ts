export interface ImportIssue {
  field: string
  value: string
  message: string
}

export function createImportIssue(field: string, value: unknown, message: string): ImportIssue {
  return {
    field,
    value: value == null ? '' : String(value),
    message
  }
}
