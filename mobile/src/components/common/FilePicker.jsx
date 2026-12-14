/**
 * FilePicker - 附件选择（移动端样式）：已选文件列表 + 虚线上传区（拍照 / 从文件选择）
 * 与后台原型口径一致：不真实上传，只记录文件名、格式与大小
 */
import { useRef } from 'react'
import { Toast } from 'antd-mobile'
import { CameraOutline, FileOutline, CloseCircleFill } from 'antd-mobile-icons'
import { formatSize } from '@/utils/format'
import styles from './common.module.css'
import fileStyles from './FilePicker.module.css'

const MAX_SIZE_MB = 50
export const DEFAULT_ACCEPT = '.pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.zip,.rar'

/** 文件扩展名（小写，不含点） */
const extOf = (name) => (name.includes('.') ? name.split('.').pop().toLowerCase() : '')

/**
 * @param {object} props
 * @param {Array<object|string>} props.value 已选附件
 * @param {(list:Array) => void} props.onChange
 * @param {string} [props.accept] 允许的扩展名
 * @param {number} [props.max] 最多个数
 * @param {(file: File) => object} [props.toItem] 文件转附件记录，默认 { name, size(KB), type }
 * @param {boolean} [props.camera] 是否提供拍照入口
 */
export default function FilePicker({ value = [], onChange, accept = DEFAULT_ACCEPT, max, toItem, camera = true, disabled }) {
  const fileRef = useRef(null)
  const cameraRef = useRef(null)
  const list = Array.isArray(value) ? value : []
  const allowed = accept.split(',').map((s) => s.trim().replace(/^\./, '').toLowerCase()).filter(Boolean)
  const nameOf = (f) => (typeof f === 'string' ? f : f?.name)
  const full = !!max && list.length >= max

  // 选中文件：校验格式、大小、数量后追加
  const onFiles = (e) => {
    const files = Array.from(e.target.files || [])
    e.target.value = ''
    const next = [...list]
    for (const file of files) {
      if (allowed.length && !allowed.includes(extOf(file.name))) {
        Toast.show({ content: `文件「${file.name}」格式不支持` })
        continue
      }
      if (file.size > MAX_SIZE_MB * 1024 * 1024) {
        Toast.show({ content: `文件「${file.name}」超过 ${MAX_SIZE_MB}MB，已移除` })
        continue
      }
      if (max && next.length >= max) {
        Toast.show({ content: `最多只能上传 ${max} 个附件` })
        break
      }
      if (next.some((f) => nameOf(f) === file.name)) continue
      next.push(toItem ? toItem(file) : { name: file.name, size: Math.round(file.size / 1024), type: file.type })
    }
    onChange(next)
  }

  const imageAllowed = !allowed.length || allowed.some((x) => ['jpg', 'jpeg', 'png'].includes(x))

  return (
    <div className={fileStyles.wrap}>
      {list.length > 0 && (
        <ul className={fileStyles.files}>
          {list.map((f) => (
            <li key={nameOf(f)} className={fileStyles.file}>
              <FileOutline className={fileStyles.fileIcon} />
              <span className={fileStyles.fileName}>{nameOf(f)}</span>
              {typeof f === 'object' && f?.size ? <span className={fileStyles.fileSize}>{formatSize(f.size * 1024)}</span> : null}
              {!disabled && (
                <button type="button" className={fileStyles.remove} aria-label={`删除${nameOf(f)}`} onClick={() => onChange(list.filter((x) => nameOf(x) !== nameOf(f)))}>
                  <CloseCircleFill />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {!disabled && !full && (
        <div className={styles.uploadRow}>
          {camera && imageAllowed && (
            <button type="button" className={styles.uploadBtn} onClick={() => cameraRef.current?.click()}>
              <CameraOutline />拍照
            </button>
          )}
          <button type="button" className={styles.uploadBtn} onClick={() => fileRef.current?.click()}>
            <FileOutline />选择文件
          </button>
        </div>
      )}
      <input ref={fileRef} type="file" multiple accept={accept} hidden onChange={onFiles} />
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={onFiles} />
    </div>
  )
}
