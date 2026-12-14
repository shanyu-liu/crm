/**
 * 系统配置 / 按地区配置人员的页面（招投标立项分配接收人，以及线索分配、商机分配的查看范围配置）：
 * 字段定义与编排，与投标单位主体同构走字段编排。
 * - config_list：列表列，驱动列表与导出列
 * - config_basic：配置信息，同源驱动新增/编辑表单与批量导入模板
 * 每个页面占定义 id 7 个（defBase 起）、编排 id 7 个（placeBase 起）。
 */
import type { DictFieldType } from '../../../api/dictionary'
import { loc } from '../placementCatalog'

const timestamp = '2026-12-11 09:00:00'

/** 一个按地区配置人员的页面 */
export interface RegionPersonPage {
  /** 位置目录中的子页面编码 */
  subPage: string
  /** 人员字段名称，如「接收人」「查看人」 */
  personLabel: string
  /** 人员字段数据键前缀：receiver → receiverId / receiverName */
  personKey: string
  /** 字段定义 id 起点 */
  defBase: number
  /** 字段编排 id 起点 */
  placeBase: number
}

/** 生成一条带位置的字段定义 */
function def(
  id: number,
  location: ReturnType<typeof loc>,
  dictCode: string,
  dictName: string,
  fieldType: DictFieldType,
  placeholder = ''
) {
  return {
    id,
    ...location,
    dictCode,
    dictName,
    fieldType,
    placeholder,
    status: 1,
    createTime: timestamp,
    updateTime: timestamp
  }
}

/** 表单字段编排：两项各占整行，均必填 */
function formField(
  id: number,
  location: ReturnType<typeof loc>,
  dictCode: string,
  orderNum: number
) {
  return {
    id,
    dictCode,
    ...location,
    orderNum,
    required: 1,
    colSpan: 24,
    visible: 1,
    nodeType: 'field',
    parentId: null,
    title: '',
    status: 1,
    createTime: timestamp,
    updateTime: timestamp
  }
}

/** 列表列编排：width 为固定列宽，minWidth 为自适应列的最小宽度（照搬区域与市场人员映射关系页） */
function listColumn(
  id: number,
  location: ReturnType<typeof loc>,
  dictCode: string,
  orderNum: number,
  columnLabel: string,
  width: number | null,
  minWidth: number | null = null
) {
  return {
    id,
    dictCode,
    ...location,
    orderNum,
    columnLabel,
    columnWidth: width,
    columnMinWidth: minWidth,
    columnAlign: 'center',
    columnFormat: 'text',
    columnFixed: null,
    visible: 1,
    nodeType: 'column',
    parentId: null,
    title: '',
    status: 1,
    createTime: timestamp,
    updateTime: timestamp
  }
}

/**
 * 生成一个页面的字段定义与编排
 * @param page 页面配置
 */
export function regionPersonConfig(page: RegionPersonPage) {
  const basic = loc('system_config', page.subPage, 'config_basic')
  const list = loc('system_config', page.subPage, 'config_list')
  const personId = `${page.personKey}Id`
  const personName = `${page.personKey}Name`
  const d = page.defBase
  const p = page.placeBase
  const fields = [
    def(d, basic, personId, page.personLabel, 'select', '请选择组织架构中已启用的人员'),
    def(d + 1, basic, 'regions', '配置区域', 'address', '可同时勾选多个省份或城市'),
    def(d + 2, list, 'scope', '配置范围', 'text'),
    def(d + 3, list, 'regionText', '区域', 'text'),
    def(d + 4, list, personName, page.personLabel, 'text'),
    def(d + 5, list, 'creatorName', '创建人', 'text'),
    def(d + 6, list, 'createTime', '创建时间', 'datetime')
  ]
  const placements = [
    formField(p, basic, personId, 1),
    formField(p + 1, basic, 'regions', 2),
    listColumn(p + 2, list, 'scope', 1, '配置范围', 130),
    listColumn(p + 3, list, 'regionText', 2, '区域', null, 220),
    listColumn(p + 4, list, personName, 3, page.personLabel, null, 180),
    listColumn(p + 5, list, 'creatorName', 4, '创建人', null, 140),
    listColumn(p + 6, list, 'createTime', 5, '创建时间', null, 180)
  ]
  return { fields, placements }
}

/** 招投标立项分配接收人 */
export const BIDDING_ASSIGN_RECEIVER_PAGE: RegionPersonPage = {
  subPage: 'sys_bidding_assign_receiver',
  personLabel: '接收人',
  personKey: 'receiver',
  defBase: 86301,
  placeBase: 86321
}

/** 线索分配查看范围 */
export const CLUE_VIEW_SCOPE_PAGE: RegionPersonPage = {
  subPage: 'sys_clue_view_scope',
  personLabel: '查看人',
  personKey: 'viewer',
  defBase: 86341,
  placeBase: 86351
}

/** 商机分配查看范围 */
export const OPPORTUNITY_VIEW_SCOPE_PAGE: RegionPersonPage = {
  subPage: 'sys_opportunity_view_scope',
  personLabel: '查看人',
  personKey: 'viewer',
  defBase: 86361,
  placeBase: 86371
}

const pages = [BIDDING_ASSIGN_RECEIVER_PAGE, CLUE_VIEW_SCOPE_PAGE, OPPORTUNITY_VIEW_SCOPE_PAGE].map(
  regionPersonConfig
)

/** 全部页面的字段定义（登记到字典分类数据） */
export const regionPersonFields = pages.flatMap((page) => page.fields)
/** 全部页面的字段编排（登记到字段位置绑定数据） */
export const regionPersonPlacements = pages.flatMap((page) => page.placements)
