import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'
import type { ApprovalHistoryStep, ApprovalTask } from '@/api/approvalCenter'
import { todayDate } from '../../utils/dataprocess/format'

function installStorage() {
  const values = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, String(value)),
      removeItem: (key: string) => values.delete(key),
      clear: () => values.clear()
    }
  })
}

function createApprovalTestServer() {
  const deferred: Array<() => void> = []
  const globals = globalThis as typeof globalThis & { __approvalTestInit?: typeof deferred }
  globals.__approvalTestInit = deferred
  return createServer({
    configFile: './vite.config.ts',
    ssr: { noExternal: ['element-plus'] },
    plugins: [
      {
        name: 'approval-withdraw-test-request-source',
        enforce: 'pre',
        transform(code, id) {
          if (id.replaceAll('\\', '/').endsWith('/mock/opportunity.ts')) {
            return code.replaceAll('queueMicrotask(', 'globalThis.__approvalTestInit.push(')
          }
        },
        load(id) {
          if (id.replaceAll('\\', '/').endsWith('/utils/http/index.ts')) {
            return 'export default {};'
          }
        }
      }
    ],
    server: { middlewareMode: true },
    appType: 'custom'
  })
}

async function loadCenter() {
  installStorage()
  const vite = await createApprovalTestServer()
  await vite.ssrLoadModule('/src/mock/index.ts')
  ;(
    globalThis as typeof globalThis & { __approvalTestInit?: Array<() => void> }
  ).__approvalTestInit?.forEach((initialize) => initialize())
  return { vite, center: await vite.ssrLoadModule('/src/mock/approvalCenter/index.ts') }
}

/**
 * 以人员档案 personId 的身份执行 fn：服务端只认 mock 侧当前登录人、不采信请求里的 operatorId，
 * 故先真实切换登录人，执行完在 finally 里切回超管
 */
async function runAsPerson<T>(
  vite: Awaited<ReturnType<typeof createServer>>,
  personId: number,
  fn: () => T
) {
  const audit = await vite.ssrLoadModule('/src/mock/auditLog.ts')
  const org = await vite.ssrLoadModule('/src/mock/organization.ts')
  const name = org.getUserNameByIdMock(personId)
  assert.ok(name, `测试前提不成立：人员档案无编号 ${personId}`)
  audit.setAuditOperator(name, personId)
  try {
    return fn()
  } finally {
    audit.setAuditOperator('超级管理员', 1)
  }
}

test('申请人可以撤回仍在审批中的工作台审批，并阻止后续处理', async () => {
  installStorage()
  const vite = await createApprovalTestServer()
  try {
    await vite.ssrLoadModule('/src/mock/index.ts')
    ;(
      globalThis as typeof globalThis & { __approvalTestInit?: Array<() => void> }
    ).__approvalTestInit?.forEach((initialize) => initialize())
    const center = await vite.ssrLoadModule('/src/mock/approvalCenter/index.ts')
    const initiated = center.listApprovalCenterMock({
      view: 'initiated',
      operatorId: 1,
      size: 1000
    })
    const task = (initiated.records as ApprovalTask[]).find(
      (item) => item.status === '待审批' && item.applicantId === 1
    )
    assert.ok(task, '管理员应至少有一条仍在审批中的发起申请')

    assert.equal(
      center.withdrawApprovalCenterMock({
        sourceType: task.sourceType,
        sourceId: task.sourceId,
        operatorId: 1
      }),
      true
    )

    const after = (
      center.listApprovalCenterMock({ view: 'initiated', operatorId: 1, size: 1000 })
        .records as ApprovalTask[]
    ).find((item) => item.key === task.key)
    assert.equal(after?.status, '已撤回')
    const detail = center.getApprovalCenterDetailMock({
      sourceType: task.sourceType,
      sourceId: task.sourceId,
      operatorId: 1
    })
    assert.equal(detail.task.status, '已撤回')
    assert.equal((detail.history as ApprovalHistoryStep[]).at(-1)?.result, '撤回')
    assert.equal(detail.history.at(-1)?.operator, '超级管理员')
    assert.equal(
      (detail.history as ApprovalHistoryStep[]).some((step) => step.result === '待处理'),
      false
    )
    assert.equal(
      (
        center.listApprovalCenterMock({ view: 'pending', operatorId: 1, size: 1000 })
          .records as ApprovalTask[]
      ).some((item) => item.key === task.key),
      false
    )
    assert.throws(
      () =>
        center.handleApprovalCenterMock({
          sourceType: task.sourceType,
          sourceId: task.sourceId,
          action: 'approve',
          operatorId: 1
        }),
      /已撤回/
    )
  } finally {
    await vite.close()
  }
})

test('撤回会同步结束商机转招投标业务申请', async () => {
  const { vite, center } = await loadCenter()
  try {
    const { listOpportunityConvertRequests, getOpportunityConvertTargetMock } =
      (await vite.ssrLoadModule(
        '/src/mock/opportunityConvertApproval.ts'
      )) as typeof import('../opportunityConvertApproval')
    const request = listOpportunityConvertRequests().find(
      (item) => item.status === '审批中' && item.submitterId != null
    )
    assert.ok(request, '应有一条可定位申请人的商机转招投标申请')

    await runAsPerson(vite, Number(request.submitterId), () =>
      center.withdrawApprovalCenterMock({
        sourceType: 'opportunityConvert',
        sourceId: request.id,
        operatorId: request.submitterId
      })
    )

    assert.equal(
      listOpportunityConvertRequests().find((item) => item.id === request.id)?.status,
      '已撤回'
    )
    assert.equal(
      getOpportunityConvertTargetMock(request.opportunityId)?.convertApprovalStatus,
      '已撤回'
    )
  } finally {
    await vite.close()
  }
})

