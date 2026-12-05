/**
 * 状态常量 → 枚举字典的登记表（名称跟随字典，见 ./dictLabelSync）
 *
 * 只登记「编码与名称分开」的常量（数字或英文编码 + 中文名称）：改名称不影响按值判断。
 * 编码即名称的字符串状态（如合同状态「审批通过」、招投标状态「已中标」）不登记——
 * 这类值同时是业务数据与判断依据，名称一改就和存量数据、代码里的比较对不上，只能在字典里改排序。
 * 本模块只由 dictLabelSync 动态加载（副作用即登记），禁止静态 import：会让路由守卫与 api 模块成环。
 */

import { registerDictLabels } from './dictLabelSync'
import {
  STAGE_OPTIONS,
  STAGE_ADJUST_OPTIONS,
  stageTagMap,
  convertStatusMap,
  assignStatusMap,
  ASSIGN_STATUS_OPTIONS
} from '@/api/opportunity'
import {
  sourceTypeMap,
  CLUE_SOURCE_TYPE_OPTIONS,
  CLUE_CONVERT_STATE_OPTIONS,
  clueAssignStatusMap,
  CLUE_ASSIGN_STATUS_OPTIONS,
  clueValidStatusMap,
  CLUE_VALID_STATUS_OPTIONS
} from '@/api/clue'
import { KEY_PERSON_STATUS_OPTIONS, keyPersonStatusMap } from '@/api/customerKeyPerson'

// 商机
registerDictLabels('opportunity_stage', 'options', STAGE_OPTIONS)
registerDictLabels('opportunity_stage', 'options', STAGE_ADJUST_OPTIONS)
registerDictLabels('opportunity_stage', 'labelObject', stageTagMap)
registerDictLabels('opportunity_convert_status', 'labelString', convertStatusMap)
registerDictLabels('opportunity_assign_status', 'labelObject', assignStatusMap)
registerDictLabels('opportunity_assign_status', 'options', ASSIGN_STATUS_OPTIONS)

// 线索
registerDictLabels('clue_source_type', 'labelString', sourceTypeMap)
registerDictLabels('clue_source_type', 'options', CLUE_SOURCE_TYPE_OPTIONS)
registerDictLabels('clue_convert_status', 'options', CLUE_CONVERT_STATE_OPTIONS)
registerDictLabels('clue_assign_status', 'labelObject', clueAssignStatusMap)
registerDictLabels('clue_assign_status', 'options', CLUE_ASSIGN_STATUS_OPTIONS)
registerDictLabels('clue_valid_status', 'labelObject', clueValidStatusMap)
registerDictLabels('clue_valid_status', 'options', CLUE_VALID_STATUS_OPTIONS)

// 客户关键人
registerDictLabels('keyperson_status', 'options', KEY_PERSON_STATUS_OPTIONS)
registerDictLabels('keyperson_status', 'labelString', keyPersonStatusMap)
