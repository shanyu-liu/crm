/**
 * 汉字拼音首字母提取工具
 * 用途：姓名等中文文本的拼音首字母检索（移动端人员选择器按首字母过滤）
 * 实现：基于 pinyin-pro 标准拼音库，保证与真实拼音一致；
 *   非汉字字符中，字母/数字保留（转大写），其余符号忽略。
 */

import { pinyin } from 'pinyin-pro'

/**
 * 提取字符串中每个字符的拼音首字母并拼装为大写串
 * @param text 源文本（如人员姓名）
 * @returns 大写拼音首字母串，如「中石化」→「ZSH」
 */
export function getFirstLetters(text: string): string {
  const trimmed = (text || '').trim()
  if (!trimmed) return ''
  let result = ''
  for (const ch of trimmed) {
    if (/[a-zA-Z0-9]/.test(ch)) {
      // 英文字母/数字保留
      result += ch.toUpperCase()
    } else if (/[一-鿿㐀-䶿]/.test(ch)) {
      // 汉字取拼音首字母（去声调），非汉字返回原字符则忽略
      const first = pinyin(ch, { pattern: 'first', type: 'array', toneType: 'none' })[0]
      if (first && /[a-zA-Z]/.test(first)) result += first.toUpperCase()
    }
    // 其余标点/空白等符号忽略
  }
  return result
}
