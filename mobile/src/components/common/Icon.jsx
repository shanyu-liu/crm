/**
 * Icon - 线条图标（取自重设计原型的 SVG symbol），描边跟随文字颜色
 * 尺寸默认 18px，可用 size 或外层 CSS（.xxx svg）覆盖
 */
import styles from './Icon.module.css'

/* 各图标的描边路径，viewBox 统一 0 0 24 24 */
const PATHS = {
  home: <path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  flag: <path d="M5 21V4M5 4h12l-2.5 4L17 12H5" />,
  chart: <path d="M6 20v-6M12 20V6M18 20v-9M3 20h18" />,
  briefcase: (
    <>
      <rect x="3" y="7" width="18" height="13" rx="2" />
      <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  edit: <path d="M4 20h4L18 10l-4-4L4 16v4zM13 7l4 4" />,
  phone: <path d="M5 4h4l2 5-3 2a11 11 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />,
  filter: <path d="M3 5h18l-7 8v6l-4 2v-8z" />,
  'chev-r': <path d="M9 6l6 6-6 6" />,
  'chev-d': <path d="M6 9l6 6 6-6" />,
  'chev-l': <path d="M15 6l-6 6 6 6" />,
  bell: <path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0" />,
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  pin: (
    <>
      <path d="M12 22s7-6 7-12a7 7 0 0 0-14 0c0 6 7 12 7 12z" />
      <circle cx="12" cy="10" r="2.5" />
    </>
  ),
  file: <path d="M6 2h8l4 4v16H6zM14 2v4h4" />,
  camera: (
    <>
      <path d="M4 8h3l2-3h6l2 3h3v12H4z" />
      <circle cx="12" cy="13" r="3.5" />
    </>
  ),
  check: <path d="M5 12l5 5L20 7" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  eye: (
    <>
      <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </>
  ),
  todo: <path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2" />,
  sea: (
    <>
      <ellipse cx="12" cy="5" rx="8" ry="3" />
      <path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M3 20a6 6 0 0 1 12 0M16 4.5a3.5 3.5 0 0 1 0 7M15 14a6 6 0 0 1 6 6" />
    </>
  ),
  logout: <path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9" />,
  up: <path d="M7 17L17 7M8 7h9v9" />,
  trash: <path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14" />,
  building: (
    <>
      <rect x="4" y="3" width="16" height="18" rx="1" />
      <path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2" />
    </>
  ),
  wallet: (
    <>
      <rect x="3" y="6" width="18" height="13" rx="2" />
      <path d="M3 10h18M16 14h2" />
    </>
  ),
  warn: <path d="M12 3l10 18H2zM12 10v4M12 17.5v.5" />,
  send: <path d="M3 12l18-9-6 18-3-7z" />,
  swap: <path d="M4 8h14l-3-3M20 16H6l3 3" />,
  link: <path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1" />,
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2l1.5 3 3.4.5 2.4-2.4.6 3.4 3 1.5-3 1.5l-.6 3.4 2.4 2.4-3.4.6-1.5 3-1.5-3-3.4-.6L7 19.3l-.6-3.4-3-1.5 3-1.5L7 9.5 4.6 7.1 8 6.5z" />
    </>
  )
}

/**
 * @param {object} props
 * @param {keyof typeof PATHS} props.name 图标名
 * @param {number} [props.size] 宽高（px），不传按 CSS 默认 18px
 * @param {string} [props.className]
 */
export default function Icon({ name, size, className }) {
  const style = size ? { width: size, height: size } : undefined
  return (
    <svg className={className ? `${styles.ic} ${className}` : styles.ic} style={style} viewBox="0 0 24 24" aria-hidden="true" focusable="false" data-icon={name}>
      {/* 只取自有属性，避免 name 为 constructor 等原型键时渲染出函数 */}
      {Object.prototype.hasOwnProperty.call(PATHS, name) ? PATHS[name] : null}
    </svg>
  )
}