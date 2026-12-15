/**
 * 实体字段池注册表 —— 「字段配置」候选字段的唯一事实来源
 *
 * 解决的问题：同一业务实体的详情与列表各自独立编排，导致「字段配置」弹窗的候选项
 * 只等于当前列表已配的列（如商机公海仅 7 项），而详情实际有 21 个字段——用户
 * 在列表里根本勾不出那些字段。
 *
 * 做法：把一个实体的「详情位置 + 全部列表位置」登记为一个字段池。DynamicTable
 * 反查本位置所属的池，把池内本列表尚未配置的字段合成为「候选列」一并回传给
 * 「字段配置」弹窗，默认不勾选——所以页面打开时看到的列不变，但用户可自行勾出。
 *
 * 为什么池要含「全部列表位置」而非只含详情位置：各详情页把 code/负责人/创建时间
 * 等系统字段硬编码在 .vue 的 #append 里（编排层不可见），但这些字段在同实体的
 * 其它列表位置多已有 column 定义，取并集即可覆盖，无需大改详情页。
 *
 * 构建期守卫（scripts/check-field-consistency.ts）校验：
 *   1. 池内位置均真实存在      —— 位置写错/被删 → 构建失败
 *   2. 同实体同字段标签一致    —— 同一字段在详情叫「客户单位」列表叫「客户名称」→ 构建失败
 *   3. 列表位置都登记进了池    —— 新增列表页漏登记 → 构建失败
 *
 * 新增字段时：在详情或任一列表位置编排即可，自动进入该实体全部列表的候选池。
 */

/** 位置键：`menu/subPage/subModule` */
export type PlacementKey = string

/** 单个实体的字段池元信息 */
export interface FieldPoolMeta {
  /** 实体中文名，用于守卫报错信息 */
  label: string
  /**
   * 主位置（字段标签的权威来源，标签漂移以此为准）：通常是详情位置。
   * 合同归档 archive_basic / 立项分配 assign_basic 的 nodeKind 是 list——它们是
   * 该实体「全字段」编排位置（assign_basic 甚至无运行时消费者），此处只取其
   * 「标签权威 + 字段全集」两个作用，与 nodeKind 无关。
   */
  detail: PlacementKey
  /**
   * 详情页 #append 里硬编码、编排层不可见的无条件字段 dictCode。
   * 守卫用它核对「这些字段是否已被池内某个列表位置覆盖」——未覆盖即孤儿字段，
   * 用户在任何列表的字段配置里都勾不出来。带 v-if 的条件字段不登记（引擎无条件渲染能力）。
   */
  detailExtra: string[]
  /** 该实体参与候选列补齐的列表位置（其宿主页面须有「字段配置」按钮） */
  lists: PlacementKey[]
  /**
   * 仅参与标签一致性守卫、不补候选列的列表位置。
   * 用于宿主页面没有「字段配置」按钮的位置（如标书材料各页签、企业资信基本信息页签）——
   * 补列会凭空多出用户关不掉的列，故只统一标签口径。
   */
  guardOnlyLists?: PlacementKey[]
  /**
   * 表单 id 字段 → 列表 name 字段的同语义映射。
   * 详情编排里客户/部门等关联字段绑的是下拉 id（如 customerId），列表列展示的是
   * 名称（customerName）——两个 dictCode 承载同一语义。登记后：
   *   - 候选列不再补 id 侧（补出来是裸 id，与业务编号基线冲突且用户看不懂）
   *   - 守卫核对「详情字段是否被列表覆盖」时，name 侧存在即视为已覆盖
   * 标签不要求两侧一致（如线索「客户名称」自由填 vs「客户单位」档案名，口径本就不同）。
   */
  aliases?: Record<string, string>
  /**
   * 不进候选池的 dictCode：在任何列表位置都补不出有效列的字段。两类——
   *   - 表单专用复合字段：如合同 dateRange（数据层实为 effectiveDate/expiryDate 两列）
   *   - 无 name 列可替的裸外键：如招投标 contractId、合同 biddingId
   * 补这些列只会得到永远为 '-' 的空列或裸 id，故显式排除。
   */
  excludeCodes?: string[]
  /** 按列表位置排除候选字段；已在其他专用列表编排的状态字段，不应跨页补进当前列表。 */
  excludeCodesByList?: Record<PlacementKey, string[]>
  /**
   * 该实体的业务数据契约来源：`['api 文件名', 'interface 名']`。
   * 守卫 10 用它核对「编排的 dictCode 是否真的是该实体的数据键」——拼错字段名或接口
   * 改名后编排即僵尸化，页面取 `row[dictCode]` 恒为 undefined、静默显示 '-'，
   * 而 mock 全挂 @ts-nocheck、dictCode 又是裸 string，tsc 和 build 都看不见。
   * 不填则跳过该实体的 10/11 两条校验（无独立接口的聚合视图）。
   */
  entity?: [string, string]
  /**
   * 该实体页面的渲染文件范围（相对 src/views 的目录前缀，可多个）。
   * 守卫 11 只在这些目录里扫字段访问式，避免跨实体同名污染——商机和招投标都有
   * `ownerId`，全局扫会把招投标编辑组件里的 `ownerId` 算成商机的渲染证据。
   */
  viewDirs?: string[]
  /**
   * 复合字段：一个 dictCode 承载多个数据键。守卫 10/11 把右侧各键视为已由左侧覆盖。
   * 与 aliases 的区别：aliases 是「两个键同语义、二选一」，composites 是
   * 「一个编排字段拆成多个数据键」，如线索 sourceRef 由 sourceRefId/Name/Code 三键拼出。
   */
  composites?: Record<string, string[]>
  /**
   * 页面渲染了但确认不进编排的数据键 + 原因。守卫 11 的豁免名单。
   * 只用于纯技术字段（内部状态标记、仅供跳转的裸外键），业务字段一律补编排而非豁免。
   */
  renderExempt?: Record<string, string>
}

