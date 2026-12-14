/**
 * useLeaveConfirm - 关闭已填写表单前确认，防止误触丢失内容（不做草稿保存）
 */
import { useCallback } from 'react'
import { Dialog } from 'antd-mobile'

/**
 * @param {boolean} dirty 是否已填写内容
 * @returns {() => Promise<boolean>} 可以离开时返回 true
 */
export function useLeaveConfirm(dirty) {
  return useCallback(async () => {
    if (!dirty) return true
    return Dialog.confirm({ content: '放弃已填写的内容？', confirmText: '放弃', cancelText: '继续填写' })
  }, [dirty])
}
