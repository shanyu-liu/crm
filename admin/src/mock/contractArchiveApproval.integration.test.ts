import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'

test('作废归档后可通过工作台审批恢复有效', async () => {
  const vite = await createServer({
    configFile: './vite.config.ts',
    plugins: [
      {
        name: 'contract-archive-approval-test',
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

    const seededVoided = contractFlow.getArchiveListMock({
      page: 1,
      pageSize: 1000,
      voidStatus: '已作废'
    }).list
    assert.ok(seededVoided.length >= 6, '档案列表应有多条已作废模拟记录')
    const seededEffective = contractFlow.getArchiveListMock({
      page: 1,
      pageSize: 1000,
      voidStatus: '正常'
    }).list
    assert.ok(seededEffective.length >= 10, '档案列表应有充足的有效归档模拟记录')
    const seededCategories = approvalCenter.listApprovalCenterMock({
      view: 'pending',
      operatorId: 1,
      size: 1000
    }).typeCounts
    for (const sourceType of ['contractArchive', 'contractArchiveVoid', 'contractArchiveRestore']) {
      assert.ok(
        seededCategories.find((item: any) => item.sourceType === sourceType)?.count >= 4,
        `${sourceType} 应有多条待审批模拟记录`
      )
    }

    const archiveCandidate = contract
      .getContractListMock({ page: 1, pageSize: 1000 })
      .list.find(
        (item: any) =>
          ['审批通过', '扫描件已归档'].includes(item.status) &&
          item.archiveOriginal !== '是' &&
          !contractFlow.getCurrentApprovalMock(item.id)
      )
    assert.ok(archiveCandidate)
    const submittedArchive = contractFlow.applyArchiveMock({
      contractId: archiveCandidate.id,
      archiveType: '原件',
      archivist: '超级管理员',
      archivistId: 1,
      paperCount: 2,
      applyNote: '集成测试归档申请'
    })
    const archiveTask = approvalCenter
      .listApprovalCenterMock({
        view: 'initiated',
        sourceType: 'contractArchive',
        operatorId: 1,
        size: 1000
      })
      .records.find((task: any) => task.typeName === '合同归档')
    assert.ok(archiveTask)
    const approvalCategories = approvalCenter.listApprovalCenterMock({
      view: 'pending',
      operatorId: 1,
      size: 1000
    }).typeCounts
    assert.ok(approvalCategories.some((item: any) => item.sourceType === 'contractArchive'))
    const archiveDetail = approvalCenter.getApprovalCenterDetailMock({
      sourceType: 'contractArchive',
      sourceId: archiveTask.sourceId,
      operatorId: 1
    })
    assert.equal(archiveDetail.form?.entity.archiveType, submittedArchive.archiveType)
    assert.equal(archiveDetail.form?.entity.paperCount, 2)
    assert.equal(archiveDetail.form?.entity.applyNote, '集成测试归档申请')

    const effective = contractFlow.getArchiveListMock({
      page: 1,
      pageSize: 1000,
      voidStatus: '正常'
    }).list
    const archive = effective.find(
      (record: any) =>
        record.status === '已通过' &&
        ['审批通过', '扫描件已归档'].includes(
          contract.findContractMock(record.contractId)?.status
        ) &&
        !contractFlow.getCurrentApprovalMock(record.contractId)
    )
    assert.ok(archive)
    const approvalStatus = archive.status

    const voidTaskId = contractFlow.voidArchiveMock(archive.id)
    const voidTask = approvalCenter
      .listApprovalCenterMock({
        view: 'initiated',
        sourceType: 'contractArchiveVoid',
        operatorId: 1,
        size: 1000
      })
      .records.find((task: any) => task.sourceId === voidTaskId)
    assert.ok(voidTask)
    assert.equal(archive.voidStatus, '正常')
    assert.ok(
      approvalCenter
        .listApprovalCenterMock({ view: 'pending', operatorId: 1, size: 1000 })
        .typeCounts.some((item: any) => item.sourceType === 'contractArchiveVoid')
    )
    assert.equal(
      approvalCenter.getApprovalCenterDetailMock({
        sourceType: 'contractArchiveVoid',
        sourceId: voidTaskId,
        operatorId: 1
      }).form.entity.archiveType,
      archive.archiveType
    )

    for (let index = 0; index < 3; index += 1) {
      approvalCenter.handleApprovalCenterMock({
        sourceType: 'contractArchiveVoid',
        sourceId: voidTaskId,
        action: 'approve',
        operatorId: 1
      })
    }
    const voided = contractFlow
      .getArchiveListMock({
        page: 1,
        pageSize: 1000,
        voidStatus: '已作废'
      })
      .list.find((record: any) => record.id === archive.id)
    assert.equal(voided?.voidStatus, '已作废')
    assert.equal(voided?.status, approvalStatus)

    const restoreTaskId = contractFlow.restoreArchiveMock(archive.id)
    const restoreTask = approvalCenter
      .listApprovalCenterMock({
        view: 'initiated',
        sourceType: 'contractArchiveRestore',
        operatorId: 1,
        size: 1000
      })
      .records.find((task: any) => task.sourceId === restoreTaskId)
    assert.ok(restoreTask)
    assert.ok(
      approvalCenter
        .listApprovalCenterMock({ view: 'pending', operatorId: 1, size: 1000 })
        .typeCounts.some((item: any) => item.sourceType === 'contractArchiveRestore')
    )
    const detail = approvalCenter.getApprovalCenterDetailMock({
      sourceType: 'contractArchiveRestore',
      sourceId: restoreTask.sourceId,
      operatorId: 1
    })
    assert.equal(detail.form?.kind, 'contractArchive')
    assert.equal(detail.form?.entity.archiveType, archive.archiveType)

    for (let index = 0; index < 3; index += 1) {
      approvalCenter.handleApprovalCenterMock({
        sourceType: 'contractArchiveRestore',
        sourceId: restoreTask.sourceId,
        action: 'approve',
        operatorId: 1
      })
    }
    const restored = contractFlow
      .getArchiveListMock({
        page: 1,
        pageSize: 1000,
        voidStatus: '正常'
      })
      .list.find((record: any) => record.id === archive.id)
    assert.equal(restored?.voidStatus, '正常')
    assert.equal(restored?.restoreStatus, '已通过')
  } finally {
    globalThis.queueMicrotask = enqueue
    await vite.close()
  }
})