export const FIELD_POOLS: FieldPoolMeta[] = [
  {
    label: '商机',
    detail: 'opportunity/opportunity_detail/basic_info',
    // OpportunityBasicInfo.vue / OpportunityDetail.vue 共有的无条件系统字段
    // customerCode：客户业务编号，与编排区的客户名称成对，两个详情组件的 #append 均已渲染。
    // 同 code 一样是只读派生值故不进编排（basic_info 位置与 OpportunityInfoEdit 编辑表单共用）
    detailExtra: [
      'code',
      'ownerName',
      'creatorName',
      'stage',
      'nextFollowTime',
      'createTime',
      'updateTime',
      'customerCode'
    ],
    lists: [
      'opportunity/opportunity_list/list_column',
      'opportunity/opportunity_pending/list_column',
      'opportunity/opportunity_sea/list_column'
    ],
    aliases: { customerId: 'customerName' },
    // 所属部门已从商机基本信息移除，历史数据中的 deptId/deptName 仅作兼容保留，不再编排
    entity: ['opportunity.ts', 'Opportunity'],
    viewDirs: ['opportunity'],
    composites: {
      // 展示层派生列：formatRegionsText() 从服务/施工地点两组路径拼文案，无同名数据键
      businessRegions: ['supportFields', 'compactFields']
      // 历史 deptId/deptName 不再参与商机基本信息编排
    },
    renderExempt: {
      id: '主键，展示已统一走 code 业务编号',
      creatorId: '录入人主键，展示走 creatorName',
      ownerId: '负责人主键，展示走 ownerName',
      deptId: '历史兼容字段：所属部门主键已从商机基本信息移除',
      deptName: '历史兼容字段：所属部门名称已从商机基本信息移除',
      preVoidStage: '内部快照：作废前阶段，供恢复用',
      voidOwnerId: '内部快照：作废时负责人，供恢复判定归还或按规则分配',
      claimTime: '内部字段：超时释放计时重置时间，页面不展示',
      auditStatus: '内部状态：仅供详情权限判定（useOpportunityDetailPermission），页面不展示',
      biddingAssigneeId: '二次负责人主键，展示走 biddingAssigneeName',
      biddingId: '关联招投标主键，仅供详情跳转',
      biddingName: '关联招投标名称，「已转招投标」条件区块内硬编码渲染',
      biddingCode: '关联招投标业务编号，「已转招投标」条件区块内硬编码渲染（v-if="biddingId"）',
      supportFields: '详情区块的字段分组渲染参数，非业务数据',
      compactFields: '详情区块的字段分组渲染参数，非业务数据',
      costEstimations: '历史兼容字段，仅供关联招投标项目迁移旧版成本测算，商机页面不再展示',
      readOnlyAccess:
        '详情接口派生：当前用户仅凭投标负责人身份可看时为 true，用于隐藏编辑、添加跟进按钮',
      // 以下是带 v-if 的条件区块（溯源），引擎无条件渲染能力故不编排，
      // 与 detailExtra 的既有约定一致（「带 v-if 的条件字段不登记」）
      sourceRefType: '溯源类型判据，控制溯源区块显示哪种关联实体（条件区块）',
      sourceRefId: '溯源实体主键，仅供跳转（条件区块）',
      sourceRefName: '溯源实体名称，条件区块内硬编码渲染',
      sourceRefCode: '溯源实体业务编号，条件区块内硬编码渲染',
      sourceClueId: '来源线索主键，仅供跳转（条件区块）',
      sourceClueName: '来源线索名称，条件区块内硬编码渲染',
      sourceClueCode: '来源线索业务编号，条件区块内硬编码渲染（v-if="source === 5"）'
    }
  },
  {
    label: '线索',
    detail: 'clue/clue_list/clue_detail',
    // ClueDetailDrawer.vue 只读态全字段走编排，无 #append 硬编码
    detailExtra: [],
    lists: [
      'clue/clue_list/list_column',
      'clue/clue_pending/list_column',
      'clue/clue_sea/list_column',
      'clue/clue_crawler_audit/list_column'
    ],
    // customerId → customerUnitName：详情的 customerId 是「客户单位」下拉（关联客户档案），列表列为 customerUnitName
    aliases: { customerId: 'customerUnitName' },
    // 分配状态只属于线索分配页；审核状态只属于爬虫线索审核页，不作为主线索列表候选列
    excludeCodesByList: {
      'clue/clue_list/list_column': ['assignStatus', 'auditStatus']
    },
    entity: ['clue.ts', 'Clue'],
    viewDirs: ['clue'],
    composites: {
      // 溯源实体（合同到期→合同 / 未中标→招投标）：编排一个字段，数据三键
      sourceRef: ['sourceRefId', 'sourceRefName', 'sourceRefCode'],
      // 转化结果：编排「转化状态」，由完成标记与审批状态派生，不直接展示 converted 布尔值
      convertStatus: ['converted', 'convertApprovalStatus'],
      // 关联商机（已转商机的线索）：编排一个字段，数据三键——主键供跳转、编号与名称拼展示文本
      convertedOpportunity: [
        'convertedOpportunityId',
        'convertedOpportunityCode',
        'convertedOpportunityName'
      ],
      // 编排的是 source（线索来源），#detail:source 插槽按 sourceType 枚举取文案，一个编排字段读两键
      source: ['source', 'sourceType']
    },
    renderExempt: {
      id: '主键，展示已统一走 code 业务编号',
      creatorId: '录入人主键，展示走 creatorName',
      ownerId: '负责人主键，展示走 ownerName',
      convertSubmittable: '派生权限标记：当前查看人能否提交转商机审批，仅控制按钮可用性',
      readOnlyAccess:
        '详情接口派生：当前用户仅凭线索分配查看范围可看时为 true，用于隐藏编辑、添加跟进、转商机、作废按钮'
    }
  },
  {
    label: '客户',
    detail: 'customer/customer_detail/basic_info',
    // CustomerDetailDrawer.vue #append
    // parentCode：上级客户业务编号，与编排区的上级客户成对，mock 按 parentId 反查派生。
    // 同 code 一样是只读派生值故不进编排（basic_info 位置与 CustomerInfoEdit 编辑表单共用）
    detailExtra: ['code', 'createTime', 'updateTime', 'parentCode'],
    lists: ['customer/customer_list/list_column'],
    // assignees → assigneesText：表单绑 {type,id} 数组，列表/详情显示派生文本
    aliases: {
      departmentId: 'departmentName',
      ownerId: 'ownerName',
      parentId: 'parentName',
      assignees: 'assigneesText',
      deliveryOwnerIds: 'deliveryOwnerNames'
    },
    entity: ['customer.ts', 'Customer'],
    viewDirs: ['customer', 'customer-panorama'],
    composites: {
      // 地区：编排一个省市级联字段，数据侧拆两键
      region: ['province', 'city']
    },
    renderExempt: {
      id: '主键，展示已统一走 code 业务编号',
      hasContract: '内部派生标记：是否已有合同，控制操作按钮可用性',
      children: '下级客户树形子节点数组，由关联列表位置独立编排',
      level: '客户层级深度，仅用于树形列表判断是否显示下级图标，非展示字段',
      pendingChange: '派生标记，参与审批状态列的展示'
    }
  },
  {
    label: '合同',
    detail: 'contract/contract_detail/basic_info',
    // ContractDetail.vue #append
    // customerCode/signSubjectCode/biddingCode：关联实体业务编号，与名称字段成对展示，
    // 由 mock 按关联 id 反查派生。同 code 一样是只读派生值故走 #append 不进编排——
    // 编排位置与编辑表单共用，加进去会在表单里多出不可编辑却可见的字段
    detailExtra: [
      'code',
      'createTime',
      'updateTime',
      'customerCode',
      'signSubjectCode',
      'biddingCode'
    ],
    lists: ['contract/contract_list/list_column'],
    aliases: {
      customerId: 'customerName',
      signSubjectId: 'signSubjectName',
      // 多选部门：表单绑 id 数组，列表/导出展示名称数组
      deliveryDeptIds: 'deliveryDeptNames',
      // 市场人员：表单绑用户 id，列表/导出展示姓名
      marketUserId: 'marketUserName',
      // 归档人：表单绑用户 id，列表/导出展示姓名
      archivistId: 'archivistName'
    },
    // dateRange 为表单日期区间控件（数据层是 effectiveDate/expiryDate 两列，
    // 列表已分别成列）；biddingId 无 biddingName 列可替，补出来是裸外键
    excludeCodes: ['dateRange', 'biddingId'],
    entity: ['contract.ts', 'Contract'],
    viewDirs: ['contract', 'contract-panorama'],
    composites: {
      // 表单日期区间控件（#field:dateRange 插槽），提交时拆成开始/结束两个日期键（签约日期已独立成字段）；
      // 详情同格附顺延审批回写的顺延到期日期
      dateRange: ['effectiveDate', 'expiryDate', 'extendedExpiryDate'],
      // 预估毛利率：页面 computed 由金额/毛利算出的只读展示值，无同名数据键
      grossProfitRate: ['amount', 'grossProfit'],
      // 编排 biddingId，#detail:biddingId 插槽显示 entity.biddingName，一个编排字段读两键
      biddingId: ['biddingId', 'biddingName'],
      // 同上：编排 businessUnitId，#detail:businessUnitId 插槽与导出 formatter 读 businessUnitName
      businessUnitId: ['businessUnitId', 'businessUnitName'],
      // 上级合同：表单绑 id，详情插槽显示名称+编号（读取时按 parentId 反查派生）
      parentId: ['parentId', 'parentName', 'parentCode'],
      // 经办部门多选：表单绑 id 数组，详情插槽显示名称数组
      handlerDeptIds: ['handlerDeptIds', 'handlerDeptNames'],
      // 市场人员部门：选人时随用户带出，展示名称、提交时连同 id 一起落库
      marketDeptName: ['marketDeptId', 'marketDeptName'],
      // 合同总金额：上级合同详情同格展示「含增补合计」（自身+审批通过的下级增补，读取时派生）
      amount: ['amount', 'totalWithSupplement'],
      // 合同状态：作废/终止审批中不改状态，只挂在审标记，同格展示
      status: ['status', 'pendingAction']
    },
    renderExempt: {
      id: '主键，展示已统一走 code 业务编号',
      ownerId: '负责人主键，展示走 ownerName',
      parentId: '上级合同主键，展示走上级合同名称',
      archiveStatus: '归档流转内部状态，归档模块独立编排',
      viewOnly:
        '详情/列表接口派生：当前用户仅凭归档人身份可看时为 true，用于隐藏编辑、作废、终止等写操作入口',
      paymentAccount: '收款账户，暂未在任何页面展示',
      clueGenerated: '内部幂等标记：到期线索是否已生成',
      generatedClueId: '内部回指：已生成的到期线索主键',
      handlerDeptNames: '经办部门名称数组，由 handlerDeptIds 复合覆盖（列表未单独成列）',
      voidReason: '作废原因，作废抽屉独立编排（contract_void），详情不展示',
      voidReasonDesc: '作废原因说明，作废抽屉独立编排（contract_void），详情不展示',
      terminateReason: '终止原因，终止抽屉独立编排（contract_terminate），详情不展示',
      deliveryInfo: '交付信息嵌套对象，其字段随 deliveryCategory 变化，由合同表单交付区块独立渲染'
    }
  },
  {
    label: '招投标',
    detail: 'bidding/bidding_detail/basic_info',
    // BiddingDetail.vue basic_info 段 #append 的无条件项（废标/流标原因带 v-if，不登记；
    // 项目编号已进编排，不在此列）
    detailExtra: ['createType', 'createMode', 'createTime', 'updateTime'],
    lists: ['bidding/bidding_list/list_column'],
    // originalContractId 的名称侧是 originalContractName（列表列/导出取它，落快照非反查），
    // 表单侧绑 id、展示侧绑名称，与 biddingOwnerId/ownerName 同形态
    // （投标负责人编码 biddingOwnerId 的数据键仍是 ownerId，别名按编排编码匹配）
    aliases: {
      biddingOwnerId: 'ownerName',
      deliveryOwnerId: 'deliveryOwnerName',
      originalContractId: 'originalContractName',
      // 所属客户：表单绑 id、列表列绑名称（名称读取时按客户档案派生）
      customerId: 'customerName'
    },
    // contractId 无 contractName/contractCode 列可替（bidding 数据只存裸 id）
    excludeCodes: ['contractId'],
    entity: ['bidding.ts', 'Bidding'],
    viewDirs: ['bidding'],
    composites: {
      // 编排「结果说明」绑 resultRemark，取值优先 openResult.remark，回落 resultRemark
      resultRemark: ['resultRemark', 'openResult'],
      // 编排「合同名称」绑 winContractId，详情插槽显示 winContractName、点击用 id 跳转，
      // 一个编排字段读两键。走 composites 而非 aliases：aliases 要求名称侧有列表列，
      // 而中标合同只编排在详情（列表列不做，见 fieldPlacements.ts 注释）。
      // 一个项目可关联多份收入合同：插槽按 winContracts 逐份列出名称链接
      winContractId: ['winContractId', 'winContractName', 'winContracts']
    },
    renderExempt: {
      id: '主键，展示已统一走 code 业务编号',
      openResults:
        '开标结果条目数组（一项目可多条），详情页逐条渲染 ResultItemDetail，各条字段走「开标结果」编排',
      costEstimations: '成本测算版本子表，由招投标详情 cost_estimation_column 位置独立编排',
      failReason: '废标/流标原因，带 v-if（isFailStatus）条件展示，引擎无条件渲染能力',
      opportunityId: '来源商机主键，展示走只读区块的商机名称',
      merged: '内部标记：招投标项目是否已合并',
      announcementId: '招标公告主键，暂未在任何页面展示',
      voided:
        '作废标记（布尔），只用于把项目状态列显示为「项目作废」与收起写入入口，展示走项目状态（approvalStatus）列',
      resultVoidStatus:
        '开标结果作废审批状态，读取时按作废申请派生，只控制结果区块头的按钮切换（审批中收起编辑），不是可配置的展示字段',
      resultVoidReason: '开标结果作废申请原因，仅传给作废审批弹窗展示',
      resultSubmitApplications:
        '新增开标结果审批申请快照列表，由详情页映射为待审批结果卡片逐条展示，不是可独立配置的业务字段',
      handlerOnlyAccess:
        '仅详情接口返回的访问方式标记（凭质疑审核人/改进措施负责人身份查看），只用于详情页收起基本信息以外的区块，不是展示字段'
    }
  },
  {
    label: '拜访',
    detail: 'customer/visit_record/visit_basic',
    // VisitDetailDrawer.vue #append
    // customerCode：客户业务编号，与编排区的客户名称成对，mock 按 customerId 反查派生。
    // 同 code 一样是只读派生值故不进编排（visit_basic 位置与 VisitInfoEdit 编辑表单共用）
    detailExtra: ['code', 'createTime', 'updateTime', 'attachments', 'customerCode', 'visibility'],
    lists: ['customer/visit_record/list_column'],
    // 拜访数据存的是 applicantDept（部门名），无 applicantDeptId 键
    aliases: { customerId: 'customerName', applicantDeptId: 'applicantDept' },
    entity: ['visit.ts', 'Visit'],
    // 位置挂 customer 菜单下，但页面实体在独立的 src/views/visit
    viewDirs: ['visit'],
    renderExempt: {
      id: '主键，展示已统一走 code 业务编号',
      canChangeVisibility: '当前用户的操作权限，用于控制详情按钮',
      canEdit: '当前用户能否编辑/删除拜访、布置/废弃待办，用于控制操作按钮'
    }
  },
  {
    label: '标书材料',
    detail: 'bidding/bidding_material/material_detail',
    detailExtra: [],
    // 宿主 MaterialListPanel/AuditTab/RecycleBinTab 三个页签均无「字段配置」按钮
    lists: [],
    guardOnlyLists: [
      'bidding/bidding_material/material_list_column',
      'bidding/bidding_material/material_audit_column',
      'bidding/bidding_material/recycle_bin_column'
    ],
    entity: ['biddingMaterial.ts', 'BiddingMaterial'],
    viewDirs: ['bidding/material'],
    renderExempt: {
      id: '主键，仅作审核/删除等接口入参，展示已统一走 materialCode 业务编号',
      uploaderId:
        '上传人的人员档案编号，仅供审核页签判断「是否上传人本人」（撤回/重新提交权限），不展示；展示走已编排的上传人姓名 uploader',
      attachments:
        '附件对象数组（fileName 等），由详情抽屉的附件清单区块逐个渲染下载/预览，非可编排的文本字段'
    }
  },
  {
    label: '企业资信',
    detail: 'bidding/bidding_credit/credit_basic_detail',
    detailExtra: [],
    // 宿主 credit/components/BasicInfoTab.vue 无「字段配置」按钮
    lists: [],
    guardOnlyLists: ['bidding/bidding_credit/basic_list_column'],
    entity: ['enterpriseCredit.ts', 'CreditBasic'],
    viewDirs: ['bidding/credit'],
    renderExempt: {
      id: '主键',
      branches: '分支机构子表，由 credit_basic_branch_column 位置独立编排',
      finances: '财务数据子表，由财务页签独立编排'
    }
  },
  {
    label: '合同归档',
    detail: 'contract/contract_archive/archive_basic',
    detailExtra: [],
    lists: ['contract/contract_archive/list_column'],
    entity: ['contractFlow.ts', 'ArchiveRecord'],
    viewDirs: ['contract/archive'],
    renderExempt: {
      id: '主键',
      contractId: '合同主键，展示走 contractName/contractCode',
      archivistId: '归档人编号，展示走 archivistName',
      applicant: '申请人，仅用于操作日志，不作为列表或表单字段'
    }
  },
  {
    label: '立项分配',
    detail: 'bidding/bidding_assign/assign_basic',
    detailExtra: [],
    lists: ['bidding/bidding_assign/list_column'],
    // 数据行是商机（getBiddingAssignList 分页返回 PageData<Opportunity>，list 行即已转招投标待指定负责人的商机），
    // 不是招投标项目——BiddingAssignRecord 只是分配历史记录，非列表行契约。
    // 不设 viewDirs——页面在 bidding/assign-owner 下，渲染证据归招投标池，避免重复判定
    entity: ['opportunity.ts', 'Opportunity'],
    // 同商机池：导出列 businessRegions 是 formatRegionsText() 派生，无同名数据键
    composites: { businessRegions: ['supportFields', 'compactFields'] }
  },
  {
    label: '投标费用',
    // 费用录入表单（该实体无只读详情页，表单即字段全集来源）
    detail: 'bidding/bidding_fee/fee_form',
    // FeeForm 账号清单之下的备注/附件：走独立位置 fee_extra 编排（不在主位置 fee_form 内）
    detailExtra: ['remark', 'attachments'],
    lists: ['bidding/bidding_fee/fee_list_column'],
    // 申请部门：表单绑部门 id，列表展示反查名称
    aliases: { biddingId: 'biddingName', applyDeptId: 'applyDeptName' },
    // 附件为对象数组，列表补不出可读列
    excludeCodes: ['attachments'],
    entity: ['biddingFee.ts', 'BiddingFee'],
    viewDirs: ['bidding/fee'],
    composites: {
      // 退款信息：编排「退款」，数据侧日期/金额/凭证同组渲染
      refund: ['refundDate', 'refundAmount', 'refundVoucher'],
      // 申请金额 = 账号清单金额合计：账号清单是 FeeForm 内固定子表（FeeAccountTable），
      // 列表侧由「收款账户」拼帐户名展示
      amount: ['accounts'],
      // 关联费用ID：列表插槽按 relatedFees 逐个渲染可点击编号，relatedFeeCodes 为其文本形态（导出）
      relatedFeeCodes: ['relatedFees']
    },
    renderExempt: {
      id: '主键',
      contractId: '合同主键，展示走 contractName',
      biddingResult: '关联项目投标结果（读取时反查），仅供操作菜单判断是否中标，不展示',
      payDate: '仅在转项目成本固定抽屉中录入，按结算方式显示为出款日期或出款期限，不参与编排',
      sourceFeeId: '源费用主键（拆分关系唯一真相），仅作详情跳转入参',
      sourceFeeCode: '源费用编号，详情「来源费用」区块固定渲染，列表走关联费用ID',
      sourceFeeType: '源费用类型，详情「来源费用」区块固定渲染',
      splitFees: '拆出费用子表，详情「拆分记录」区块逐行渲染，非可编排的文本字段',
      contractCode:
        '关联合同业务编号，与 contractName 成对，仅在导出固定列出现（列表无关联合同列）',
      overdueDays:
        '超期天数（读取时派生），仅供操作菜单判断「超期反馈」可点与超期反馈抽屉顶部固定回显',
      overdueFeedbackCount: '超期反馈条数（读取时派生），仅供操作菜单判断已有反馈时仍可打开查看',
      overdueFeedbackPending:
        '有超期反馈在审批中（读取时派生），仅供超期反馈抽屉在记录加载前禁用提交',
      overdueFeedbackSubmittable:
        '当前查看人能否提交超期反馈（读取时派生，申请人本人或超管），仅供超期反馈抽屉控制提交入口',
      applicantId:
        '申请人的人员档案编号，仅作筛选条件（发起人精确匹配）与保证金超期报表按人过滤，展示走已编排的申请人姓名 applicant'
    }
  },
  {
    label: '标书审核',
    // 审核列表列即该实体的字段全集来源（无只读详情页，审核抽屉只承载审核人填写的 6 个字段）
    detail: 'bidding/bidding_doc_review/review_list_column',
    detailExtra: [],
    lists: ['bidding/bidding_doc_review/review_list_column'],
    entity: ['bidDocument.ts', 'BidDocReview'],
    viewDirs: ['bidding/doc-review'],
    renderExempt: {
      id: '主键，仅作审核/撤回等接口入参',
      biddingId: '所属招投标项目主键，仅作操作日志 entityId 入参，展示走 biddingName',
      makingId: '关联标书制作主键，仅作服务端反查派生审核状态用，页面不展示',
      reviewFlow: '审核节点子表，由审核抽屉的「审核流程」区块逐行渲染，非可编排的文本字段',
      attachments: '审核附件对象数组，由附件清单区块渲染下载/预览，非可编排的文本字段',
      currentReviewerId:
        '当前节点审核人主键，仅供「待本人审核」按登录人匹配与操作列权限判定，展示走 currentReviewer',
      isLatestRound:
        '本行是否为所属标书最新一轮的派生布尔，仅用于判定操作列「重新发起」是否可见，不作为展示列',
      withdrawAllowed:
        '当前登录人能否撤回的派生布尔（服务端按会话派生），仅用于判定「撤回审核」入口是否可见，不作为展示列',
      applicantId:
        '申请人的人员档案编号，仅作筛选条件（申请人精确匹配）入参，展示走已编排的申请人姓名 applicant'
    }
  },
  {
    label: '招投标立项审批',
    // 审批列表列即该实体字段全集来源（无独立详情页，审批抽屉展示项目详情 + 节点时间轴）
    detail: 'bidding/bidding_init_approval/approval_list_column',
    detailExtra: [],
    lists: ['bidding/bidding_init_approval/approval_list_column'],
    entity: ['biddingInitApproval.ts', 'BiddingInitApproval'],
    viewDirs: ['bidding/init-approval'],
    renderExempt: {
      id: '审批单主键，仅作审批处理接口入参',
      biddingId: '所属招投标项目主键，仅作打开项目详情与操作日志 entityId 入参，展示走 biddingName',
      currentApproverId:
        '当前节点审批人主键，仅供「待本人审批」按登录人匹配与操作列权限判定，展示走 currentApprover',
      nodes: '审批节点子表，由审批抽屉的节点时间轴逐行渲染，非可编排的文本字段',
      submitterId:
        '提交人的人员档案编号，仅作筛选条件（提交人精确匹配）入参，展示走已编排的提交人姓名 submitter'
    }
  },
  {
    label: '无合同报备审批',
    detail: 'contract/contract_blank_draft_approval/apply_form',
    // 审批处理元数据由详情页固定展示，不属于发起申请表单字段
    detailExtra: ['handlerName', 'approveComment', 'handleTime'],
    lists: ['contract/contract_blank_draft_approval/list_column'],
    // 同上：apply_form 17 字段全被 list_column 的 21 列覆盖，当前候选列为 0
    entity: ['blankDraftApproval.ts', 'BlankDraftApproval'],
    viewDirs: ['contract/blank-draft-approval'],
    renderExempt: { id: '主键，展示已统一走 code 业务编号' }
  }
]

