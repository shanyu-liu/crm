import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'

// 档案归档提交即归档：不生成任何审批单；重新归档只改登记信息；删除后按剩余记录回写合同归档标记；
// 归档记录的归档人固定为提交时的人；只读归档人也能发起归档、重新归档和删除
test('档案归档提交即归档，支持重新归档与删除', async () => {
  const vite = await createServer({
    configFile: './vite.config.ts',
    plugins: [
      {
        name: 'contract-archive-test',
        enforce: 'pre',
        load(id) {
          if (id.replaceAll('\\', '/').endsWith('/utils/http/index.ts')) return 'export default {};'
        }
      }
    ],
    server: { middlewareMode: true },
    appType: 'custom'
  })
  const microtasks: VoidFunction[] = []
  const enqueue = globalThis.queueMicrotask
  globalThis.queueMicrotask = (callback) => microtasks.push(callback)
  try {
    await vite.ssrLoadModule('/src/mock/index.ts')
    globalThis.queueMicrotask = enqueue
    microtasks.forEach((callback) => callback())
    const contractFlow = await vite.ssrLoadModule('/src/mock/contractFlow.ts')
    const contract = await vite.ssrLoadModule('/src/mock/contract.ts')
    const approvalCenter = await vite.ssrLoadModule('/src/mock/approvalCenter/index.ts')
    const audit = await vite.ssrLoadModule('/src/mock/auditLog.ts')
    audit.setAuditOperator('超级管理员', 1)

    // 种子：每条记录都有归档时间，且不含任何审批状态字段；扫描件没有归档编号
    const seeded = contractFlow.getArchiveListMock({ page: 1, pageSize: 1000 }).list
    assert.ok(seeded.length >= 10, '档案列表应有充足的归档模拟记录')
    for (const record of seeded) {
      if (record.archiveType === '扫描件') {
        assert.equal(record.archiveNo || '', '', `扫描件归档记录 ${record.id} 不应有归档编号`)
      }
      assert.ok(record.archiveTime, `归档记录 ${record.id} 应有归档时间`)
      assert.equal('status' in record, false)
      assert.equal('voidStatus' in record, false)
    }

    // 审批中心不再有任何归档类审批
    const typeCounts = approvalCenter.listApprovalCenterMock({
      view: 'pending',
      operatorId: 1,
      size: 1000
    }).typeCounts
    assert.equal(
      typeCounts.some((item: any) => String(item.sourceType).startsWith('contractArchive')),
      false
    )
    // 合同适配器按 flowType 产出 typeName，未注册的 flowType 也会归入合同类，需逐条确认三个视角里都没有归档类审批
    const archiveFlowTypes = ['合同归档', '归档作废', '恢复归档有效']
    for (const view of ['pending', 'handled', 'initiated']) {
      const records = approvalCenter.listApprovalCenterMock({
        view,
        operatorId: 1,
        size: 1000
      }).records
      assert.equal(
        records.some((item: any) => archiveFlowTypes.includes(item.typeName)),
        false,
        `审批中心「${view}」视角不应出现归档类审批`
      )
    }

    const candidate = contract.getContractListMock({ page: 1, pageSize: 1000 }).list.find(
      (item: any) =>
        ['审批通过', '扫描件已归档'].includes(item.status) &&
        item.archiveOriginal !== '是' &&
        item.archivistId != null &&
        // 归档人须非超级管理员，后面才能验证重新归档时操作人的切换
        Number(item.archivistId) !== 1 &&
        !item.pendingAction
    )
    assert.ok(candidate, '应有可发起原件归档的合同')

    // 「是否复印件」为否时未复印原因必填
    assert.throws(
      () =>
        contractFlow.applyArchiveMock({
          contractId: candidate.id,
          archiveType: '原件',
          copyFlag: '否'
        }),
      /未复印原因/
    )

    const created = contractFlow.applyArchiveMock({
      contractId: candidate.id,
      archiveType: '原件',
      archiveNo: 'JC-手填-001',
      location: '集成测试柜01',
      paperCount: 2,
      copyFlag: '是',
      remark: '集成测试归档'
    })
    assert.equal(created.archiveNo, 'JC-手填-001', '归档编号按手工填写的文本保存，系统不生成')
    assert.ok(created.archiveTime, '提交即记录归档时间')
    assert.equal(created.archivistId, candidate.archivistId, '归档人取合同上的归档人')
    assert.equal(contract.findContractMock(candidate.id).archiveOriginal, '是')
    assert.equal(contract.findContractMock(candidate.id).archiveStatus, '已归档')
    // 同类已归档再次提交被拦截
    assert.throws(
      () => contractFlow.applyArchiveMock({ contractId: candidate.id, archiveType: '原件' }),
      /已归档/
    )

    // 重新归档：覆盖登记信息（归档编号按本次填写保存），类型不可改
    const reArchived = contractFlow.reArchiveMock(created.id, {
      archiveType: '原件',
      archiveNo: 'JC-手填-002',
      location: '集成测试柜02',
      paperCount: 3,
      copyFlag: '否',
      copyReason: '客户仅提供一份正本'
    })
    assert.equal(reArchived.location, '集成测试柜02')
    assert.equal(reArchived.paperCount, 3)
    assert.equal(reArchived.copyReason, '客户仅提供一份正本')
    assert.equal(reArchived.archiveNo, 'JC-手填-002')
    assert.throws(
      () => contractFlow.reArchiveMock(created.id, { archiveType: '扫描件' }),
      /不能修改归档类型/
    )

    // 重新归档的操作人更新为本次操作的人；此前的操作人留在重新归档日志的字段差异里
    const organizationForOperator = await vite.ssrLoadModule('/src/mock/organization.ts')
    const archivistId = candidate.archivistId
    const archivistName = organizationForOperator.getUserNameByIdMock(archivistId)
    const previousApplicant = reArchived.applicant
    assert.equal(previousApplicant, '超级管理员')
    audit.setAuditOperator(archivistName, archivistId)
    try {
      const byArchivist = contractFlow.reArchiveMock(created.id, {
        archiveType: '原件',
        archiveNo: 'JC-手填-003',
        location: '集成测试柜03',
        paperCount: 3,
        copyFlag: '是'
      })
      assert.equal(byArchivist.applicant, archivistName, '操作人更新为本次重新归档的人')
    } finally {
      audit.setAuditOperator('超级管理员', 1)
    }
    const applicantChange = audit
      .getAuditLogsMock({ entityType: 'contractArchive', entityId: created.id })
      .flatMap((log: any) => log.changes || [])
      .find((change: any) => change.field === 'applicant' && change.after === archivistName)
    assert.ok(applicantChange, '重新归档日志应记录操作人的变更')
    assert.equal(applicantChange.before, previousApplicant, '日志保留此前的操作人')

    // 合同详情「档案归档」Tab：按 contractId 取该合同的归档记录
    const byContract = contractFlow.getArchiveListMock({ contractId: candidate.id }).list
    assert.ok(byContract.some((record: any) => record.id === created.id))

    // 删除：该类型无剩余记录时合同原件标记回到「否」
    contractFlow.deleteArchiveMock(created.id)
    assert.throws(() => contractFlow.getArchiveDetailMock(created.id), /不存在/)
    assert.equal(contract.findContractMock(candidate.id).archiveOriginal, '否')

    const organization = await vite.ssrLoadModule('/src/mock/organization.ts')
    const users = organization
      .getUserListMock({ status: 1, page: 1, pageSize: 10000 })
      .list.filter((u: any) => u.id != null && u.id !== 1)

    // 扫描件：提交后合同状态变为「扫描件已归档」，删除后回到「审批通过」、扫描件标记回到「否」
    const scanCandidate = contract
      .getContractListMock({ page: 1, pageSize: 1000 })
      .list.find(
        (item: any) =>
          item.status === '审批通过' &&
          item.archiveScan !== '是' &&
          item.archivistId != null &&
          !item.pendingAction
      )
    assert.ok(scanCandidate, '应有可发起扫描件归档的合同')
    const scanTarget = contract.findContractMock(scanCandidate.id)
    const scanCreated = contractFlow.applyArchiveMock({
      contractId: scanTarget.id,
      archiveType: '扫描件',
      attachments: ['集成测试-扫描件.pdf']
    })
    assert.equal(scanTarget.status, '扫描件已归档')
    assert.equal(scanTarget.archiveScan, '是')
    assert.equal(scanTarget.archiveStatus, '已归档')
    contractFlow.deleteArchiveMock(scanCreated.id)
    assert.equal(scanTarget.status, '审批通过', '删除扫描件后合同状态回到审批通过')
    assert.equal(scanTarget.archiveScan, '否')
    assert.equal(
      scanTarget.archiveStatus,
      scanTarget.archiveOriginal === '是' ? '已归档' : '待归档'
    )

    // 归档人固定为提交时的人：改合同归档人后，旧记录的归档人列与按归档人筛选都不变
    const record = seeded[0]
    const recordContract = contract.findContractMock(record.contractId)
    const originalArchivistId = recordContract.archivistId
    const savedArchivistId = contractFlow.getArchiveDetailMock(record.id).archivistId
    assert.ok(savedArchivistId != null, '种子归档记录应保存归档人')
    const another = users.find(
      (u: any) => u.id !== originalArchivistId && u.id !== savedArchivistId
    )
    assert.ok(another, '应有可替换的归档人')
    recordContract.archivistId = another.id
    try {
      const detail = contractFlow.getArchiveDetailMock(record.id)
      assert.equal(detail.archivistId, savedArchivistId)
      assert.equal(detail.archivistName, organization.getUserNameByIdMock(savedArchivistId))
      const listOf = (archivistId: number) =>
        contractFlow.getArchiveListMock({ archivistId, page: 1, pageSize: 1000 }).list
      assert.ok(listOf(savedArchivistId).some((item: any) => item.id === record.id))
      assert.ok(!listOf(another.id).some((item: any) => item.id === record.id))
    } finally {
      recordContract.archivistId = originalArchivistId
    }

    // 只读归档人（不在经办人数据范围内）：合同详情 viewOnly=true，但能发起归档、重新归档和删除
    const scanArchivistId = scanTarget.archivistId
    let outsider: any = null
    try {
      for (const user of users) {
        scanTarget.archivistId = user.id
        audit.setAuditOperator(user.name, user.id)
        try {
          if (contract.getContractDetailMock(scanTarget.id).viewOnly) {
            outsider = user
            break
          }
        } catch {
          // 该人员无权查看时继续找下一个
        }
      }
      assert.ok(outsider, '应能找到不在经办人数据范围内的归档人')
      const byOutsider = contractFlow.applyArchiveMock({
        contractId: scanTarget.id,
        archiveType: '扫描件',
        attachments: ['只读归档人-扫描件.pdf']
      })
      assert.equal(byOutsider.archivistId, outsider.id)
      const outsiderReArchived = contractFlow.reArchiveMock(byOutsider.id, {
        archiveType: '扫描件',
        attachments: ['只读归档人-扫描件-v2.pdf']
      })
      assert.deepEqual(outsiderReArchived.attachments, ['只读归档人-扫描件-v2.pdf'])
      contractFlow.deleteArchiveMock(byOutsider.id)
      assert.equal(scanTarget.archiveScan, '否')
    } finally {
      audit.setAuditOperator('超级管理员', 1)
      scanTarget.archivistId = scanArchivistId
    }

    // 种子记录首次重新归档：基线「新增」日志的操作人、时间和明细都保持首次归档的值
    // （放在用例末尾：本用例独占一个 vite 实例，结束即关闭，改动不会带到别处）
    const seedOriginal = contractFlow.getArchiveListMock({ page: 1, pageSize: 1000 }).list.find(
      (item: any) =>
        item.archiveType === '原件' &&
        item.applicant !== '超级管理员' &&
        // 所属合同有审批在途时重新归档会被拦截，取样须避开在途合同
        !contract.findContractMock(item.contractId)?.pendingAction
    )
    assert.ok(seedOriginal, '应有操作人不是超级管理员、所属合同无在途审批的原件种子记录')
    const baselineOf = (id: number) =>
      audit
        .getAuditLogsMock({ entityType: 'contractArchive', entityId: id })
        .find((log: any) => log.action === 'create')
    const firstRows = (log: any) =>
      (log.changes || []).filter((c: any) => ['applicant', 'archiveTime'].includes(c.field))
    const baselineBefore = baselineOf(seedOriginal.id)
    assert.ok(baselineBefore, '种子记录应有基线新增日志')
    assert.equal(firstRows(baselineBefore).length, 2, '基线明细应含操作人与归档时间')
    contractFlow.reArchiveMock(seedOriginal.id, {
      archiveType: '原件',
      archiveNo: seedOriginal.archiveNo,
      location: seedOriginal.location,
      paperCount: seedOriginal.paperCount,
      copyFlag: seedOriginal.copyFlag,
      copyReason: seedOriginal.copyReason,
      remark: seedOriginal.remark
    })
    assert.equal(contractFlow.getArchiveDetailMock(seedOriginal.id).applicant, '超级管理员')
    const baselineAfter = baselineOf(seedOriginal.id)
    assert.ok(baselineAfter, '重新归档后基线新增日志仍在')
    assert.equal(baselineAfter.operator, baselineBefore.operator, '新增日志操作人不变')
    assert.equal(baselineAfter.createTime, baselineBefore.createTime, '新增日志时间不变')
    assert.deepEqual(firstRows(baselineAfter), firstRows(baselineBefore), '明细仍为首次归档的值')
  } finally {
    globalThis.queueMicrotask = enqueue
    await vite.close()
  }
})
