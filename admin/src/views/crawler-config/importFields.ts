import type { ImportFieldDef } from '@/utils/importExcel'

export const CRAWLER_IMPORT_FIELDS: ImportFieldDef[] = [
  {
    prop: 'name',
    label: '客户单位',
    required: false,
    type: 'text',
    width: 30,
    hint: '选填，填写审批通过的客户档案的全称'
  },
  {
    prop: 'url',
    label: '平台URL',
    required: true,
    type: 'text',
    width: 38,
    hint: '填写完整网址，如 https://www.example.com',
    rules: { pattern: '^https?://[^\\s]+$', patternLabel: 'http/https网址' }
  },
  {
    prop: 'account',
    label: '登录账号',
    required: false,
    type: 'text',
    width: 22,
    rules: { maxLength: 100 }
  },
  {
    prop: 'password',
    label: '登录密码',
    required: false,
    type: 'text',
    width: 22,
    hint: '选填，平台无需登录时可留空'
  },
  {
    prop: 'keywords',
    label: '抓取关键词',
    required: true,
    type: 'text',
    width: 32,
    hint: '多个关键词使用逗号分隔'
  },
  {
    prop: 'frequency',
    label: '抓取频率',
    required: true,
    type: 'enum',
    width: 14,
    options: [
      { label: '每天', value: 'daily' },
      { label: '每周', value: 'weekly' }
    ]
  },
  {
    prop: 'crawlTimes',
    label: '抓取时间',
    required: true,
    type: 'text',
    width: 24,
    hint: '必填，多个时间用逗号分隔，格式 HH:mm，如 02:00,08:00'
  },
  {
    prop: 'status',
    label: '平台状态',
    required: true,
    type: 'enum',
    width: 14,
    options: [
      { label: '启用', value: 1 },
      { label: '停用', value: 0 }
    ]
  }
]
