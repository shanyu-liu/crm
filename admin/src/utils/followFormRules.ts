/**
 * 跟进类表单通用校验：文本先去首尾空格再校验（纯空格视为未填），下次跟进时间不能早于当前时间
 * 商机、线索的写跟进表单与商机状态调整表单共用，保证各入口口径一致
 */
import type { FormItemRule } from 'element-plus'

/** 下次跟进时间早于当前时间时的提示文案 */
export const NEXT_FOLLOW_TIME_PAST_MESSAGE = '下次跟进时间不能早于当前时间'

/** 去首尾空格；非字符串（空值）按空串处理 */
export function trimText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

/**
 * 必填文本规则：去首尾空格后为空即报错，可选校验去空格后的字数范围
 * @param message 未填写时的提示
 * @param range 字数范围及超限提示，缺省不校验字数
 */
export function trimmedTextRule(
  message: string,
  range?: { min: number; max: number; message: string }
): FormItemRule {
  return {
    required: true,
    trigger: 'blur',
    validator: (_rule: unknown, value: unknown, callback: (error?: Error) => void) => {
      const len = trimText(value).length
      if (!len) return callback(new Error(message))
      if (range && (len < range.min || len > range.max)) return callback(new Error(range.message))
      callback()
    }
  }
}

/** 今天 0 点之前的日期禁选（日期控件 disabledDate 用，按本地日历日每次调用重算） */
export function isBeforeToday(date: Date): boolean {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return date.getTime() < today.getTime()
}

/**
 * 判断 YYYY-MM-DD HH:mm:ss 格式的时间是否早于当前时间；空值视为未填，不算早于
 * @param value 下次跟进时间
 */
export function isPastDateTime(value: unknown): boolean {
  const text = trimText(value)
  if (!text) return false
  const time = new Date(text.replace(' ', 'T')).getTime()
  return Number.isFinite(time) && time < Date.now()
}

/** 下次跟进时间规则：选填，填了就不能早于当前时间 */
export function nextFollowTimeRule(): FormItemRule {
  return {
    trigger: 'change',
    validator: (_rule: unknown, value: unknown, callback: (error?: Error) => void) => {
      if (isPastDateTime(value)) return callback(new Error(NEXT_FOLLOW_TIME_PAST_MESSAGE))
      callback()
    }
  }
}
