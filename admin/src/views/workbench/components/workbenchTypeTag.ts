import type { CSSProperties } from 'vue'

/** 工作台审批、待办列表及页签提示中的已知展示类型；同名类型跨记录保持相同颜色。 */
export const WORKBENCH_TYPE_NAMES = [
  '合同审批',
  '合同变更',
  '合同顺延',
  '合同作废',
  '合同终止',
  '投标费用申请',
  '费用延期',
  '费用还款',
  '费用结转',
  '费用转化',
  '经营费用报销',
  '终止支付',
  '客户新增',
  '客户变更',
  '关键人新增',
  '关键人变更',
  '经营单元新增',
  '经营单元变更',
  '线索转商机',
  '商机转招投标',
  '重复商机创建',
  '立项审批',
  '投标立项',
  '标书审核',
  '成本测算审批',
  '成本测算',
  '招标文件作废',
  '标书作废',
  '开标结果作废',
  '开标结果',
  '竞对信息作废',
  '开标质疑作废',
  '开标复盘作废',
  '改进措施作废',
  '投标费用作废',
  '作废审批',
  '材料上传审核',
  '证照借阅',
  '无合同报备',
  // 以下三项是已下线往来款的占位：颜色按数组下标分配，删掉会让后面所有类型整体换色，不可删除或挪动
  '领款审核',
  '领款撤回',
  '往来付款',
  // 已下线的报价审批占位，保下标勿删：删掉会让后面所有类型整体换色
  '报价审批',
  '投标报价',
  '项目信息变更',
  '中标结果确认',
  '项目作废',
  '拜访待办',
  '到期预警',
  '费用处理',
  '二次分配',
  '跟进提醒',
  '已逾期',
  // 新类型只能追加在末尾：颜色按下标分配，插在中间会让后面的类型整体换色
  '超期反馈'
] as const

const COLOR_LAYERS = [
  { saturation: 44, textSaturation: 82, background: 96, text: 44 },
  { saturation: 40, textSaturation: 86, background: 95, text: 46 },
  { saturation: 48, textSaturation: 80, background: 97, text: 42 },
  { saturation: 38, textSaturation: 88, background: 94, text: 45 },
  { saturation: 50, textSaturation: 84, background: 96, text: 43 },
  { saturation: 42, textSaturation: 90, background: 95, text: 47 },
  { saturation: 46, textSaturation: 78, background: 97, text: 44 },
  { saturation: 40, textSaturation: 86, background: 94, text: 42 }
] as const

const COLOR_CANDIDATE_COUNT = 24 * COLOR_LAYERS.length
const SPECIAL_TAG_STYLES: Record<string, CSSProperties> = {
  // 保留逾期的红色警示语义，同时采用和其他类型一致的浅底与细描边。
  已逾期: { color: '#cf1322', backgroundColor: '#fff1f0', borderColor: '#ffa39e' }
}

/** 候选颜色在 24 个色相和多层明度/饱和度间轮换，确保已登记类型各有独立颜色。 */
function buildStyle(candidate: number): CSSProperties {
  if (candidate >= COLOR_CANDIDATE_COUNT) {
    const hue = (((candidate - COLOR_CANDIDATE_COUNT) * 137.50776405003785) % 360).toFixed(6)
    return {
      color: `hsl(${hue}, 84%, 44%)`,
      backgroundColor: `hsl(${hue}, 46%, 96%)`,
      borderColor: `hsl(${hue}, 46%, 88%)`
    }
  }

  const hue = ((candidate % 24) * 7 * 15) % 360
  const layer = COLOR_LAYERS[Math.floor(candidate / 24) % COLOR_LAYERS.length]
  return {
    color: `hsl(${hue}, ${layer.textSaturation}%, ${layer.text}%)`,
    backgroundColor: `hsl(${hue}, ${layer.saturation}%, ${layer.background}%)`,
    borderColor: `hsl(${hue}, ${layer.saturation}%, ${layer.background - 8}%)`
  }
}

function styleKey(style: CSSProperties) {
  return `${style.backgroundColor}|${style.color}|${style.borderColor}`
}

function hashTypeName(typeName: string) {
  let hash = 2166136261
  for (const char of typeName) {
    hash ^= char.codePointAt(0) ?? 0
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0) % COLOR_CANDIDATE_COUNT
}

const tagStyles = new Map<string, CSSProperties>()
const usedStyleKeys = new Set<string>()

for (const [index, typeName] of WORKBENCH_TYPE_NAMES.entries()) {
  const style = SPECIAL_TAG_STYLES[typeName] ?? buildStyle(index)
  tagStyles.set(typeName, style)
  usedStyleKeys.add(styleKey(style))
}

/** 按工作台标签名称取专属颜色；未知类型也会稳定分配一个未占用颜色。 */
export function getWorkbenchTypeTagStyle(typeName: string): CSSProperties {
  const existing = tagStyles.get(typeName)
  if (existing) return existing

  const start = hashTypeName(typeName)
  for (let offset = 0; offset < COLOR_CANDIDATE_COUNT; offset++) {
    const style = buildStyle((start + offset) % COLOR_CANDIDATE_COUNT)
    const key = styleKey(style)
    if (usedStyleKeys.has(key)) continue
    tagStyles.set(typeName, style)
    usedStyleKeys.add(key)
    return style
  }

  // 预留颜色耗尽时扩展色相空间，同时避开已经分配的颜色。
  for (let candidate = COLOR_CANDIDATE_COUNT; ; candidate++) {
    const style = buildStyle(candidate)
    const key = styleKey(style)
    if (usedStyleKeys.has(key)) continue
    tagStyles.set(typeName, style)
    usedStyleKeys.add(key)
    return style
  }
}
