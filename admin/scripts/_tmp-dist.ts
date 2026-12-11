await import('../src/mock/index')
const customer = await import('../src/mock/customer')
const opp = await import('../src/mock/opportunity')
const clue = await import('../src/mock/clue')
const bidding = await import('../src/mock/bidding')
const fee = await import('../src/mock/biddingFee')
const contract = await import('../src/mock/contract')
const cf = await import('../src/mock/contractFlow')
const dict = await import('../src/mock/dictionary')
const visit = await import('../src/mock/visit')

const L = (r: any): any[] => (Array.isArray(r) ? r : r?.list || r?.data?.list || [])
const dist = (name: string, list: any[], fields: string[]) => {
  for (const f of fields) {
    const m: Record<string, number> = {}
    for (const r of list) {
      const k = typeof r[f] + ':' + String(r[f])
      m[k] = (m[k] || 0) + 1
    }
    process.stdout.write(`${name}.${f} ${JSON.stringify(m)}\n`)
  }
}
const P = { page: 1, pageSize: 999 }
dist('客户', L(customer.getCustomerListMock(P)), ['customerStatus', 'source', 'scale'])
const all = [
  ...L(opp.getOpportunityListMock(P)),
  ...L(clue.getClueCrawlerAuditListMock(P)),
  ...L(opp.getVoidOpportunityListMock(P)),
  ...L(opp.getSeaPoolListMock(P))
]
dist('商机全部', all, ['source', 'auditStatus'])
dist('招投标', L(bidding.getBiddingListMock(P)), ['stage', 'result', 'status', 'createType'])
dist('费用', L(fee.getFeeListMock(P)), ['status', 'feeType'])
dist('合同', L(contract.getContractListMock(P)), ['contractType', 'status', 'archiveStatus'])
dist('归档', L(cf.getArchiveListMock(P)), ['status'])
dist('字典分类', (dict as any).mockDictDefinitions, ['status'])
dist('拜访', L(visit.getVisitListMock(P)), ['status', 'periodType'])
