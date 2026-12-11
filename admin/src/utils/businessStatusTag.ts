// 零依赖模块：本文件被大量 api 常量引用，不能引入请求链
import { originalLabelOf } from '@/composables/dictLabelOriginal'

const businessStatusLabels = [
  '待跟进',
  '跟进中',
  '谈判中',
  '转招投标',
  '已赢单',
  '已输单',
  '已作废',
  '待审批',
  '审批中',
  '已驳回',
  '未发起',
  '已转招投标',
  '待分配',
  '已分配',
  '待审核',
  '有效',
  '无效',
  '潜在客户',
  '合作客户',
  '启用',
  '停用',
  '已提交',
  '已通过',
  '待处理',
  '处理中',
  '已完成',
  '已取消',
  '已撤回',
  '待立项',
  '已立项',
  '待确认',
  '已确认',
  '已终止',
  '已关闭',
  '未转化',
  '已转商机',
  '转商机审批中',
  '转商机已驳回'
] as const

const businessStatusColors = new Map<string, string>(
  businessStatusLabels.map((status, index) => [
    status,
    'hsl(' + ((index * 137.508) % 360) + ' 68% 46%)'
  ])
)

export function businessStatusTagColor(label?: string | null): string | undefined {
  // 数据字典改过名称的状态先换回代码原文再取色：颜色跟状态走，不随名称变
  const value = label ? originalLabelOf(label.trim()) : undefined
  if (!value) return undefined
  const knownColor = businessStatusColors.get(value as (typeof businessStatusLabels)[number])
  if (knownColor) return knownColor

  let hash = 2166136261
  for (const character of value) {
    hash ^= character.codePointAt(0) || 0
    hash = Math.imul(hash, 16777619)
  }
  let hue = ((hash >>> 0) / 0x100000000) * 360
  let color = 'hsl(' + hue.toFixed(6) + ' 68% 46%)'
  while (Array.from(businessStatusColors.values()).includes(color)) {
    hue = (hue + 0.000001) % 360
    color = 'hsl(' + hue.toFixed(6) + ' 68% 46%)'
  }
  businessStatusColors.set(value as (typeof businessStatusLabels)[number], color)
  return color
}

export function getBusinessStatusTagStyle(color?: string) {
  if (!color) return undefined
  return {
    color: `color-mix(in srgb, ${color} 82%, #1f2937)`,
    borderColor: `color-mix(in srgb, ${color} 28%, white)`,
    backgroundColor: `color-mix(in srgb, ${color} 10%, white)`
  }
}

export const businessStageTagColors = {
  A: businessStatusTagColor('待跟进')!,
  B: businessStatusTagColor('跟进中')!,
  C: businessStatusTagColor('谈判中')!,
  D: businessStatusTagColor('转招投标')!,
  E: businessStatusTagColor('已赢单')!,
  F: businessStatusTagColor('已输单')!,
  G: businessStatusTagColor('已作废')!,
  H: businessStatusTagColor('未发起')!
} as const
