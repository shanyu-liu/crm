/**
 * 按地区配置人员的系统配置页共用的批量导入覆盖逻辑：
 * - 与文件前面的行地区重复：该行导入失败
 * - 地区已有配置且人员相同：无需改动，按成功处理
 * - 地区已有配置且人员不同：提交前汇总弹窗确认一次，选「覆盖」把这些地区改为文件中的人员，
 *   选「不覆盖」这些行按导入失败处理；其余行照常新增
 */
import { h } from 'vue'
import { ElMessageBox } from 'element-plus'
import type { ValidatedRow } from '@/composables/useExcelImport'
import { regionKey } from './occupiedRegions'

/** 系统中已有的一条地区配置 */
export interface ExistingRegionConfig {
  id: number
  personId: number
  personName: string
}

/** 导入时的地区占用：existing 为系统已有配置（按地区键索引），seen 为文件前面已解析的行 */
export interface RegionImportOccupancy {
  existing: Map<string, ExistingRegionConfig>
  seen: Set<string>
}

/** 单行地区占用判定结果，写入导入行 payload */
export interface ImportRegionCheck {
  /** 待覆盖的已有配置 ID */
  overwriteId?: number
  /** 覆盖说明「原人员 → 新人员」，用于确认弹窗 */
  overwriteNote?: string
  /** 已有配置的人员与本行相同，无需改动 */
  unchanged?: boolean
}

/** 新建空的导入占用（每次上传重新预加载） */
export function emptyImportOccupancy(): RegionImportOccupancy {
  return { existing: new Map(), seen: new Set() }
}

/**
 * 判定一行导入的地区占用；与文件前面的行重复时抛错（该行失败）
 * 错误文案只含配置区域列名，导入结果按列名归列时才会落到配置区域列
 * @param region [省] 或 [省, 市]
 * @param person 本行解析出的人员
 * @param occupancy 导入占用；判定后写入 seen
 * @param regionLabel 配置区域列名，跟随编排字段名称
 * @returns 覆盖判定
 */
export function checkImportRegion(
  region: string[],
  person: { id: number; name: string },
  occupancy: RegionImportOccupancy,
  regionLabel = '配置区域'
): ImportRegionCheck {
  const key = regionKey(region[0], region[1])
  if (occupancy.seen.has(key)) {
    throw new Error(`${regionLabel}「${region.join('/')}」与文件前面的行重复`)
  }
  occupancy.seen.add(key)
  const existing = occupancy.existing.get(key)
  if (!existing) return {}
  if (existing.personId === person.id) return { unchanged: true }
  return {
    overwriteId: existing.id,
    overwriteNote: `${existing.personName || '-'} → ${person.name}`
  }
}

/** 导入单行的新增 / 覆盖动作 */
export interface ImportRowActions {
  create: (region: string[]) => Promise<unknown>
  update: (id: number, region: string[]) => Promise<unknown>
}

/** 导入覆盖确认：提交前汇总确认，提交时按确认结果分流 */
export interface ImportOverwriteGate {
  beforeSubmit: (rows: ValidatedRow[]) => Promise<void>
  submit: (payload: Record<string, unknown>, actions: ImportRowActions) => Promise<unknown>
}

/**
 * 创建导入覆盖确认：beforeSubmit 汇总确认一次，submit 按确认结果分流
 * @param personLabel 人员称谓：接收人 / 查看人
 * @param regionLabel 取配置区域列名；列名跟随编排，导入字段加载后才确定，所以传函数
 * @returns 覆盖确认的两个钩子
 */
export function createImportOverwriteGate(
  personLabel: string,
  regionLabel: () => string = () => '配置区域'
): ImportOverwriteGate {
  // 用户确认覆盖的已有配置 ID；按 ID 记录，不依赖 payload 对象身份
  let approved = new Set<number>()

  /** 提交前汇总待覆盖的行弹窗确认；关闭弹窗等同「不覆盖」 */
  async function beforeSubmit(rows: ValidatedRow[]): Promise<void> {
    approved = new Set()
    const hits = rows
      .filter((row) => typeof row.payload.overwriteId === 'number')
      .sort((a, b) => a.index - b.index)
    if (!hits.length) return
    const lines = hits.map((row) => {
      const [region] = row.payload.regions as string[][]
      return `第 ${row.index} 行「${region.join('/')}」：${String(row.payload.overwriteNote ?? '')}`
    })
    // ElMessageBox 把字符串当纯文本渲染，换行会被折叠，所以用 VNode 逐行展示；地区多时限高滚动
    const message = h('div', [
      h('p', `以下 ${hits.length} 个地区已配置${personLabel}，是否按导入文件覆盖？`),
      h(
        'div',
        { style: 'max-height: 300px; margin: 8px 0; overflow: auto' },
        lines.map((line) => h('p', line))
      ),
      h(
        'p',
        `选「覆盖」将这些地区的${personLabel}改为文件中的人员；选「不覆盖」这些行按导入失败处理。其余行照常导入。`
      )
    ])
    try {
      await ElMessageBox.confirm(message, '地区已配置提示', {
        type: 'warning',
        confirmButtonText: '覆盖',
        cancelButtonText: '不覆盖'
      })
      hits.forEach((row) => approved.add(row.payload.overwriteId as number))
    } catch (error) {
      if (error !== 'cancel' && error !== 'close') throw error
    }
  }

  /**
   * 按确认结果提交一行：人员未变直接成功，确认覆盖的走编辑，未确认的按失败处理，其余新增
   * @param payload enrich 后的导入行
   * @param actions 新增 / 覆盖动作
   */
  function submit(payload: Record<string, unknown>, actions: ImportRowActions): Promise<unknown> {
    const [region] = payload.regions as string[][]
    if (payload.unchanged) return Promise.resolve()
    const overwriteId = payload.overwriteId
    if (typeof overwriteId !== 'number') return actions.create(region)
    if (!approved.has(overwriteId)) {
      return Promise.reject(
        new Error(`${regionLabel()}「${region.join('/')}」已有配置，未选择覆盖`)
      )
    }
    return actions.update(overwriteId, region)
  }

  return { beforeSubmit, submit }
}
