// @ts-nocheck
import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'
import { fileURLToPath } from 'node:url'

test('客户和拜访 Mock 覆盖筛选维度并保持业务关联', async () => {
  const vite = await createServer({
    configFile: false,
    define: { __APP_VERSION__: JSON.stringify('test') },
    plugins: [
      {
        name: 'data-only-http',
        enforce: 'pre',
        resolveId(id) {
          if (/^(?:@|.*\/src)\/utils\/http(?:\/index(?:\.ts)?)?$/.test(id.replaceAll('\\', '/')))
            return '\0test-http'
        },
        load(id) {
          if (id === '\0test-http' || /\/utils\/http\/index\.ts$/.test(id))
            return 'export default {}'
        }
      }
    ],
    optimizeDeps: { noDiscovery: true, include: [] },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('../', import.meta.url)),
        '@imgs': fileURLToPath(new URL('../assets/img', import.meta.url))
      }
    },
    server: { middlewareMode: true },
    appType: 'custom'
  })
  const microtasks: VoidFunction[] = []
  const enqueue = globalThis.queueMicrotask
  globalThis.queueMicrotask = (callback) => microtasks.push(callback)
  try {
    await vite.ssrLoadModule('/src/mock/index.ts')
  } finally {
    globalThis.queueMicrotask = enqueue
  }
  try {
    microtasks.forEach((callback) => callback())
    const { getVisitListMock } = await vite.ssrLoadModule('/src/mock/visit.ts')
    const { getCustomerListMock } = await vite.ssrLoadModule('/src/mock/customer.ts')
    const { mockClues, getClueCrawlerAuditListMock } = await vite.ssrLoadModule('/src/mock/clue.ts')
    const { getOpportunityRowsForMockAudit } = await vite.ssrLoadModule('/src/mock/opportunity.ts')
    const { getBiddingRowsForMockAudit, getBiddingListMock } =
      await vite.ssrLoadModule('/src/mock/bidding.ts')
    const { STATUS_OPTIONS } = await vite.ssrLoadModule('/src/views/bidding/list/constants.ts')
    const { getContractListMock } = await vite.ssrLoadModule('/src/mock/contract.ts')
    const { CONTRACT_TYPES, CONTRACT_STATUSES } = await vite.ssrLoadModule(
      '/src/config/contractRules.ts'
    )
    const { getFeeListMock } = await vite.ssrLoadModule('/src/mock/biddingFee.ts')
    const { FEE_TYPE_OPTIONS, FEE_APPLY_STATUS_OPTIONS, FEE_PAYOUT_STATUS_OPTIONS } =
      await vite.ssrLoadModule('/src/api/biddingFee.ts')
    const { getRenewalListMock } = await vite.ssrLoadModule('/src/mock/contractFlow.ts')
    const { listApprovalCenterMock } = await vite.ssrLoadModule('/src/mock/approvalCenter/index.ts')
    const { getReminderListMock } = await vite.ssrLoadModule('/src/mock/reminder.ts')
    const { getKeyPersonListMock } = await vite.ssrLoadModule('/src/mock/customerKeyPerson.ts')
    const {
      CATEGORY_OPTIONS: KEY_PERSON_CATEGORIES,
      TITLE_OPTIONS: KEY_PERSON_TITLES,
      ATTITUDE_OPTIONS: KEY_PERSON_ATTITUDES,
      KEY_PERSON_STATUS_OPTIONS
    } = await vite.ssrLoadModule('/src/api/customerKeyPerson.ts')
    const { SOURCE_FILTER_OPTIONS, STAGE_OPTIONS } =
      await vite.ssrLoadModule('/src/api/opportunity.ts')
    const customers = getCustomerListMock({ page: 1, pageSize: 9999 }).list
    const approvalRows = ['pending', 'handled', 'initiated'].flatMap(
      (view) => listApprovalCenterMock({ view, operatorId: 1, size: 1000 }).records
    )
    const pendingApprovalRows = listApprovalCenterMock({
      view: 'pending',
      operatorId: 1,
      size: 1000
    }).records
    const uniqueApprovalRows = [
      ...new Map(approvalRows.map((task) => [`${task.sourceType}:${task.sourceId}`, task])).values()
    ]
    const pendingReminders = getReminderListMock({ status: 1 })
    const completedReminders = getReminderListMock({ status: 2 })
    const ignoredReminders = getReminderListMock({ status: 3 })
    const voidedReminders = getReminderListMock({ status: 4 })
    const allReminders = [
      ...pendingReminders,
      ...completedReminders,
      ...ignoredReminders,
      ...voidedReminders
    ]
    for (const [sourceType, typeName] of [
      ['customer', '客户'],
      ['keyPerson', '关键人'],
      ['businessUnit', '经营单元'],
      ['clueConvert', '线索转商机'],
      ['opportunityCreate', '重复商机创建'],
      ['opportunityConvert', '商机转招投标'],
      ['contract', '合同审批'],
      ['contractChange', '合同变更'],
      ['biddingInit', '立项审批'],
      ['biddingCost', '成本测算审批'],
      ['bidDocReview', '标书审核'],
      ['blankDraft', '无合同报备'],
      ['biddingFee', '投标费用'],
      ['biddingResultSubmit', '开标结果'],
      ['biddingVoid', '作废审批'],
      ['materialAudit', '材料上传审核'],
      ['materialBorrow', '借阅申请']
    ]) {
      assert.ok(
        uniqueApprovalRows.filter((task) => task.sourceType === sourceType).length >= 10,
        `工作台审批类型 ${typeName} 至少 10 条`
      )
    }
    for (const [sourceType, typeName] of [
      ['clueConvert', '线索转商机'],
      ['opportunityConvert', '商机转招投标'],
      ['materialBorrow', '证照借阅']
    ]) {
      assert.ok(
        pendingApprovalRows.filter((task) => task.sourceType === sourceType).length >= 10,
        `工作台待审批列表中的 ${typeName} 至少 10 条`
      )
    }
    for (const status of ['待审批', '已通过', '已驳回', '已撤回']) {
      assert.ok(
        uniqueApprovalRows.filter((task) => task.status === status).length >= 10,
        `工作台审批状态 ${status} 至少 10 条`
      )
    }
    for (const [status, rows] of [
      [1, pendingReminders],
      [2, completedReminders],
      [3, ignoredReminders],
      [4, voidedReminders]
    ]) {
      assert.ok(rows.length >= 10, `工作台待办状态 ${status} 至少 10 条`)
    }
    for (const type of [
      '二次分配',
      '到期预警',
      '质疑回复',
      '跟进提醒',
      '改进措施',
      '拜访待办',
      '费用处理'
    ]) {
      assert.ok(
        allReminders.filter((todo) => todo.type === type).length >= 10,
        `工作台待办类型 ${type} 至少 10 条`
      )
    }
    assert.equal(allReminders.some((todo) => todo.type === '合同归档'), false)
    const keyPersons = customers.flatMap((customer) =>
      getKeyPersonListMock({ customerId: customer.id })
    )
    for (const category of KEY_PERSON_CATEGORIES) {
      assert.ok(
        keyPersons.filter((person) => person.category === category).length >= 10,
        `客户关键人类别 ${category} 至少 10 条`
      )
    }
    for (const title of KEY_PERSON_TITLES) {
      assert.ok(
        keyPersons.filter((person) => person.title === title).length >= 10,
        `客户关键人职级 ${title} 至少 10 条`
      )
    }
    for (const attitude of KEY_PERSON_ATTITUDES) {
      assert.ok(
        keyPersons.filter((person) => person.attitude === attitude).length >= 10,
        `客户关键人认可度 ${attitude} 至少 10 条`
      )
    }
    for (const { value: status } of KEY_PERSON_STATUS_OPTIONS) {
      assert.ok(
        keyPersons.filter((person) => person.status === status).length >= 10,
        `客户关键人状态 ${status} 至少 10 条`
      )
    }
    assert.ok(
      keyPersons.every((person) => customers.some((customer) => customer.id === person.customerId)),
      '客户关键人均关联有效客户'
    )
    for (const source of [1, 2, 3, 4, 5, 6, 7, 8]) {
      assert.ok(
        customers.filter((customer) => customer.source === source).length >= 10,
        `客户来源 ${source} 至少 10 条`
      )
    }
    for (const status of [1, 2]) {
      assert.ok(
        customers.filter((customer) => customer.customerStatus === status).length >= 10,
        `客户状态 ${status} 至少 10 条`
      )
    }
    assert.equal(
      new Set(customers.map((customer) => customer.id)).size,
      customers.length,
      '客户 ID 唯一'
    )
    assert.equal(
      new Set(customers.map((customer) => customer.taxNumber)).size,
      customers.length,
      '客户税号唯一'
    )
    const incompleteCustomers = customers.filter((customer) =>
      [
        customer.name,
        customer.code,
        customer.customerCode,
        customer.taxNumber,
        customer.category,
        customer.customerType,
        customer.address,
        customer.industryLine,
        customer.ownerName,
        customer.customerGrade,
        customer.remark
      ].some((value) => !value)
    )
    assert.deepEqual(
      incompleteCustomers.map(({ id, name }) => ({ id, name })),
      [],
      '客户档案关键字段完整'
    )
    for (const sourceType of [1, 2, 3, 4]) {
      assert.ok(
        mockClues.filter((clue) => clue.sourceType === sourceType).length >= 10,
        `线索来源 ${sourceType} 至少 10 条`
      )
    }
    const crawlerAudits = getClueCrawlerAuditListMock({ page: 1, pageSize: 9999 }).list
    for (const status of [1, 2, 3]) {
      assert.ok(
        crawlerAudits.filter((clue) => clue.auditStatus === status).length >= 10,
        `爬虫线索审核状态 ${status} 至少 10 条`
      )
    }
    const opportunities = getOpportunityRowsForMockAudit()
    for (const { value: source } of SOURCE_FILTER_OPTIONS) {
      assert.ok(
        opportunities.filter((opportunity) => opportunity.source === source).length >= 10,
        `商机来源 ${source} 至少 10 条`
      )
    }
    for (const { value: stage } of STAGE_OPTIONS) {
      assert.ok(
        opportunities.filter((opportunity) => opportunity.stage === stage).length >= 10,
        `商机阶段 ${stage} 至少 10 条，实际 ${opportunities.filter((opportunity) => opportunity.stage === stage).length} 条`
      )
    }
    const biddingRows = getBiddingRowsForMockAudit()
    const biddingIds = new Set(biddingRows.map((bidding) => bidding.id))
    const contractRows = (
      await vite.ssrLoadModule('/src/mock/contract.ts')
    ).getContractRowsForMockAudit()
    const contractIds = new Set(contractRows.map((contract) => contract.id))
    for (const clue of mockClues) {
      if (clue.customerId != null) {
        assert.ok(
          customers.some((customer) => customer.id === clue.customerId),
          `线索#${clue.id} 客户关联有效`
        )
      }
      if (clue.sourceType === 3) {
        assert.ok(contractIds.has(clue.sourceRefId), `合同到期线索#${clue.id} 关联合同有效`)
      }
      if (clue.sourceType === 4) {
        assert.ok(biddingIds.has(clue.sourceRefId), `未中标线索#${clue.id} 关联招投标项目有效`)
      }
    }
    assert.ok(
      biddingRows.every((bidding) =>
        STATUS_OPTIONS.some((option) => option.value === bidding.status)
      ),
      '招投标项目状态均属于页面枚举'
    )
    for (const { value: status } of STATUS_OPTIONS) {
      assert.ok(
        biddingRows.filter((bidding) => bidding.status === status).length >= 10,
        `招投标状态 ${status} 至少 10 条`
      )
    }
    const visibleBiddings = getBiddingListMock({ page: 1, pageSize: 9999 }).list
    for (const { value: status } of STATUS_OPTIONS.filter(
      (option) => option.value !== '项目作废'
    )) {
      assert.ok(
        visibleBiddings.filter((bidding) => bidding.status === status).length >= 10,
        `招投标可见列表状态 ${status} 至少 10 条`
      )
    }
    const voidBiddings = getBiddingListMock({ status: '项目作废', page: 1, pageSize: 9999 }).list
    assert.ok(voidBiddings.length >= 10, '招投标可见列表项目作废至少 10 条')
    const contracts = getContractListMock({ page: 1, pageSize: 9999 }).list
    for (const contractType of CONTRACT_TYPES) {
      assert.ok(
        contracts.filter((contract) => contract.contractType === contractType).length >= 10,
        `合同类型 ${contractType} 至少 10 条`
      )
    }
    for (const status of CONTRACT_STATUSES) {
      assert.ok(
        contracts.filter((contract) => contract.status === status).length >= 10,
        `合同状态 ${status} 至少 10 条`
      )
    }
    for (const contract of contractRows) {
      if (contract.parentId != null) {
        assert.ok(contractIds.has(contract.parentId), `合同#${contract.id} 父合同有效`)
      }
      if (contract.renewSourceId != null) {
        assert.ok(contractIds.has(contract.renewSourceId), `合同#${contract.id} 续签来源有效`)
        const sourceContract = contractRows.find((item) => item.id === contract.renewSourceId)
        assert.equal(
          contract.customerId,
          sourceContract?.customerId,
          `合同#${contract.id} 续签客户一致`
        )
      }
    }
    const fees = getFeeListMock({ page: 1, pageSize: 9999 }).list
    for (const feeType of FEE_TYPE_OPTIONS) {
      assert.ok(
        fees.filter((fee) => fee.feeType === feeType).length >= 10,
        `投标费用类型 ${feeType} 至少 10 条`
      )
    }
    for (const status of FEE_APPLY_STATUS_OPTIONS) {
      assert.ok(
        fees.filter((fee) => fee.applyStatus === status).length >= 10,
        `费用申请状态 ${status} 至少 10 条`
      )
    }
    for (const status of FEE_PAYOUT_STATUS_OPTIONS) {
      assert.ok(
        fees.filter((fee) => fee.payoutStatus === status).length >= 10,
        `费用出款状态 ${status} 至少 10 条`
      )
    }
    for (const fee of fees) {
      assert.ok(biddingIds.has(fee.biddingId), `费用#${fee.id} 招投标项目有效`)
      if (fee.contractId != null) {
        const relatedContract = contractRows.find((contract) => contract.id === fee.contractId)
        assert.ok(relatedContract, `费用#${fee.id} 关联合同有效`)
        assert.equal(
          relatedContract?.biddingId,
          fee.biddingId,
          `费用#${fee.id} 合同与招投标项目一致`
        )
      }
    }
    const renewals = getRenewalListMock({ page: 1, pageSize: 9999 }).list
    for (const renewType of ['续签', '顺延']) {
      assert.ok(
        renewals.filter((renewal) => renewal.renewType === renewType).length >= 10,
        `合同变更类型 ${renewType} 至少 10 条`
      )
    }
    for (const status of ['审批中', '审批通过', '已驳回']) {
      assert.ok(
        renewals.filter((renewal) => renewal.status === status).length >= 10,
        `合同续签状态 ${status} 至少 10 条`
      )
    }
    const { auditMockRelations } = await vite.ssrLoadModule('/src/mock/mockRelationsAudit.ts')
    const relationAudit = auditMockRelations()
    assert.deepEqual(relationAudit.errors, [], '客户、商机、招投标、合同及组织关系完整')
    const { getChallengeListMock, getReviewListMock } = await vite.ssrLoadModule(
      '/src/mock/biddingReview.ts'
    )
    const challenges = getChallengeListMock({ page: 1, pageSize: 9999 }).list
    for (const status of ['待审核', '已回复', '已关闭']) {
      assert.ok(
        challenges.filter((challenge) => challenge.status === status).length >= 10,
        `开标质疑状态 ${status} 至少 10 条`
      )
    }
    assert.ok(
      challenges.every((challenge) => biddingIds.has(challenge.biddingId)),
      '每条质疑均关联有效招投标项目'
    )
    const reviews = getReviewListMock({ page: 1, pageSize: 9999 }).list
    for (const reviewType of ['中标复盘', '未中标复盘']) {
      assert.ok(
        reviews.filter((review) => review.reviewType === reviewType).length >= 10,
        `投标复盘类型 ${reviewType} 至少 10 条`
      )
    }
    assert.ok(
      reviews.every((review) => biddingIds.has(review.biddingId)),
      '每条复盘均关联有效招投标项目'
    )
    const { getMaterialListMock, getAuditListMock } = await vite.ssrLoadModule(
      '/src/mock/biddingMaterial.ts'
    )
    const materials = getMaterialListMock({ page: 1, pageSize: 9999 }).list
    for (const categoryId of [1, 2, 3, 4, 5, 6]) {
      assert.ok(
        materials.filter((material) => material.categoryId === categoryId).length >= 10,
        `标书材料分类 ${categoryId} 至少 10 条`
      )
    }
    const audits = getAuditListMock({ page: 1, pageSize: 9999 }).list
    for (const auditStatus of ['待审核', '已通过', '已驳回']) {
      assert.ok(
        audits.filter((material) => material.auditStatus === auditStatus).length >= 10,
        `材料审核状态 ${auditStatus} 至少 10 条`
      )
    }
    const result = getVisitListMock({ page: 1, pageSize: 999 })
    const visits = result.list || result
    for (const method of ['上门拜访', '电话拜访', '视频会议', '展会活动', '其他']) {
      assert.ok(
        visits.filter((visit) => visit.visitMethod === method).length >= 10,
        `拜访方式 ${method} 至少 10 条`
      )
    }
    for (const level of ['决策层', '管理层', '执行层']) {
      assert.ok(
        visits.filter((visit) => visit.jobLevel === level).length >= 10,
        `职务层级 ${level} 至少 10 条`
      )
    }
    assert.ok(
      visits.every(
        (visit) =>
          visit.customerId &&
          visit.customerName &&
          visit.applicant &&
          visit.applicantDept &&
          visit.visitDate &&
          visit.communication
      ),
      '拜访业务字段完整'
    )
  } finally {
    await vite.close()
  }
})
