// 招投标立项分配接收人批量导入：单行解析（接收人姓名反查 ID、配置区域合法性、重复与覆盖判定）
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
export interface BiddingAssignImportRow extends ImportRegionCheck {
  receiverId: number
  /** 只含本行一个地区 */
  regions: string[][]
}

/**
 * 解析一行接收人导入数据
 * @param receiverName 接收人姓名，须唯一匹配一名已启用人员
 * @param regionPath 配置区域：「省/市」或「省」拆分后的数组
 * @param receivers 人员列表
 * @param occupied 导入占用：existing 为系统已有配置，seen 为文件前面已解析的行；解析成功后写入 seen
 * @param labels 导入模板中配置区域与接收人的列名
 * @returns 保存参数（regions 只含本行一个地区）及覆盖判定
 */
export function resolveBiddingAssignImportRow(
  receiverName: unknown,
  regionPath: unknown,
  receivers: ImportPerson[],
  occupied: RegionImportOccupancy,
  labels: ImportRowLabels
): BiddingAssignImportRow {
  const { personId, region, ...check } = resolveRegionPersonImportRow(
    receiverName,
    regionPath,
    receivers,
    occupied,
    labels
  )
  return { receiverId: personId, regions: [region], ...check }
}
