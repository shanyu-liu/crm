/**
 * 工作台布局纯逻辑：挂件尺寸元数据、默认布局、布局校验与兜底
 * 本文件不依赖 Vue 与组件，可被 node:test 直接单测；有状态逻辑在 store 中
 */
import type { WidgetType, WorkbenchLayoutItem } from '@/types/workbench-widget'

/** 网格总列数 */
export const GRID_COL_NUM = 12

/** 挂件尺寸元数据：默认与最小尺寸（网格单位），不含组件与视觉信息 */
export interface WidgetSizeMeta {
  /** 默认列数 */
  w: number
  /** 默认行数 */
  h: number
  /** 最小列数 */
  minW: number
  /** 最小行数 */
  minH: number
}

/** 各挂件尺寸元数据（新增挂件类型需在此登记尺寸） */
export const WIDGET_SIZE_META: Record<WidgetType, WidgetSizeMeta> = {
  todoInbox: { w: 6, h: 13, minW: 4, minH: 8 },
  calendar: { w: 6, h: 13, minW: 3, minH: 8 },
  recentVisit: { w: 3, h: 6, minW: 2, minH: 3 }
}

/** 全部合法挂件类型集合 */
export const VALID_WIDGET_TYPES = Object.keys(WIDGET_SIZE_META) as WidgetType[]

/**
 * 系统默认布局（首次进入或重置时使用）
 * 待办挂件占主位与日历并排，最近访问置于底部。
 * i 为实例唯一标识，默认布局每类型一个实例，i 即用类型名。
 */
export function getDefaultLayout(): WorkbenchLayoutItem[] {
  return [
    { i: 'todoInbox', type: 'todoInbox', x: 0, y: 0, w: 6, h: 13 },
    { i: 'calendar', type: 'calendar', x: 6, y: 0, w: 6, h: 13 },
    { i: 'recentVisit', type: 'recentVisit', x: 0, y: 13, w: 3, h: 6 }
  ]
}

/**
 * 校验并归一化布局（外部数据边界校验）
 * - 过滤 type 非法或注册表已移除的挂件
 * - 兼容旧数据迁移：旧结构 i 即类型名（无 type 字段），补齐 type，i 沿用
 * - 按实例 i 去重（保留首个），允许同类型多实例
 * - 坐标/尺寸非法或越界时按元数据兜底与 clamp
 * - config 原样保留（其内部合法性由消费方兜底）
 * - 结构完全不可用时回退默认布局
 */
export function validateLayout(raw: unknown): WorkbenchLayoutItem[] {
  if (!Array.isArray(raw)) return getDefaultLayout()

  const seenIds = new Set<string>()
  const result: WorkbenchLayoutItem[] = []

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const candidate = item as Partial<WorkbenchLayoutItem>
    // 迁移兼容：旧数据无 type 字段，i 即类型名
    const type = (candidate.type ?? (candidate.i as WidgetType)) as WidgetType
    if (!VALID_WIDGET_TYPES.includes(type)) continue
    // 实例 ID：合法字符串则沿用，否则用类型名兜底
    const id = typeof candidate.i === 'string' && candidate.i ? candidate.i : type
    if (seenIds.has(id)) continue

    const meta = WIDGET_SIZE_META[type]
    const w = clampNumber(candidate.w, meta.minW, GRID_COL_NUM, meta.w)
    const h = clampNumber(candidate.h, meta.minH, Infinity, meta.h)
    const x = clampNumber(candidate.x, 0, GRID_COL_NUM - w, 0)
    const y = candidate.y != null && Number.isFinite(candidate.y) && candidate.y >= 0
      ? Math.floor(candidate.y)
      : 0

    seenIds.add(id)
    const normalized: WorkbenchLayoutItem = { i: id, type, x, y, w, h }
    // config 为对象时保留，其余忽略
    if (candidate.config && typeof candidate.config === 'object') {
      normalized.config = candidate.config
    }
    result.push(normalized)
  }

  return result
}

/**
 * 为新增挂件计算落位与唯一实例 ID：置于当前布局最底部整行起始处。
 * 实例 ID 采用「类型-序号」，序号取当前同类型实例的最大序号 +1，保证唯一且稳定。
 */
export function buildWidgetInstance(
  type: WidgetType,
  currentLayout: WorkbenchLayoutItem[]
): WorkbenchLayoutItem {
  const meta = WIDGET_SIZE_META[type]
  const maxY = currentLayout.reduce((max, item) => Math.max(max, item.y + item.h), 0)
  return { i: makeInstanceId(type, currentLayout), type, x: 0, y: maxY, w: meta.w, h: meta.h }
}

/** 生成唯一实例 ID：在已用 ID 集合中找到未占用的「类型-序号」 */
export function makeInstanceId(type: WidgetType, currentLayout: WorkbenchLayoutItem[]): string {
  const usedIds = new Set(currentLayout.map((item) => item.i))
  let seq = 1
  let id = `${type}-${seq}`
  while (usedIds.has(id)) {
    seq += 1
    id = `${type}-${seq}`
  }
  return id
}

/** 全部可添加的挂件类型（允许同类多实例，故不排除已用类型） */
export function getAvailableWidgetTypes(_currentLayout: WorkbenchLayoutItem[]): WidgetType[] {
  return [...VALID_WIDGET_TYPES]
}

/** 数值 clamp：非法值回退 fallback，合法值裁剪到 [min, max] */
function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (value == null || !Number.isFinite(value as number)) return fallback
  return Math.min(Math.max(Math.floor(value as number), min), max)
}