/** 拼接位置键 */
export function toPlacementKey(menu: string, subPage: string, subModule: string): PlacementKey {
  return `${menu}/${subPage}/${subModule}`
}

/**
 * 反查某列表位置所属的字段池。
 * DynamicTable 用它判断本表是否需要补齐候选列；未登记的位置返回 undefined（不补齐，行为不变）。
 */
export function findPoolByList(key: PlacementKey): FieldPoolMeta | undefined {
  return FIELD_POOLS.find((p) => p.lists.includes(key))
}

/**
 * 某列表位置的候选字段来源位置：池内除自己以外的全部位置（详情 + 兄弟列表）。
 * 顺序上兄弟列表优先、详情兜底——兄弟列表的 column 节点自带列宽/对齐/格式，
 * 直接复用即得到与其它列表一致的列；详情的 field 节点只能合成纯文本列。
 */
export function poolSourcesFor(key: PlacementKey): PlacementKey[] {
  const pool = findPoolByList(key)
  if (!pool) return []
  return [...pool.lists.filter((l) => l !== key), pool.detail]
}

/**
 * 某列表位置不参与候选补齐的 dictCode 集合：显式排除项 + 全部别名的 id 侧。
 * 别名的 name 侧照常参与——它本就是列表该展示的那一列。
 */
