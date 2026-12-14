// @ts-nocheck
import { loc } from '../placementCatalog'

export const biddingFields = [
  {
    id: 81103,
    dictCode: 'customerGrade',
    dictName: '客户等级',
    ...loc('bidding', 'bidding_detail', 'basic_info'),
    fieldType: 'text',
    status: 1,
    remark: '选择所属客户后只读带出当前客户等级',
    createTime: '2026-11-10 00:00:00',
    updateTime: '2026-11-10 00:00:00'
  },
  {
    id: 320,
    dictCode: 'biddingProjectName',
    dataKey: 'name',
    dictName: '项目名称',
    ...loc('bidding', 'bidding_detail', 'basic_info'),
    fieldType: 'text',
    placeholder: '请输入项目名称',
    validation: { minLength: 2, maxLength: 100 },
    status: 1,
    remark: '招投标项目名称',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 321,
    dictCode: 'customerId',
    dictName: '所属客户',
    ...loc('bidding', 'bidding_detail', 'basic_info'),
    // 候选项由页面从客户档案拉取（仅已审批）后走字段插槽渲染，不在字典里写死
    fieldType: 'select',
    placeholder: '请搜索选择所属客户',
    searchable: 1,
    status: 1,
    remark: '招投标项目所属客户（甲方），取自客户档案；行业线随之自动带出',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1197,
    dictCode: 'bidderUnit',
    dictName: '投标单位',
    ...loc('bidding', 'bidding_detail', 'basic_info'),
    // 候选项由页面从投标单位主体档案拉取（仅启用项）后走字段插槽渲染，不在字典里写死
    fieldType: 'select',
    placeholder: '请选择投标单位主体',
    status: 1,
    remark: '我方参与本次投标的单位主体，取自投标单位主体',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1198,
    dictCode: 'targetAmount',
    // 带单位「(万元)」与列表列/导出列同名，避免同字段异名
    dictName: '标的金额(万元)',
    ...loc('bidding', 'bidding_detail', 'basic_info'),
    fieldType: 'amount',
    placeholder: '万元',
    validation: { min: 0 },
    status: 1,
    remark: '招标标的的合同额（万元），区别于我方内部口径的项目预算',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 322,
    dictCode: 'biddingBudget',
    // 记录属性名沿用旧名，编码带实体前缀以与商机金额区分
    dataKey: 'budget',
    // 带单位「(万元)」与招投标列表列 columnLabel 同名（消除单位后缀异名）
    dictName: '项目预算(万元)',
    ...loc('bidding', 'bidding_detail', 'basic_info'),
    fieldType: 'amount',
    placeholder: '万元',
    validation: { min: 0 },
    status: 1,
    remark: '项目预算（万元）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  // 列表列位置的同名定义：数据键只认本位置自己的定义，列表列必须自带 dataKey
  {
    id: 83006,
    dictCode: 'biddingBudget',
    dataKey: 'budget',
    dictName: '项目预算(万元)',
    ...loc('bidding', 'bidding_list', 'list_column'),
    fieldType: 'amount',
    status: 1,
    createTime: '2026-11-30 09:00:00',
    updateTime: '2026-11-30 09:00:00'
  },
  {
    id: 83007,
    dictCode: 'biddingBudget',
    dataKey: 'budget',
    dictName: '项目预算(万元)',
    ...loc('bidding', 'bidding_init_approval', 'approval_list_column'),
    fieldType: 'amount',
    status: 1,
    createTime: '2026-11-30 09:00:00',
    updateTime: '2026-11-30 09:00:00'
  },
  {
    id: 323,
    dictCode: 'bidDeadline',
    dictName: '投标截止时间',
    ...loc('bidding', 'bidding_detail', 'basic_info'),
    fieldType: 'datetime',
    placeholder: '请选择投标截止时间',
    status: 1,
    remark: '投标截止时间（随招标文件填写，走插槽渲染）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 324,
    dictCode: 'openTime',
    dictName: '开标时间',
    ...loc('bidding', 'bidding_detail', 'basic_info'),
    fieldType: 'datetime',
    placeholder: '请选择开标时间',
    status: 1,
    remark: '开标时间（只在基本信息里录入/完善，任何状态可改）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 325,
    dictCode: 'projectType',
    enumCode: 'bidding_project_type',
    dictName: '项目类型',
    ...loc('bidding', 'bidding_detail', 'basic_info'),
    fieldType: 'select',
    placeholder: '请选择项目类型',
    status: 1,
    remark: '取合同交付中支撑型/自营型和紧密型的全部业务类型',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 326,
    dictCode: 'biddingRegion',
    dataKey: 'region',
    dictName: '所属地区',
    ...loc('bidding', 'bidding_detail', 'basic_info'),
    fieldType: 'address',
    placeholder: '请选择省 / 市',
    status: 1,
    remark: '项目所属地区',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 327,
    dictCode: 'marketOwner',
    dictName: '市场负责人',
    ...loc('bidding', 'bidding_detail', 'basic_info'),
    fieldType: 'multiSelect',
    placeholder: '请选择市场负责人',
    status: 1,
    remark: '市场负责人（从组织架构多选，按人员编号保存，同名人员显示「姓名（工号）」）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 328,
    dictCode: 'announceTime',
    dictName: '公告发布时间',
    ...loc('bidding', 'bidding_detail', 'basic_info'),
    fieldType: 'date',
    placeholder: '请选择公告发布时间',
    status: 1,
    remark: '招标公告发布时间',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 329,
    dictCode: 'biddingOwnerId',
    // 记录属性名沿用旧名，编码带实体前缀以与客户经理区分
    dataKey: 'ownerId',
    dictName: '投标负责人',
    ...loc('bidding', 'bidding_detail', 'basic_info'),
    fieldType: 'select',
    placeholder: '请选择投标负责人',
    status: 1,
    remark: '投标负责人（成员选择，走插槽渲染）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 330,
    dictCode: 'industryLine',
    enumCode: 'industry_line',
    dictName: '行业线',
    ...loc('bidding', 'bidding_detail', 'basic_info'),
    fieldType: 'select',
    placeholder: '选择所属客户后自动带出',
    status: 1,
    remark: '行业线：按所属客户的行业线自动带出，只读不可手填',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 331,
    dictCode: 'contractId',
    dictName: '关联合同',
    ...loc('bidding', 'bidding_detail', 'basic_info'),
    fieldType: 'select',
    placeholder: '请选择关联合同',
    status: 1,
    remark: '关联合同（合同下拉，走插槽渲染）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 332,
    dictCode: 'announcementInfo',
    dictName: '公告信息',
    ...loc('bidding', 'bidding_detail', 'basic_info'),
    fieldType: 'textarea',
    placeholder: '请输入公告信息',
    validation: { maxLength: 500 },
    status: 1,
    remark: '招标公告信息',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 2021,
    dictCode: 'attachments',
    dictName: '附件',
    ...loc('bidding', 'bidding_detail', 'basic_info'),
    fieldType: 'file',
    placeholder: '请上传附件',
    status: 1,
    remark: '项目附件（支持多个文件，走插槽渲染）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  // 以下三项为只读派生/系统值：仅详情态展示，编辑表单由页面 hiddenCodes 屏掉
  {
    id: 2022,
    dictCode: 'biddingCode',
    dataKey: 'code',
    dictName: '项目编号',
    ...loc('bidding', 'bidding_detail', 'basic_info'),
    fieldType: 'input',
    status: 1,
    remark: '招投标项目业务编号，系统生成不可编辑',
    createTime: '2026-10-16 09:00:00',
    updateTime: '2026-10-16 09:00:00'
  },
  {
    id: 2023,
    dictCode: 'biddingOwnerDeptName',
    // 记录属性名沿用旧名，编码带实体前缀以与线索的负责人所属部门区分
    dataKey: 'ownerDeptName',
    dictName: '投标负责人部门',
    ...loc('bidding', 'bidding_detail', 'basic_info'),
    fieldType: 'input',
    status: 1,
    remark: '投标负责人所在部门，读取时按负责人反查用户档案派生（改派负责人、部门改名实时跟随）',
    createTime: '2026-10-16 09:00:00',
    updateTime: '2026-10-16 09:00:00'
  },
  {
    id: 2024,
    dictCode: 'ownerCode',
    dictName: '负责人工号',
    ...loc('bidding', 'bidding_detail', 'basic_info'),
    fieldType: 'input',
    status: 1,
    remark: '投标负责人工号，读取时按负责人反查用户档案派生',
    createTime: '2026-10-16 09:00:00',
    updateTime: '2026-10-16 09:00:00'
  },
  {
    id: 86290,
    dictCode: 'initApprovedTime',
    dictName: '立项通过时间',
    ...loc('bidding', 'bidding_detail', 'basic_info'),
    fieldType: 'datetime',
    status: 1,
    remark: '立项审批通过时间，读取时按立项申请单派生；存量项目无申请单时取创建时间，未通过为空',
    createTime: '2026-12-10 09:00:00',
    updateTime: '2026-12-10 09:00:00'
  },
  {
    id: 2226,
    dictCode: 'deliveryOwnerId',
    dictName: '交付负责人',
    ...loc('bidding', 'bidding_detail', 'basic_info'),
    fieldType: 'multiSelect',
    placeholder: '请选择交付负责人',
    status: 1,
    remark: '交付负责人（从组织架构多选，选填）',
    createTime: '2026-10-21 09:00:00',
    updateTime: '2026-10-21 09:00:00'
  },
  // ==================== 标书审核（独立菜单页面）====================
  // 审核处理表单字段：四个校验字段与审核意见由审核人在审核时填写，
  // 制作侧只读展示（见 src/mock/bidDocument.ts 的 enrichMaking）
  {
    id: 1190,
    dictCode: 'formatCheckStatus',
    dictName: '格式校验状态',
    ...loc('bidding', 'bidding_doc_review', 'review_handle'),
    fieldType: 'select',
    placeholder: '请选择格式校验结果',
    status: 1,
    remark: '格式校验状态：通过/不通过，审核人填写（未校验为记录初始态，不在下拉中）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1191,
    dictCode: 'formatIssues',
    dictName: '格式校验问题清单',
    ...loc('bidding', 'bidding_doc_review', 'review_handle'),
    fieldType: 'textarea',
    placeholder: '格式校验不通过时填写具体问题',
    validation: { maxLength: 500 },
    status: 1,
    remark: '格式校验问题清单，格式校验不通过时必填',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1192,
    dictCode: 'requiredCheckStatus',
    dictName: '必填项校验状态',
    ...loc('bidding', 'bidding_doc_review', 'review_handle'),
    fieldType: 'select',
    placeholder: '请选择必填项校验结果',
    status: 1,
    remark: '必填项校验状态：通过/不通过，审核人填写（未校验为记录初始态，不在下拉中）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1193,
    dictCode: 'missingList',
    dictName: '缺漏必填项清单',
    ...loc('bidding', 'bidding_doc_review', 'review_handle'),
    fieldType: 'textarea',
    placeholder: '必填项校验不通过时填写缺漏项',
    validation: { maxLength: 500 },
    status: 1,
    remark: '缺漏必填项清单，必填项校验不通过时必填',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1194,
    dictCode: 'reviewSummary',
    dictName: '审核意见',
    ...loc('bidding', 'bidding_doc_review', 'review_handle'),
    fieldType: 'textarea',
    placeholder: '请输入审核意见',
    validation: { maxLength: 500 },
    status: 1,
    remark: '审核意见，通过与驳回均可填写',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1195,
    dictCode: 'rejectReason',
    dictName: '驳回原因',
    ...loc('bidding', 'bidding_doc_review', 'review_handle'),
    fieldType: 'textarea',
    placeholder: '驳回时必须说明原因',
    validation: { maxLength: 500 },
    status: 1,
    remark: '驳回原因，审核结论为驳回时必填',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1199,
    dictCode: 'bidType',
    enumCode: 'bid_type',
    dictName: '标的性质',
    ...loc('bidding', 'bidding_detail', 'basic_info'),
    // 候选项（新标/续标）由页面从 BID_TYPE_OPTIONS 经 extraOptions 注入，与 projectType 同口径
    fieldType: 'select',
    placeholder: '请选择标的性质',
    status: 1,
    remark: '新标/续标。续标指原合同到期后客户重新招标、我方再次参与竞争，须关联原合同作为凭据',
    createTime: '2026-09-09 09:00:00',
    updateTime: '2026-09-09 09:00:00'
  },
  {
    id: 1200,
    dictCode: 'originalContractId',
    dictName: '原合同名称',
    ...loc('bidding', 'bidding_detail', 'basic_info'),
    // 候选项由页面从合同列表拉取后经字段插槽渲染（与 contractId 同形态）
    fieldType: 'select',
    placeholder: '请选择到期后重新招标的原合同',
    status: 1,
    remark: '续标必填：到期后需重新招标的那份在手合同，作为续标身份的凭据',
    createTime: '2026-09-09 09:00:00',
    updateTime: '2026-09-09 09:00:00'
  },
  {
    id: 1202,
    dictCode: 'originalContractCode',
    dictName: '原合同编号',
    ...loc('bidding', 'bidding_detail', 'basic_info'),
    // 只读派生值：由 mock 按 originalContractId 反查合同档案 code 得出，不落存储、不可编辑，
    // 故编辑表单里由页面用 hiddenCodes 屏掉，只在详情态出现
    fieldType: 'input',
    placeholder: '选定原合同后自动带出',
    status: 1,
    remark: '原合同业务编号，读取时按原合同反查派生；与原合同名称成对展示，名称可点击查看合同',
    createTime: '2026-09-09 09:00:00',
    updateTime: '2026-09-09 09:00:00'
  },
  {
    id: 1201,
    dictCode: 'originalContractExpiryDate',
    dictName: '原合同到期日',
    ...loc('bidding', 'bidding_detail', 'basic_info'),
    // 选定原合同时自动带出，只读展示（改原合同才会变），故走详情/表单只读渲染
    fieldType: 'date',
    placeholder: '选定原合同后自动带出',
    status: 1,
    remark: '原合同到期日快照，用于续标断档时间窗校验；落快照故不随合同续签改期而变',
    createTime: '2026-09-09 09:00:00',
    updateTime: '2026-09-09 09:00:00'
  },
  {
    id: 1203,
    dictCode: 'winContractId',
    dictName: '关联收入合同',
    ...loc('bidding', 'bidding_detail', 'basic_info'),
    // 只读派生值：权威关系在合同侧（签收入合同时选定本项目），招投标侧不落存储、
    // 读取时按项目 id 反查合同档案得出，故编辑表单里由页面 hiddenCodes 屏掉
    fieldType: 'input',
    placeholder: '由收入合同签订时关联本项目自动带出',
    status: 1,
    remark:
      '关联本项目的收入合同名称（可多份，「、」分隔），签订收入合同时关联本项目后反写；仅已中标项目有值，可点击查看合同',
    createTime: '2026-09-10 09:00:00',
    updateTime: '2026-09-10 09:00:00'
  },
  {
    id: 1204,
    dictCode: 'winContractCode',
    dictName: '收入合同编号',
    ...loc('bidding', 'bidding_detail', 'basic_info'),
    // 与合同名称成对的只读派生值，同样按项目 id 反查，编辑表单屏掉
    fieldType: 'input',
    placeholder: '由收入合同签订时关联本项目自动带出',
    status: 1,
    remark: '关联收入合同业务编号（可多份，「、」分隔），与名称成对反写；仅已中标项目有值',
    createTime: '2026-09-10 09:00:00',
    updateTime: '2026-09-10 09:00:00'
  }
]
