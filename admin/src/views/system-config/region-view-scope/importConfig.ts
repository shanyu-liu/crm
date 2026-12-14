/**
 * 查看范围批量导入配置：字段跟随「配置信息」编排（config_basic），与新增表单同源。
 * 查看人为人员字段，导入填工号、姓名（工号）或姓名，enrich 反查成 viewerId；配置区域按「省/市」或「省」填写。
 * 地区已有配置时提交前统一弹窗确认是否覆盖（见 importOverwrite）。
 * 线索、商机两页各建一份，预加载的人员与占用地区互不串用。
 */
import { getManagerOptions } from '@/api/customer'
import {
  getRegionViewScopes,
  saveRegionViewScope,
  type RegionViewScopeKind
} from '@/api/regionViewScope'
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
import { resolveRegionViewScopeImportRow } from './importRows'
import { REGION_VIEW_SCOPE_META } from './meta'

/** 导入字段覆盖表（key 为编排数据键）：查看人改为文本列（填工号、姓名（工号）或姓名），配置区域补填写说明 */
const VIEW_SCOPE_IMPORT_OVERRIDES: ImportOverrideMap = {
  viewerId: {
    prop: 'viewerName',
    type: 'text',
    width: 20,
    hint: '填写已启用人员的工号、姓名（工号）或姓名；同名人员须带工号'
  },
  regions: { width: 28, hint: '填写「省/市」或「省」，如 江苏省/南京市；只填省份为省级配置' }
}

/** 编排未返回对应字段时的默认列名 */
const DEFAULT_LABELS: Readonly<ImportRowLabels> = { region: '配置区域', person: '查看人' }

/** 导入弹窗顶部的填写说明，线索、商机两页共用；写法与招投标立项分配接收人页一致 */
export const REGION_VIEW_SCOPE_IMPORT_NOTICE = [
  '配置区域填写「省/市」或「省」；只填省份为省级配置。',
  '查看人填写组织架构中已启用人员的工号、姓名（工号）或姓名；同名人员须带工号。',
  '一个地区只能对应一名查看人；与文件前面行重复的地区该行导入失败。',
  '地区已配置其他查看人时，提交前会列出这些地区，确认后按文件覆盖，不覆盖则这些行导入失败。'
]

/**
 * 创建一页的导入配置
 * @param kind 配置类别
 * @returns 导入弹窗所需的各个钩子
 */
export function createRegionViewScopeImport(kind: RegionViewScopeKind): RegionPersonImporter {
  let viewers: ImportPerson[] = []
  // 地区占用：系统已有配置（含原查看人，用于覆盖确认）与文件前面已解析的行分开存
  let occupied: RegionImportOccupancy = emptyImportOccupancy()
  // 错误文案用的列名：跟随编排字段名称，改名后错误仍归到对应列
  let labels: Readonly<ImportRowLabels> = DEFAULT_LABELS
  const overwriteGate = createImportOverwriteGate('查看人', () => labels.region)

  /** 拉取导入字段：拉取失败返回空数组，由调用方守卫 */
  async function loadFields(): Promise<ImportFieldDef[]> {
    const fields = await fetchImportFields(
      {
        menu: 'system_config',
        subPage: REGION_VIEW_SCOPE_META[kind].subPage,
        subModule: 'config_basic'
      },
      VIEW_SCOPE_IMPORT_OVERRIDES
    )
    labels = importRowLabels(fields, 'viewerName', DEFAULT_LABELS)
    return fields
  }

  /** 导入前预加载人员与已有配置；每次上传重置占用 */
  async function preload(): Promise<void> {
    const [userRows, configRows] = await Promise.all([
      fetchAllPages((page) => getManagerOptions(undefined, page)),
      fetchAllPages((page) => getRegionViewScopes(kind, page))
    ])
    viewers = userRows
    occupied = emptyImportOccupancy()
    configRows.forEach((row) => {
      occupied.existing.set(regionKey(row.province, row.city), {
        id: row.id,
        personId: row.viewerId,
        personName: row.viewerName
      })
    })
  }

  /** 校验并补全单行：按工号或姓名反查 ID；地区与文件前面行重复时当行失败，已有配置时记下待覆盖；返回错误列表 */
  function enrich(payload: Record<string, unknown>, _raw: ParsedRow): string[] {
    try {
      const resolved = resolveRegionViewScopeImportRow(
        payload.viewerName,
        payload.regions,
        viewers,
        occupied,
        labels
      )
      Object.assign(payload, resolved)
      delete payload.viewerName
      return []
    } catch (error) {
      // 兜底文案不含人员称谓，避免被归到人员列
      return [error instanceof Error ? error.message : '本行数据无效']
    }
  }

  /** 提交单行：新增，或按确认结果覆盖已有配置 */
  function submit(payload: Record<string, unknown>): Promise<unknown> {
    const viewerId = payload.viewerId as number
    return overwriteGate.submit(payload, {
      create: (region) => saveRegionViewScope(kind, { viewerId, regions: [region] }),
      update: (id, region) =>
        saveRegionViewScope(kind, { id, viewerId, province: region[0], city: region[1] || '' })
    })
  }

  return { loadFields, preload, enrich, submit, beforeSubmit: overwriteGate.beforeSubmit }
}
