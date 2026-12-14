/**
 * 标签配色：把后台 Element 标签类型映射为移动端 StatusTag 颜色
 */
const COLOR = {
  primary: 'primary',
  success: 'success',
  warning: 'warning',
  danger: 'danger',
  info: 'default'
}

/** Element 标签类型 → StatusTag color */
export const tagColorOf = (type) => COLOR[type] || 'default'