test('撤回只允许申请人本人且不允许结束态重复撤回', async () => {
  installStorage()
  const vite = await createApprovalTestServer()
  try {
    await vite.ssrLoadModule('/src/mock/index.ts')
    ;(
      globalThis as typeof globalThis & { __approvalTestInit?: Array<() => void> }
    ).__approvalTestInit?.forEach((initialize) => initialize())
    const center = await vite.ssrLoadModule('/src/mock/approvalCenter/index.ts')
    const initiated = center.listApprovalCenterMock({
      view: 'initiated',
      operatorId: 1,
      size: 1000
    })
    const records = initiated.records as ApprovalTask[]
    // 非申请人取审批人李四（档案编号 3）：他看得到这张单（在他的待我审批里），撤回才会走到「本人」校验；
    // 看不到的人只会得到「审批单不存在」，测不到本人守卫
    const approverVisible = await runAsPerson(vite, 3, () =>
      (
        center.listApprovalCenterMock({ view: 'pending', size: 1000 }).records as ApprovalTask[]
      ).map((item) => item.key)
    )
    const task = records.find(
      (item) =>
        item.status === '待审批' && item.applicantId === 1 && approverVisible.includes(item.key)
    )
    assert.ok(task, '应有一条超管发起、李四可见的在途审批')
    const completed = records.find((item) => item.status === '已驳回' && item.applicantId === 1)
    assert.ok(completed, '管理员应至少有一条已结束的发起申请')
    assert.throws(
      () =>
        center.withdrawApprovalCenterMock({
          sourceType: completed.sourceType,
          sourceId: completed.sourceId,
          operatorId: 1
        }),
      /仅审批中的申请可撤回/
    )
    await runAsPerson(vite, 3, () =>
      assert.throws(
        () =>
          center.withdrawApprovalCenterMock({
            sourceType: task.sourceType,
            sourceId: task.sourceId,
            operatorId: 3
          }),
        /申请人本人/
      )
    )
    center.withdrawApprovalCenterMock({
      sourceType: task.sourceType,
      sourceId: task.sourceId,
      operatorId: 1
    })
    assert.throws(
      () =>
        center.withdrawApprovalCenterMock({
          sourceType: task.sourceType,
          sourceId: task.sourceId,
          operatorId: 1
        }),
      /已撤回/
    )
  } finally {
    await vite.close()
  }
})

test('投标费用申请已有申请人编号时不能仅凭重名账号撤回', async () => {
  const { vite, center } = await loadCenter()
  let audit
  try {
    const feeModule = await vite.ssrLoadModule('/src/mock/biddingFee.ts')
    audit = await vite.ssrLoadModule('/src/mock/auditLog.ts')
    audit.setAuditOperator('超级管理员', 1)
    let fee: any
    for (let biddingId = 1; biddingId < 100 && !fee; biddingId += 1) {
      try {
        fee = feeModule.addFeeMock({
          biddingId,
          feeType: '招标文件费',
          // 出款时间只能选当日及以后：取运行当天，避免写死日期过期
          payoutDate: todayDate(),
          accounts: [
            {
              accountName: '测试收款人',
              bankName: '测试银行',
              branchName: '测试支行',
              accountNo: '0000000000000000',
              amount: 100,
              payeeType: '企业'
            }
          ],
          submit: true
        })
      } catch {
        // 跳过作废或立项审批锁定中的项目，直到找到可提交的测试项目。
      }
    }
    assert.ok(fee, '应有可用于测试的招投标项目')
    const feeFlows: any[] = feeModule.listAllFeeApprovalFlowsMock()
    const flow = feeFlows.find((item) => item.id === feeModule.FEE_APPLY_FLOW_ID_BASE + fee.id)
    assert.ok(flow, '应能读取刚提交的在途费用申请')
    assert.ok(flow.initiatorId != null, '在途费用申请应保存申请人编号')

    const impostorId = Number(flow.initiatorId) + 1000000
    audit.setAuditOperator(flow.initiator, impostorId)
    // 登录人带了编号却与同名档案对不上：currentUser 只按编号认人，不再按姓名回落到原申请人，
    // 解析出的档案编号为空，撤回在审批中心入口即被拒
    const userModule = await vite.ssrLoadModule('/src/mock/currentUser.ts')
    assert.equal(userModule.currentUser().id, null, '同名但编号不同的账号不应解析成原申请人')
    assert.throws(
      () =>
        center.withdrawApprovalCenterMock({
          sourceType: 'biddingFee',
          sourceId: flow.id,
          operatorId: impostorId
        }),
      /未获取到当前登录人/
    )
    // 冒用账号无数据范围、读不到列表：切回超管再核对费用申请仍在途
    audit.setAuditOperator('超级管理员', 1)
    assert.equal(
      (feeModule.listAllFeeApprovalFlowsMock() as any[]).find((item) => item.id === flow.id)
        ?.status,
      '审批中',
      '拒绝同名账号时费用申请应保持在途'
    )
  } finally {
    audit?.setAuditOperator('超级管理员', 1)
    await vite.close()
  }
})
