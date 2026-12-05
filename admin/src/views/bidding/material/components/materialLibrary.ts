/** 返回用于预览区展示的文件名，并兼容早期未返回附件清单的材料记录。 */
export function getMaterialFileNames(material: {
  materialName: string
  attachments?: { fileName: string }[]
}): string[] {
  const names = (material.attachments || [])
    .map((attachment) => attachment.fileName)
    .filter(Boolean)
  return names.length ? names : [`${material.materialName}.pdf`]
}

/** 材料接口的大小单位为 KB；预览区统一展示为 KB 或 MB。 */
export function formatMaterialFileSize(sizeInKb: number): string {
  if (sizeInKb >= 1024) return `${(sizeInKb / 1024).toFixed(1)} MB`
  return `${sizeInKb} KB`
}
