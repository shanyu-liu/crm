/**
 * SheetForm - 底部半屏表单（移动端标准样式）：顶部标题 + 右上关闭，底部一个通栏主按钮
 * 短操作（跟进、分配、作废等）在当前页完成，不跳页；关闭时若已填写内容先确认；提交中防重复
 */
import { Button, Popup } from 'antd-mobile'
import { CloseOutline } from 'antd-mobile-icons'
import { useLeaveConfirm } from '@/hooks/useLeaveConfirm'
import styles from './biz.module.css'

/**
 * @param {object} props
 * @param {boolean} props.visible
 * @param {string} props.title
 * @param {React.ReactNode} [props.subtitle] 标题下方说明（如当前对象）
 * @param {boolean} [props.dirty] 是否已填写（关闭前确认）
 * @param {boolean} [props.submitting]
 * @param {string} [props.submitText]
 * @param {() => void} props.onClose
 * @param {() => void} props.onSubmit
 */
export default function SheetForm({ visible, title, subtitle, dirty, submitting, submitText = '提交', onClose, onSubmit, children }) {
  const confirmLeave = useLeaveConfirm(dirty)
  const close = async () => {
    if (submitting) return
    if (await confirmLeave()) onClose()
  }
  return (
    <Popup visible={visible} onMaskClick={close} destroyOnClose bodyStyle={{ borderRadius: 'var(--radius-sheet) var(--radius-sheet) 0 0' }}>
      <div className={styles.sheet}>
        <header className={styles.sheetHead}>
          <div className={styles.sheetHeadText}>
            <h2 className={styles.sheetTitle}>{title}</h2>
            {subtitle && <p className={styles.sheetSub}>{subtitle}</p>}
          </div>
          <button type="button" className={styles.sheetClose} aria-label="关闭" onClick={close}>
            <CloseOutline />
          </button>
        </header>
        <div className={styles.sheetBody}>{children}</div>
        <footer className={styles.sheetFoot}>
          <Button block color="primary" size="large" shape="rounded" loading={submitting} onClick={onSubmit}>{submitText}</Button>
        </footer>
      </div>
    </Popup>
  )
}
