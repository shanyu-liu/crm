/**
 * PopupPanel - 底部弹层骨架：标题栏（取消 / 标题 / 确定）+ 可选搜索 + 滚动内容
 */
import { Popup, SearchBar } from 'antd-mobile'
import styles from './common.module.css'

/**
 * @param {object} props
 * @param {boolean} props.visible
 * @param {string} props.title
 * @param {() => void} props.onClose 取消或点遮罩
 * @param {() => void} [props.onConfirm] 不传则不显示确定
 * @param {string} [props.confirmText]
 * @param {string} [props.search] 搜索词（传入即显示搜索框）
 * @param {(v: string) => void} [props.onSearch]
 * @param {string} [props.searchPlaceholder]
 */
export default function PopupPanel({
  visible,
  title,
  onClose,
  onConfirm,
  confirmText = '确定',
  search,
  onSearch,
  searchPlaceholder = '搜索',
  children
}) {
  return (
    <Popup visible={visible} onMaskClick={onClose} destroyOnClose bodyStyle={{ borderRadius: 'var(--radius-sheet) var(--radius-sheet) 0 0' }}>
      <div className={styles.popup}>
        <div className={styles.popupHead}>
          <button type="button" className={styles.popupAction} onClick={onClose}>取消</button>
          <span className={styles.popupTitle}>{title}</span>
          {onConfirm ? (
            <button type="button" className={styles.popupAction} onClick={onConfirm}>{confirmText}</button>
          ) : (
            <span className={styles.popupAction} aria-hidden="true" />
          )}
        </div>
        {onSearch && (
          <div className={styles.popupSearch}>
            <SearchBar value={search} onChange={onSearch} placeholder={searchPlaceholder} />
          </div>
        )}
        <div className={styles.popupBody}>{children}</div>
      </div>
    </Popup>
  )
}
