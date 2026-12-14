// 查看范围批量导入：单行解析（查看人姓名反查 ID、配置区域合法性、重复与覆盖判定）
import type {
  ImportRegionCheck,
  RegionImportOccupancy
} from '@/components/business/RegionScopeCascader/importOverwrite'
import {
  resolveRegionPersonImportRow,
  type ImportPerson,
  type ImportRowLabels
} from '@/components/business/RegionScopeCascader/importRegionRow'

/** 一行导入的保存参数及覆盖判定 */
export interface RegionViewScopeImportRow extends ImportRegionCheck {
  viewerId: number
  /** 只含本行一个地区 */
  regions: string[][]
}

/**
 * 解析一行查看范围导入数据
 * @param viewerName 查看人姓名，须唯一匹配一名已启用人员
 * @param regionPath 配置区域：「省/市」或「省」拆分后的数组
 * @param viewers 人员列表
 * @param occupied 导入占用：existing 为系统已有配置，seen 为文件前面已解析的行；解析成功后写入 seen
 * @param labels 导入模板中配置区域与查看人的列名
 * @returns 保存参数（regions 只含本行一个地区）及覆盖判定
 */
export function resolveRegionViewScopeImportRow(
  viewerName: unknown,
  regionPath: unknown,
  viewers: ImportPerson[],
  occupied: RegionImportOccupancy,
  labels: ImportRowLabels
): RegionViewScopeImportRow {
  const { personId, region, ...check } = resolveRegionPersonImportRow(
    viewerName,
    regionPath,
    viewers,
    occupied,
    labels
  )
  return { viewerId: personId, regions: [region], ...check }
}
