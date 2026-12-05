/** Keep the opportunity API's slash-delimited region string while editing with the clue cascader. */
export function parseOpportunityRegion(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String).filter(Boolean)
  if (typeof value !== 'string' || !value.trim()) return []
  return value
    .split('/')
    .map((part) => part.trim())
    .filter(Boolean)
}

export function serializeOpportunityRegion(value: unknown): string {
  return Array.isArray(value) ? value.map(String).filter(Boolean).join('/') : String(value || '')
}
