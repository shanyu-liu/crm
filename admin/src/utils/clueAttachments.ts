export interface ClueAttachment {
  name: string
  size: number
  type?: string
}

export function normalizeClueAttachments(value: unknown): ClueAttachment[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const source = item as Record<string, unknown>
    const name = typeof source.name === 'string' ? source.name.trim() : ''
    if (!name) return []
    const attachment: ClueAttachment = {
      name,
      size: Math.max(0, Number(source.size) || 0)
    }
    if (typeof source.type === 'string' && source.type.trim()) attachment.type = source.type.trim()
    return [attachment]
  })
}
