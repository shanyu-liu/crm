// @ts-nocheck
/**
 * 标书制作 + 标书审核 Mock 汇总入口
 *
 * 本模块只做三件事：审计字段中文名登记、操作日志基线登记、端点再导出。
 * 拆分后的分工（依赖方向单向 barrel → handler → shared → seed，不存在反向 import）：
 * - ./data/bidDocument.seed  两份种子数据（零依赖叶子模块）
 * - ./bidDocument.shared     跨两侧共用的读取工具（分页 / 最新轮次 / 删除拦截原因）
 * - ./bidDocMaking.mock      标书制作端点
 * - ./bidDocReview.mock      标书审核端点（含制作侧「提交审核」）
 *
 * src/mock/index.ts 仍从本模块导入全部端点，故拆分对调用方零感知
 */

import { registerAuditBaseline } from './auditBaseline'
import { registerEntityFields } from './auditFieldLabels'
import { mockMakings, mockDocReviews } from './data/bidDocument.seed'

export { getMakingListMock, addMakingMock, updateMakingMock } from './bidDocMaking.mock'

export {
  getDocReviewListMock,
  handleReviewNodeMock,
  withdrawReviewMock,
  resubmitReviewMock,
  submitMakingReviewMock
} from './bidDocReview.mock'

// 作废状态读取时按作废申请派生（见 biddingVoid.store），作废申请/审批日志据此出前后值
const VOID_FIELD_LABELS = { voidStatus: '作废状态', voidReason: '作废原因' }

// 注册标书制作审计字段中文名
registerEntityFields('bidDocMaking', {
  biddingName: '关联招投标项目',
  docName: '标书名称',
  version: '版本号',
  owner: '制作负责人',
  creatorName: '创建人',
  createTime: '创建时间',
  // 审核状态在制作侧只读展示（取最新一轮审核记录），不由制作动作改写
  reviewStatus: '审核状态',
  // 格式校验/必填项校验两字段本轮迁至审核侧（见 registerEntityFields('bidDocReview')），
  // 制作侧不再写入，故不在此登记——留着会让审核人填的值记到制作实体名下
  planDate: '计划完成',
  actualDate: '实际完成',
  remark: '备注',
  // 以下为编辑表单可改字段（标签同 BidDocMakingForm）；附件/章节是对象数组，按 name 拼接显示
  collaborators: '协同编辑人',
  startDate: '开始时间',
  attachments: '标书附件',
  sections: '章节结构',
  ...VOID_FIELD_LABELS
})

// 注册标书审核审计字段中文名
// 四个校验字段本轮从制作侧迁入审核侧，由审核人在审核时填写，故在此登记而非 bidDocMaking
registerEntityFields('bidDocReview', {
  biddingName: '关联招投标项目',
  docName: '标书名称',
  reviewVersion: '审核版本',
  reviewType: '审核类型',
  reviewStatus: '审核状态',
  applicant: '申请人',
  creatorName: '创建人',
  createTime: '创建时间',
  finalReviewer: '最终审核人',
  reReviewCount: '重审次数',
  planDate: '计划完成',
  actualDate: '实际完成',
  reviewSummary: '审核意见',
  rejectReason: '驳回原因',
  formatCheckStatus: '格式校验状态',
  formatIssues: '格式校验问题清单',
  requiredCheckStatus: '必填项校验状态',
  missingList: '缺漏必填项清单',
  // 撤回清空提交时间：动作日志的前后值靠此字段出行
  submitTime: '提交时间',
  remark: '备注',
  ...VOID_FIELD_LABELS
})

// ==================== 操作日志基线登记 ====================
// 两个实体的 entityId 都是所属招投标项目 id（与埋点一致）
registerAuditBaseline('bidDocMaking', {
  records: () => mockMakings,
  id: (m) => m.biddingId,
  name: (m) => m.docName || m.biddingName,
  operator: (m) => m.owner,
  time: (m) => m.createTime,
  summary: (m) => `新建标书制作「${m.docName || m.biddingName}」`,
  yieldOnAnyLog: true,
  snapshotExclude: ['actualDate']
})

registerAuditBaseline('bidDocReview', {
  records: () => mockDocReviews,
  id: (r) => r.biddingId,
  name: (r) => `${r.biddingName}-审核V${r.reviewVersion}`,
  operator: (r) => r.applicant,
  time: (r) => r.createTime,
  summary: (r) => `提交标书审核（V${r.reviewVersion}）`,
  yieldOnAnyLog: true,
  // 审核状态：待审核 → 已通过 / 已驳回，终态隐含审核动作发生过。
  // 读的是 reviewStatus 而非 status——记录上没有 status 键（见种子 mockDocReviews 与
  // addDocReviewMock 的 reviewStatus 兜底），早先误写成 r.status 且枚举写的是
  // 「通过 / 已整改」而实际取值为「已通过 / 已驳回」，两处都不命中，整条派生链从未产出过日志。
  // 逐节点产出通过/驳回记录：审核动作落到节点审核人，而非笼统落管理员
  derive: (r) => {
    const acts = []
    const nodes = Array.isArray(r.reviewFlow) ? r.reviewFlow : []
    nodes
      .filter((n) => n.status === '通过' || n.status === '驳回')
      .forEach((n) => {
        acts.push({
          action: 'action',
          operator: n.reviewer || '超级管理员',
          summary: `${n.node}${n.status === '通过' ? '审核通过' : '审核驳回'}（V${r.reviewVersion}）`
        })
      })
    // 整体终态：全部节点通过后由末节点审核人收口，驳回则回到申请人整改
    if (r.reviewStatus === '已通过') {
      acts.push({
        action: 'action',
        operator: r.finalReviewer || '超级管理员',
        summary: `标书审核通过（V${r.reviewVersion}）`
      })
    } else if (r.reviewStatus === '已驳回') {
      acts.push({
        action: 'action',
        operator: r.applicant || '超级管理员',
        summary: `标书审核驳回，退回制作侧整改（V${r.reviewVersion}）`
      })
    } else if (r.reviewStatus === '已撤回') {
      // 撤回也是终态，且必须显式派生：撤回会把 submitTime 清空、全节点重置为「未开始」，
      // 于是节点级派生一条不出，而 baseline 的时间取 createTime（不是 submitTime）仍会
      // 产出一条「提交标书审核」——缺这个分支的话日志里只剩那条提交，既看不出后来撤回过，
      // 也和详情里 submitTime 为空自相矛盾。措辞与 withdrawReviewMock 的运行时埋点保持一致
      acts.push({
        action: 'action',
        operator: r.applicant || '超级管理员',
        summary: `撤回标书审核（V${r.reviewVersion}）`
      })
    }
    return acts
  },
  // 审核结论、校验结果、整改次数都产生在提交之后，由 derive 的审核动作承载
  snapshotExclude: [
    'reviewStatus',
    'reviewSummary',
    'rejectReason',
    'reReviewCount',
    'finalReviewer',
    'formatCheckStatus',
    'formatIssues',
    'requiredCheckStatus',
    'missingList',
    'actualDate'
  ]
})
