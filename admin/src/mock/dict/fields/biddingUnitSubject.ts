/**
 * 系统配置 / 投标单位主体：字段定义与编排（3.5.8.5-6，与合同主体同构走字段编排）
 * - subject_list：列表列，驱动列表与导出列
 * - subject_basic：投标单位主体信息，同源驱动新增/编辑表单与批量导入模板
 * 名称、编号的编码带实体前缀（一码一名），记录属性名由 dataKey 指回；其余字段与合同主体同名同码。
 * id 段：定义 86241-86257，编排 86261-86277。
 */
import type { DictFieldType, FieldValidation } from '../../../api/dictionary'
import { loc } from '../placementCatalog'

const BASIC = loc('system_config', 'sys_bidding_unit_subject', 'subject_basic')
const LIST = loc('system_config', 'sys_bidding_unit_subject', 'subject_list')
const timestamp = '2026-12-10 09:00:00'

/** 与默认值不同的定义属性 */
interface DefExtra {
  dataKey?: string
  placeholder?: string
  validation?: FieldValidation
}

/** 生成一条带位置的字段定义 */
function def(
  id: number,
  location: ReturnType<typeof loc>,
  dictCode: string,
  dictName: string,
  fieldType: DictFieldType,
  extra: DefExtra = {}
) {
  return {
    id,
    ...location,
    dictCode,
    dictName,
    fieldType,
    status: 1,
    ...extra,
    createTime: timestamp,
    updateTime: timestamp
  }
}

/** 表单位置的字段编排（三列布局，备注整行） */
function formField(id: number, dictCode: string, orderNum: number, required: number, colSpan = 8) {
  return {
    id,
    dictCode,
    ...BASIC,
    orderNum,
    required,
    colSpan,
    visible: 1,
    nodeType: 'field',
    parentId: null,
    title: '',
    status: 1,
    createTime: timestamp,
    updateTime: timestamp
  }
}

/** 列表列编排：width 为固定列宽，minWidth 为自适应列的最小宽度（照搬原固定列表） */
function listColumn(
  id: number,
  dictCode: string,
  orderNum: number,
  columnLabel: string,
  width: number | null,
  minWidth: number | null = null,
  columnFormat = 'text'
) {
  return {
    id,
    dictCode,
    ...LIST,
    orderNum,
    columnLabel,
    columnWidth: width,
    columnMinWidth: minWidth,
    columnAlign: 'center',
    columnFormat,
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

const NAME = { dataKey: 'subjectName', validation: { minLength: 2, maxLength: 100 } }
// 选填文本的长度上限照搬原手写表单的 maxlength，表单与导入同源校验
const OPTIONAL = (maxLength: number): DefExtra => ({
  placeholder: '选填',
  validation: { maxLength }
})

export const biddingUnitSubjectFields = [
  // 投标单位主体信息（新增/编辑表单、导入模板）
  def(86241, BASIC, 'biddingSubjectName', '投标主体名称', 'text', {
    ...NAME,
    placeholder: '请输入投标主体名称'
  }),
  def(86242, BASIC, 'dataCode', '数据项代码', 'text', OPTIONAL(100)),
  def(86243, BASIC, 'subjectStatus', '启用状态', 'select', { dataKey: 'status' }),
  def(86244, BASIC, 'financeCode', '财务编码', 'text', OPTIONAL(50)),
  def(86245, BASIC, 'subjectRemark', '备注', 'textarea', {
    dataKey: 'remark',
    validation: { maxLength: 200 }
  }),
  def(86246, BASIC, 'extAttr', '扩展属性', 'text', OPTIONAL(50)),
  // 列表列
  def(86247, LIST, 'biddingSubjectCode', '投标主体编号', 'text', { dataKey: 'code' }),
  def(86248, LIST, 'biddingSubjectName', '投标主体名称', 'text', NAME),
  def(86249, LIST, 'dataCode', '数据项代码', 'text'),
  def(86250, LIST, 'subjectStatus', '启用状态', 'select', { dataKey: 'status' }),
  def(86251, LIST, 'financeCode', '财务编码', 'text'),
  def(86252, LIST, 'subjectRemark', '备注', 'textarea', { dataKey: 'remark' }),
  def(86253, LIST, 'extAttr', '扩展属性', 'text'),
  def(86254, LIST, 'creatorName', '创建人', 'text'),
  def(86255, LIST, 'createTime', '创建时间', 'datetime'),
  def(86256, LIST, 'updaterName', '修改人', 'text'),
  def(86257, LIST, 'updateTime', '修改时间', 'datetime')
]

export const biddingUnitSubjectPlacements = [
  // 顺序照搬原手写表单（名称、数据项代码、财务编码、扩展属性、备注、启用状态），导入模板同序
  formField(86261, 'biddingSubjectName', 1, 1),
  formField(86262, 'dataCode', 2, 0),
  formField(86263, 'subjectStatus', 6, 0),
  formField(86264, 'financeCode', 3, 0),
  formField(86265, 'subjectRemark', 5, 0, 24),
  formField(86266, 'extAttr', 4, 0),
  // 列宽照搬原固定列表：编号 215（业务编号 19 字符），启用状态 110，其余按最小宽度自适应
  listColumn(86267, 'biddingSubjectCode', 1, '投标主体编号', 215),
  listColumn(86268, 'biddingSubjectName', 2, '投标主体名称', null, 220),
  listColumn(86269, 'dataCode', 3, '数据项代码', null, 160),
  listColumn(86270, 'subjectStatus', 4, '启用状态', 110, null, 'tag'),
  listColumn(86271, 'financeCode', 5, '财务编码', null, 120),
  listColumn(86272, 'subjectRemark', 6, '备注', null, 180),
  listColumn(86273, 'extAttr', 7, '扩展属性', null, 100),
  listColumn(86274, 'creatorName', 8, '创建人', null, 120),
  listColumn(86275, 'createTime', 9, '创建时间', null, 160),
  listColumn(86276, 'updaterName', 10, '修改人', null, 120),
  listColumn(86277, 'updateTime', 11, '修改时间', null, 160)
]
