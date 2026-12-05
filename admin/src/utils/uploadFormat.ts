const EXTENSION_LABELS: Record<string, string> = {
  pdf: 'PDF',
  doc: 'DOC',
  docx: 'DOCX',
  xls: 'XLS',
  xlsx: 'XLSX',
  jpg: 'JPG',
  jpeg: 'JPEG',
  png: 'PNG',
  zip: 'ZIP',
  rar: 'RAR',
  '7z': '7Z',
  ppt: 'PPT',
  pptx: 'PPTX',
  gif: 'GIF',
  csv: 'CSV',
  txt: 'TXT'
}

/** 将 input[accept] 中的扩展名转换为用户可读的格式说明。 */
export function formatUploadAccept(accept?: string): string {
  if (!accept?.trim()) return '不限格式'

  const labels = accept
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean)
    .map((entry) => {
      if (entry.startsWith('.')) entry = entry.slice(1)
      if (entry.startsWith('image/')) return entry.slice(6).toUpperCase()
      if (entry.startsWith('application/')) return entry.slice(12).toUpperCase()
      return EXTENSION_LABELS[entry] || entry.toUpperCase()
    })
  return [...new Set(labels)].join('、') || '不限格式'
}

export function formatUploadTip(
  accept: string | undefined,
  options: { multiple?: boolean; maxSizeMB?: number; maxCount?: number } = {}
): string {
  const parts = [`支持 ${formatUploadAccept(accept)}`]
  if (options.maxSizeMB) parts.push(`单文件 ≤${options.maxSizeMB}MB`)
  if (options.maxCount) parts.push(`最多 ${options.maxCount} 个文件`)
  if (options.multiple) parts.push('可多选')
  return parts.join('，')
}
