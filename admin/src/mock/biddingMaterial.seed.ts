// @ts-nocheck
/**
 * 标书材料扩充种子（纯字面量，零 import）
 * 原「已通过」材料只有 5 份，技术资料 / 人员资料分类下各仅 1 份。
 * 每个分类补 2 份已通过，外加 1 份待审核、1 份已驳回；auditStatus 取值与 biddingMaterial.ts 的常量文案一致。
 * id 由 biddingMaterial.ts 按序号从 11 起分配。
 */
export const EXTRA_MATERIALS = [
  {
    categoryId: 5,
    name: '安全生产许可证',
    file: ['安全生产许可证.pdf', 'PDF', 410],
    description: '有效期至 2028 年',
    uploader: '李娜',
    auditStatus: '已通过'
  },
  {
    categoryId: 5,
    name: '人力资源服务许可证',
    file: ['人力资源服务许可证.pdf', 'PDF', 380],
    description: '劳务派遣与人事代理资质',
    uploader: '张伟',
    auditStatus: '已通过'
  },
  {
    categoryId: 6,
    name: '2025 年度纳税信用 A 级证明',
    file: ['纳税信用等级证明.pdf', 'PDF', 260],
    description: '税务机关出具',
    uploader: '王强',
    auditStatus: '已通过'
  },
  {
    categoryId: 2,
    name: '驻场运维服务方案模板',
    file: ['驻场运维服务方案.docx', 'DOCX', 1260],
    description: '通用驻场运维技术方案',
    uploader: '张伟',
    auditStatus: '已通过'
  },
  {
    categoryId: 2,
    name: '信息安全保障措施说明',
    file: ['信息安全保障措施.docx', 'DOCX', 640],
    description: '等保三级配套措施',
    uploader: '李娜',
    auditStatus: '已通过'
  },
  {
    categoryId: 3,
    name: '近三年人力外包项目业绩清单',
    file: ['人力外包业绩清单.xlsx', 'XLSX', 180],
    description: '含合同金额与服务周期',
    uploader: '王强',
    auditStatus: '已通过'
  },
  {
    categoryId: 3,
    name: '国网江苏营销系统项目验收报告',
    file: ['营销系统验收报告.pdf', 'PDF', 980],
    description: '甲方盖章验收报告',
    uploader: '张伟',
    auditStatus: '已通过'
  },
  {
    categoryId: 4,
    name: '项目经理资格证书汇编',
    file: ['项目经理证书.pdf', 'PDF', 720],
    description: 'PMP 与系统集成项目经理证书',
    uploader: '李娜',
    auditStatus: '已通过'
  },
  {
    categoryId: 4,
    name: '社保缴纳证明（近 6 个月）',
    file: ['社保缴纳证明.pdf', 'PDF', 350],
    description: '投标人员社保在职证明',
    uploader: '王强',
    auditStatus: '已通过'
  },
  {
    categoryId: 2,
    name: '智慧工地平台功能说明书',
    file: ['智慧工地功能说明.pdf', 'PDF', 1540],
    description: '二期新增模块说明',
    uploader: '张伟',
    auditStatus: '待审核'
  },
  {
    categoryId: 3,
    name: '港口调度系统项目业绩',
    file: ['港口调度合同.pdf', 'PDF', 870],
    description: '合同首页与盖章页',
    uploader: '李娜',
    auditStatus: '已驳回'
  }
]
