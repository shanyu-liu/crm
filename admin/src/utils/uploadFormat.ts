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

/** 附件单文件大小上限（MB），全系统统一口径 */
export const UPLOAD_MAX_SIZE_MB = 50

/**
 * 单文件超限时的统一提示（全系统同一口径）
 * @param fileName 被移除的文件名
 */
export function uploadOversizeMessage(fileName: string): string {
  return `文件「${fileName}」超过 ${UPLOAD_MAX_SIZE_MB}MB，已移除`
}

/**
 * 判断文件是否超过单文件大小上限
 * @param size 文件字节数，未知时视为不超限
 * @param maxSizeMB 上限（MB），默认取全系统统一口径
 */
export function isUploadOversize(size: number | undefined, maxSizeMB = UPLOAD_MAX_SIZE_MB) {
  return !!size && size > maxSizeMB * 1024 * 1024
}

/** 生成上传控件下方的格式、大小、数量提示文案 */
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
