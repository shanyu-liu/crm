// 探针专用 file-saver 替身：不落盘，把每次「下载」的文件收进全局数组，供探针按真实 xlsx 回读核对
const saved: { name: string; blob: Blob }[] = ((globalThis as any).__probeSaved ||= [])

/** 与 file-saver 同签名：记录文件名与内容 */
export function saveAs(blob: Blob, name: string) {
  saved.push({ name, blob })
}

export default { saveAs }
