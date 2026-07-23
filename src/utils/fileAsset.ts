import { saveAs } from 'file-saver'

/** 文件大类（用于预览呈现与图标区分） */
export type FileKind = 'pdf' | 'image' | 'word' | 'excel' | 'ppt' | 'archive' | 'other'

/** 各文件大类的中文标签 */
export const FILE_KIND_LABEL: Record<FileKind, string> = {
  pdf: 'PDF 文档',
  image: '图片',
  word: 'Word 文档',
  excel: 'Excel 表格',
  ppt: '演示文稿',
  archive: '压缩包',
  other: '文件'
}

/** 从文件名提取小写扩展名（无扩展名返回空串） */
export function getFileExt(fileName?: string): string {
  if (!fileName) return ''
  const dot = fileName.lastIndexOf('.')
  return dot > -1 ? fileName.slice(dot + 1).toLowerCase() : ''
}

/** 按扩展名判定文件大类 */
export function getFileKind(fileName?: string): FileKind {
  const ext = getFileExt(fileName)
  if (['pdf'].includes(ext)) return 'pdf'
  if (['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp'].includes(ext)) return 'image'
  if (['doc', 'docx'].includes(ext)) return 'word'
  if (['xls', 'xlsx', 'csv'].includes(ext)) return 'excel'
  if (['ppt', 'pptx'].includes(ext)) return 'ppt'
  if (['zip', 'rar', '7z'].includes(ext)) return 'archive'
  return 'other'
}

/** 是否可在预览弹窗中呈现（压缩包不支持预览，其余均给出模拟预览） */
export function isPreviewable(fileName?: string): boolean {
  if (!fileName) return false
  return getFileKind(fileName) !== 'archive'
}

/** 生成占位文件内容（原型阶段无真实文件，下载时给出说明文本） */
function buildMockFileContent(fileName: string): string {
  return [
    '【原型演示文件】',
    `文件名称：${fileName}`,
    `文件类型：${FILE_KIND_LABEL[getFileKind(fileName)]}`,
    `生成时间：${new Date().toLocaleString('zh-CN')}`,
    '',
    '本文件为系统原型阶段生成的占位内容，用于演示下载与预览流程，',
    '正式环境将替换为真实上传的业务文件。'
  ].join('\n')
}

/**
 * 下载单个文件（原型阶段生成占位内容并触发浏览器下载）
 * @param fileName 文件名，为空则不执行
 */
export function downloadFile(fileName?: string): void {
  if (!fileName) return
  // 占位内容以 .txt 附加下载，避免伪造无法打开的二进制文件误导用户
  const content = buildMockFileContent(fileName)
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
  saveAs(blob, `${fileName}.txt`)
}

/**
 * 批量下载多个文件（逐个触发，间隔避免浏览器拦截连续下载）
 * @param fileNames 文件名数组，自动过滤空值
 * @returns 实际触发下载的文件数量
 */
export async function batchDownloadFiles(fileNames: (string | undefined)[]): Promise<number> {
  const valid = fileNames.filter((name): name is string => !!name)
  for (let i = 0; i < valid.length; i++) {
    downloadFile(valid[i])
    // 相邻下载间隔 300ms，规避浏览器对连续下载的拦截
    if (i < valid.length - 1) {
      await new Promise((resolve) => setTimeout(resolve, 300))
    }
  }
  return valid.length
}

