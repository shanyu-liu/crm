// @ts-nocheck
import { loc } from '../placementCatalog'

/**
 * 系统配置模块字段定义：字典项/爬虫平台两实体的 dictCode→dictName→fieldType 映射。
 * 供「字段编排页」画布展示字段名，及导出配置驱动按 dictCode 取列表头文案。
 * id 段：字典项 960-966，爬虫平台 970-977。
 */
export const systemConfigFields = [
  // ===== 系统配置 / 字典管理 / 字典项信息 =====
  {
    id: 960,
    dictCode: 'dictCode',
    dictName: '所属字典编码',
    ...loc('system_config', 'sys_dict', 'dict_item_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 961,
    dictCode: 'itemCode',
    dictName: '字典项编码',
    ...loc('system_config', 'sys_dict', 'dict_item_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 962,
    dictCode: 'itemName',
    dictName: '字典项名称',
    ...loc('system_config', 'sys_dict', 'dict_item_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 963,
    dictCode: 'orderNum',
    dictName: '排序',
    ...loc('system_config', 'sys_dict', 'dict_item_basic'),
    fieldType: 'number',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 964,
    dictCode: 'parentItemName',
    dictName: '上级字典项',
    ...loc('system_config', 'sys_dict', 'dict_item_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 965,
    dictCode: 'dictItemStatus',
    dataKey: 'status',
    dictName: '状态',
    ...loc('system_config', 'sys_dict', 'dict_item_basic'),
    fieldType: 'select',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 966,
    dictCode: 'referenced',
    dictName: '是否被引用',
    ...loc('system_config', 'sys_dict', 'dict_item_basic'),
    fieldType: 'select',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  // ===== 系统配置 / 爬虫配置 / 爬虫平台信息 =====
  {
    id: 970,
    dictCode: 'crawlerCustomerUnit',
    dataKey: 'name',
    dictName: '客户单位',
    ...loc('system_config', 'sys_crawler', 'crawler_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 971,
    dictCode: 'url',
    dictName: '平台URL',
    ...loc('system_config', 'sys_crawler', 'crawler_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 972,
    dictCode: 'keywords',
    dictName: '抓取关键词',
    ...loc('system_config', 'sys_crawler', 'crawler_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 973,
    dictCode: 'frequency',
    dictName: '抓取频率',
    ...loc('system_config', 'sys_crawler', 'crawler_basic'),
    fieldType: 'select',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 974,
    dictCode: 'crawlTimes',
    dictName: '抓取时间',
    ...loc('system_config', 'sys_crawler', 'crawler_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 975,
    dictCode: 'account',
    dictName: '登录账号',
    ...loc('system_config', 'sys_crawler', 'crawler_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 976,
    dictCode: 'password',
    dictName: '登录密码',
    ...loc('system_config', 'sys_crawler', 'crawler_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 977,
    dictCode: 'crawlerStatus',
    dataKey: 'status',
    dictName: '状态',
    ...loc('system_config', 'sys_crawler', 'crawler_basic'),
    fieldType: 'select',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  // ===== 系统配置 / 合同主体 / 合同主体信息（表单字段，同源驱动表单/导入/导出）=====
  {
    id: 978,
    dictCode: 'subjectName',
    dictName: '合同主体',
    ...loc('system_config', 'sys_contract_subject', 'subject_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2026-07-29 09:00:00',
    updateTime: '2026-07-29 09:00:00'
  },
  {
    id: 979,
    dictCode: 'registerPlace',
    dictName: '注册地',
    ...loc('system_config', 'sys_contract_subject', 'subject_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2026-07-29 09:00:00',
    updateTime: '2026-07-29 09:00:00'
  },
  {
    id: 980,
    dictCode: 'dataCode',
    dictName: '数据项代码',
    ...loc('system_config', 'sys_contract_subject', 'subject_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2026-07-29 09:00:00',
    updateTime: '2026-07-29 09:00:00'
  },
  {
    id: 981,
    dictCode: 'subjectStatus',
    dataKey: 'status',
    dictName: '启用状态',
    ...loc('system_config', 'sys_contract_subject', 'subject_basic'),
    fieldType: 'select',
    status: 1,
    createTime: '2026-07-29 09:00:00',
    updateTime: '2026-07-29 09:00:00'
  },
  {
    id: 983,
    dictCode: 'financeCode',
    dictName: '财务编码',
    ...loc('system_config', 'sys_contract_subject', 'subject_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2026-07-29 09:00:00',
    updateTime: '2026-07-29 09:00:00'
  },
  {
    id: 984,
    dictCode: 'subjectRemark',
    dataKey: 'remark',
    dictName: '备注',
    ...loc('system_config', 'sys_contract_subject', 'subject_basic'),
    fieldType: 'textarea',
    status: 1,
    createTime: '2026-07-29 09:00:00',
    updateTime: '2026-07-29 09:00:00'
  },
  {
    id: 985,
    dictCode: 'extAttr',
    dictName: '扩展属性',
    ...loc('system_config', 'sys_contract_subject', 'subject_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2026-07-29 09:00:00',
    updateTime: '2026-07-29 09:00:00'
  }
]
