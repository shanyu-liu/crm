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
  todoInbox: { w: 5, h: 12, minW: 4, minH: 8 },
  calendar: { w: 4, h: 12, minW: 3, minH: 8 },
  stats: { w: 12, h: 2, minW: 4, minH: 2 },
  quickActions: { w: 3, h: 5, minW: 2, minH: 3 },
  announcement: { w: 3, h: 4, minW: 2, minH: 3 },
  recentVisit: { w: 3, h: 3, minW: 2, minH: 3 }
}

/** 全部合法挂件类型集合 */
export const VALID_WIDGET_TYPES = Object.keys(WIDGET_SIZE_META) as WidgetType[]

/**
 * 系统默认布局（首次进入或重置时使用）
 * 顶部统计卡通栏，下方待办+日历并排，右侧堆叠快捷入口/公告/最近访问
 */
export function getDefaultLayout(): WorkbenchLayoutItem[] {
  return [
    { i: 'stats', x: 0, y: 0, w: 12, h: 2 },
    { i: 'todoInbox', x: 0, y: 2, w: 5, h: 12 },
    { i: 'calendar', x: 5, y: 2, w: 4, h: 12 },
    { i: 'quickActions', x: 9, y: 2, w: 3, h: 5 },
    { i: 'announcement', x: 9, y: 7, w: 3, h: 4 },
    { i: 'recentVisit', x: 9, y: 11, w: 3, h: 3 }
  ]
}

/**
 * 校验并归一化布局（外部数据边界校验）
 * - 过滤 i 非法或注册表已移除的挂件类型
 * - 同类型去重（保留首个）
 * - 坐标/尺寸非法或越界时按元数据兜底与 clamp
 * - 结构完全不可用时回退默认布局
 */
export function validateLayout(raw: unknown): WorkbenchLayoutItem[] {
  if (!Array.isArray(raw)) return getDefaultLayout()

  const seen = new Set<WidgetType>()
  const result: WorkbenchLayoutItem[] = []

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const candidate = item as Partial<WorkbenchLayoutItem>
    const type = candidate.i as WidgetType
    // 过滤非法类型与重复类型
    if (!VALID_WIDGET_TYPES.includes(type) || seen.has(type)) continue

    const meta = WIDGET_SIZE_META[type]
    const w = clampNumber(candidate.w, meta.minW, GRID_COL_NUM, meta.w)
    const h = clampNumber(candidate.h, meta.minH, Infinity, meta.h)
    const x = clampNumber(candidate.x, 0, GRID_COL_NUM - w, 0)
    const y = candidate.y != null && Number.isFinite(candidate.y) && candidate.y >= 0
      ? Math.floor(candidate.y)
      : 0

    seen.add(type)
    result.push({ i: type, x, y, w, h })
  }

  return result
}

/**
 * 为新增挂件计算落位坐标：置于当前布局最底部整行起始处
 */
export function buildWidgetInstance(
  type: WidgetType,
  currentLayout: WorkbenchLayoutItem[]
): WorkbenchLayoutItem {
  const meta = WIDGET_SIZE_META[type]
  const maxY = currentLayout.reduce((max, item) => Math.max(max, item.y + item.h), 0)
  return { i: type, x: 0, y: maxY, w: meta.w, h: meta.h }
}

/** 返回布局中尚未启用的挂件类型（供添加挂件面板使用） */
export function getAvailableWidgetTypes(currentLayout: WorkbenchLayoutItem[]): WidgetType[] {
  const used = new Set(currentLayout.map((item) => item.i))
  return VALID_WIDGET_TYPES.filter((type) => !used.has(type))
}

/** 数值 clamp：非法值回退 fallback，合法值裁剪到 [min, max] */
function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (value == null || !Number.isFinite(value as number)) return fallback
  return Math.min(Math.max(Math.floor(value as number), min), max)
}