export function excludedCodesFor(key: PlacementKey): Set<string> {
  const pool = findPoolByList(key)
  if (!pool) return new Set()
  return new Set([
    ...(pool.excludeCodes || []),
    ...(pool.excludeCodesByList?.[key] || []),
    ...Object.keys(pool.aliases || {})
  ])
}

/** 某池的全部位置（详情 + 补列列表 + 仅守卫列表），供标签一致性守卫遍历 */
export function allPositionsOf(pool: FieldPoolMeta): PlacementKey[] {
  return [pool.detail, ...pool.lists, ...(pool.guardOnlyLists || [])]
}

/**
 * 某池「已被编排覆盖」的数据键全集：编排的 dictCode + 复合字段展开的各数据键 +
 * 别名两侧 + 详情硬编码项 + 显式排除项。
 *
 * 供守卫 10/11 判定「这个数据键是否已有编排承载」。传入 configuredCodes 是因为
 * 编排记录的读取在守卫侧（本模块不 import mock，保持配置层零数据依赖）。
 */
export function coveredKeysOf(pool: FieldPoolMeta, configuredCodes: Iterable<string>): Set<string> {
  const covered = new Set<string>(configuredCodes)
  for (const c of pool.detailExtra || []) covered.add(c)
  for (const c of pool.excludeCodes || []) covered.add(c)
  // 别名两侧互相视为覆盖（配了 name 侧即认为 id 侧有承载，反之亦然）
  for (const [idSide, nameSide] of Object.entries(pool.aliases || {})) {
    if (covered.has(nameSide)) covered.add(idSide)
    if (covered.has(idSide)) covered.add(nameSide)
  }
  // 复合字段：编排了左侧的 dictCode，右侧各数据键都算被承载
  for (const [code, keys] of Object.entries(pool.composites || {})) {
    if (covered.has(code)) for (const k of keys) covered.add(k)
  }
  return covered
}
