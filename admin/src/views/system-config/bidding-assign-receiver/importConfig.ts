/**
 * 招投标立项分配接收人批量导入配置：字段跟随「配置信息」编排（config_basic），与新增表单同源。
 * 接收人为人员字段，导入填工号、姓名（工号）或姓名，enrich 反查成 receiverId；配置区域按「省/市」或「省」填写。
 * 地区已有配置时提交前统一弹窗确认是否覆盖（见 importOverwrite）。
 * 用工厂函数创建，预加载的人员与占用地区随页面实例存在，页面卸载后不残留。
 */
import { getManagerOptions } from '@/api/customer'
import {
  getBiddingAssignReceiverCandidates,
  getBiddingAssignReceivers,
  saveBiddingAssignReceiver
} from '@/api/biddingAssignReceiver'
import { fetchAllPages } from '@/utils/http/pagination'
import type { ImportFieldDef, ParsedRow } from '@/utils/importExcel'
import { fetchImportFields, type ImportOverrideMap } from '@/components/DynamicForm/importFields'
import { regionKey } from '@/components/business/RegionScopeCascader/occupiedRegions'
import {
  createImportOverwriteGate,
  emptyImportOccupancy,
  type RegionImportOccupancy
} from '@/components/business/RegionScopeCascader/importOverwrite'
import {
  importRowLabels,
  type ImportPerson,
  type ImportRowLabels,
  type RegionPersonImporter
} from '@/components/business/RegionScopeCascader/importRegionRow'
import { resolveBiddingAssignImportRow } from './importRows'

/** 导入字段覆盖表（key 为编排数据键）：接收人改为文本列（填工号、姓名（工号）或姓名），配置区域补填写说明 */
const BIDDING_ASSIGN_IMPORT_OVERRIDES: ImportOverrideMap = {
  receiverId: {
    prop: 'receiverName',
    type: 'text',
    width: 20,
    hint: '填写已启用且具备招投标立项分配菜单权限人员的工号、姓名（工号）或姓名；同名人员须带工号'
  },
  regions: { width: 28, hint: '填写「省/市」或「省」，如 江苏省/南京市；只填省份为省级配置' }
}

/** 编排未返回对应字段时的默认列名 */
const DEFAULT_LABELS: Readonly<ImportRowLabels> = { region: '配置区域', person: '接收人' }

/** 导入弹窗顶部的填写说明（从页面挪出，使页面组件保持在 500 行以内） */
export const BIDDING_ASSIGN_IMPORT_NOTICE = [
  '配置区域填写「省/市」或「省」；只填省份为省级配置。',
  '接收人填写组织架构中已启用且具备招投标立项分配菜单权限人员的工号、姓名（工号）或姓名；同名人员须带工号。',
  '一个地区只能对应一名接收人；与文件前面行重复的地区该行导入失败。',
  '地区已配置其他接收人时，提交前会列出这些地区，确认后按文件覆盖，不覆盖则这些行导入失败。'
]

/**
 * 创建招投标立项分配接收人的导入配置
 * @returns 导入弹窗所需的各个钩子
 */
export function createBiddingAssignImport(): RegionPersonImporter {
  let receivers: ImportPerson[] = []
  // 地区占用：系统已有配置（含原接收人，用于覆盖确认）与文件前面已解析的行分开存
  let occupied: RegionImportOccupancy = emptyImportOccupancy()
  // 错误文案用的列名：跟随编排字段名称，改名后错误仍归到对应列
  let labels: Readonly<ImportRowLabels> = DEFAULT_LABELS
  const overwriteGate = createImportOverwriteGate('接收人', () => labels.region)

  /** 拉取导入字段：拉取失败返回空数组，由调用方守卫 */
  async function loadFields(): Promise<ImportFieldDef[]> {
    const fields = await fetchImportFields(
      { menu: 'system_config', subPage: 'sys_bidding_assign_receiver', subModule: 'config_basic' },
      BIDDING_ASSIGN_IMPORT_OVERRIDES
    )
    labels = importRowLabels(fields, 'receiverName', DEFAULT_LABELS)
    return fields
  }

  /** 导入前预加载人员与已有配置；每次上传重置占用 */
  async function preload(): Promise<void> {
    const [candidateRows, allUsers, configRows] = await Promise.all([
      // 候选人员：已启用且具备立项分配菜单权限；已启用但缺菜单权限的人员按不存在报错
      fetchAllPages((page) => getBiddingAssignReceiverCandidates(page)),
      // 全部人员：只取其中已停用的人员，只匹配到停用人员时单独提示已停用
      fetchAllPages((page) => getManagerOptions(undefined, page)),
      fetchAllPages((page) => getBiddingAssignReceivers(page))
    ])
    receivers = [...candidateRows, ...allUsers.filter((user) => user.status === 0)]
    occupied = emptyImportOccupancy()
    configRows.forEach((row) => {
      occupied.existing.set(regionKey(row.province, row.city), {
        id: row.id,
        personId: row.receiverId,
        personName: row.receiverName
      })
    })
  }

  /** 校验并补全单行：按工号或姓名反查 ID；地区与文件前面行重复时当行失败，已有配置时记下待覆盖；返回错误列表 */
  function enrich(payload: Record<string, unknown>, _raw: ParsedRow): string[] {
    try {
      const resolved = resolveBiddingAssignImportRow(
        payload.receiverName,
        payload.regions,
        receivers,
        occupied,
        labels
      )
      Object.assign(payload, resolved)
      delete payload.receiverName
      return []
    } catch (error) {
      // 兜底文案不含人员称谓，避免被归到人员列
      return [error instanceof Error ? error.message : '本行数据无效']
    }
  }

  /** 提交单行：新增，或按确认结果覆盖已有配置 */
  function submit(payload: Record<string, unknown>): Promise<unknown> {
    const receiverId = payload.receiverId as number
    return overwriteGate.submit(payload, {
      create: (region) => saveBiddingAssignReceiver({ receiverId, regions: [region] }),
      update: (id, region) =>
        saveBiddingAssignReceiver({ id, receiverId, province: region[0], city: region[1] || '' })
    })
  }

  return { loadFields, preload, enrich, submit, beforeSubmit: overwriteGate.beforeSubmit }
}
