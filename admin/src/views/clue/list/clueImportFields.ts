import type { ImportFieldDef } from '@/utils/importExcel'
import { CLUE_CONTACT_PHONE_PATTERN, CLUE_FIELD_LIMITS } from '@/config/clueRules'

/** 线索导入字段定义，与新增线索表单中的可编辑字段保持一致。附件由表单单独上传。 */
export const CLUE_IMPORT_FIELDS: ImportFieldDef[] = [
  {
    prop: 'customerUnitName',
    label: '所属客户',
    required: true,
    type: 'text',
    width: 28,
    hint: '必填，填写系统中已存在的客户档案名称'
  },
  {
    prop: 'contactName',
    label: '联系人姓名',
    required: false,
    type: 'text',
    width: 20,
    rules: { maxLength: CLUE_FIELD_LIMITS.contactName }
  },
  {
    prop: 'contactPhone',
    label: '联系人电话',
    required: false,
    type: 'text',
    width: 20,
    // 与商机联系人电话同规则
    rules: { pattern: CLUE_CONTACT_PHONE_PATTERN, patternLabel: '联系人电话' }
  },
  {
    prop: 'contactAddress',
    label: '联系人地址',
    required: false,
    type: 'text',
    width: 30,
    rules: { maxLength: 200 }
  },
  {
    prop: 'regionPath',
    label: '区域',
    required: true,
    type: 'region',
    width: 24
  },
  {
    prop: 'detail',
    label: '线索详情',
    required: true,
    type: 'text',
    width: 40,
    rules: { maxLength: 1000 }
  }
]
