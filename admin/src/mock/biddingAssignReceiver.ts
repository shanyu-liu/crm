// @ts-nocheck
/**
 * 招投标立项分配接收人（系统配置）
 * - 按商机业务区域（省/市）配置接收人：一个地区只对应一名接收人，一名接收人可对应多个地区
 * - 商机转招投标审批通过（及作废恢复）时，按业务区域匹配接收人派「待指定投标负责人」待办
 * - 匹配口径：先市级（省+市精确）后省级，接收人不可用视为未匹配继续向上；
 *   都未匹配给默认接收人，默认接收人未设置或不可用时不派发
 * - 可用 = 在职且具备「招投标立项分配」菜单权限（超管恒有），保存、匹配、候选同一口径
 * 存储、校验、操作日志由 regionPersonStore 统一实现，本模块只声明差异并保持原有导出
 */
import { getUserListMock, getUserNameByIdMock } from './organization'
import { SUPER_ADMIN_ID } from './currentUser'
import { registerAuditBaseline } from './auditBaseline'
import { createRegionPersonStore } from './regionPersonStore'

const store = createRegionPersonStore({
  entity: 'biddingAssignReceiver',
  personKey: 'receiver',
  personLabel: '接收人',
  // 演示种子：覆盖市级、省级、直辖市三种配置
  seeds: [
    ['北京市', '', 3],
    ['上海市', '', 4],
    ['江苏省', '南京市', 5],
    ['江苏省', '', 6],
    ['广东省', '广州市', 8],
    ['山东省', '', 10]
  ],
  // 默认接收人初始为超管：种子接收人缺菜单权限时向上匹配最终落到超管
  defaultId: SUPER_ADMIN_ID,
  requiredMenuPath: '/bidding/assign-owner',
  requiredMenuName: '招投标立项分配'
})

/**
 * 分页查询接收人配置：选省列出该省全部配置（含省级与各市级），选市只列该市
 * @param params 筛选与分页：province / city / receiverId / creatorId（创建人档案编号，D82）/ startTime / endTime / page / pageSize
 * @returns { list, pagination }
 */
export function getBiddingAssignReceiversMock(params = {}) {
  return store.list(params)
}

/**
 * 保存接收人配置：带 id 为单条编辑，否则按 regions 批量新增（每个地区各生成一条）
 * @param data { id?, receiverId, province?, city?, regions? }
 * @returns 编辑返回单条配置，新增返回新建配置数组
 * @throws 接收人不在职或无立项分配菜单权限、地区无效或地区已被占用时抛错
 */
export function saveBiddingAssignReceiverMock(data = {}) {
  return store.save(data)
}

/**
 * 删除单条接收人配置
 * @param id 配置 ID
 * @throws 配置不存在时抛错
 */
export function deleteBiddingAssignReceiverMock(id) {
  store.remove(id)
}

/**
 * 获取默认接收人
 * @returns { receiverId, receiverName, receiverActive, receiverHasMenu }
 */
export function getBiddingAssignDefaultReceiverMock() {
  return store.getDefault()
}

/**
 * 设置默认接收人：须为在职且具备立项分配菜单权限的人员，记操作日志
 * @param data { receiverId }
 * @returns 设置后的默认接收人
 */
export function saveBiddingAssignDefaultReceiverMock(data = {}) {
  return store.saveDefault(data)
}

/**
 * 按商机业务区域匹配立项分配接收人
 * @param businessRegion 「省/市」「省」，兼容省市数组与「省市」连写文本（按 parseRegionPath 解析）
 * @returns 接收人 { id, name }；市级、省级、默认接收人均无在职人员时返回 null（不派发）
 */
export function matchBiddingAssignReceiverMock(businessRegion) {
  const receiverId = store.match(businessRegion)
  return receiverId ? { id: receiverId, name: getUserNameByIdMock(receiverId) || '' } : null
}

/**
 * 分页查询接收人候选人员：只含可用人员（在职且具备招投标立项分配菜单权限），与保存、匹配同一口径
 * @param params 分页：page / pageSize
 * @returns { list: [{ id, name, code, departmentId, status }], pagination }
 */
export function getBiddingAssignReceiverCandidatesMock(params = {}) {
  const page = Math.max(1, Math.floor(Number(params.page)) || 1)
  const pageSize = Math.max(1, Math.floor(Number(params.pageSize)) || 10)
  // 全量取用户后按可用口径过滤，再自行分页，保证 total 与过滤后一致
  const all = getUserListMock({ page: 1, pageSize: Number.MAX_SAFE_INTEGER }).list
  const usable = all
    .filter((u) => store.isUsable(u.id))
    .map((u) => ({
      id: u.id,
      name: u.name,
      // 工号：导入按工号区分同名人员
      code: u.code || '',
      departmentId: u.departmentId ?? null,
      status: u.status
    }))
  const start = (page - 1) * pageSize
  return {
    list: usable.slice(start, start + pageSize),
    pagination: { page, pageSize, total: usable.length }
  }
}

// 实体名须写字面量：操作日志守卫脚本只按字面量识别基线登记
registerAuditBaseline('biddingAssignReceiver', store.auditBaseline)
