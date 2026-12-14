// @ts-nocheck
/**
 * 线索分配、商机分配的查看范围配置（系统配置）
 * - 按业务区域（省/市）配置查看人：一个地区只对应一名查看人，一名查看人可对应多个地区
 * - 只控制查看人在「线索分配」「商机分配」页能看到哪些地区的数据；不派待办，不设负责人
 * - 匹配口径：先市级（省+市精确）后省级，命中的查看人已停用视为未匹配、继续向上一级；
 *   都未匹配的数据由默认查看人查看，默认查看人未设置或已停用时只有超级管理员可见
 * - 超级管理员看全部；未配置任何地区、也不是默认查看人的人看不到数据
 * 存储、校验、操作日志由 regionPersonStore 统一实现，两个页面各建一份
 */
import { currentUser, isSuperAdmin } from './currentUser'
import { registerAuditBaseline } from './auditBaseline'
import { createRegionPersonStore } from './regionPersonStore'

/**
 * 创建一份查看范围配置
 * @param entity 操作日志实体类型
 * @param seeds 演示种子 [省, 市, 查看人ID]，省级配置的市为空串
 * @returns { list, save, remove, getDefault, saveDefault, canView, auditBaseline }
 */
function createRegionViewScope(entity, seeds) {
  const store = createRegionPersonStore({
    entity,
    personKey: 'viewer',
    personLabel: '查看人',
    seeds
  })

  /**
   * 当前登录人能否查看该业务区域的数据
   * @param region 业务区域：省市数组或「省/市」文本
   */
  function canView(region) {
    if (isSuperAdmin()) return true
    const me = currentUser().id
    return me != null && store.match(region) === Number(me)
  }

  return {
    list: store.list,
    save: store.save,
    remove: store.remove,
    getDefault: store.getDefault,
    saveDefault: store.saveDefault,
    canView,
    auditBaseline: store.auditBaseline
  }
}

/** 线索分配查看范围（按线索 regionPath 匹配） */
export const clueViewScope = createRegionViewScope('clueViewScope', [
  ['北京市', '', 3],
  ['江苏省', '南京市', 5],
  ['江苏省', '', 6],
  ['广东省', '', 8],
  ['四川省', '', 4]
])

/** 商机分配查看范围（按商机 businessRegion 匹配） */
export const opportunityViewScope = createRegionViewScope('opportunityViewScope', [
  ['北京市', '', 3],
  ['上海市', '', 4],
  ['江苏省', '南京市', 5],
  ['江苏省', '', 6],
  ['山东省', '', 10]
])

// 实体名须写字面量：操作日志守卫脚本只按字面量识别基线登记
registerAuditBaseline('clueViewScope', clueViewScope.auditBaseline)
registerAuditBaseline('opportunityViewScope', opportunityViewScope.auditBaseline)
