// @ts-nocheck
import {
  getUserNameByIdMock,
  isUserActiveMock,
  backfillPersonIdsByUniqueName
} from './organization'
// currentUser 只依赖 auditLog/organization，无循环依赖；只在函数体内调用
import { currentUser } from './currentUser'
import { seedCreatorName } from './seedCreators'
import { recordAudit, recordUpdate } from './auditLog'
import { registerEntityFields } from './auditFieldLabels'
import { registerAuditBaseline } from './auditBaseline'
import { nowDateTime } from '@/utils/dataprocess/format'
import {
  filterAndPaginateRegionMarketManagers,
  type RegionMarketManagerListParams
} from './regionMarketManagerPagination'

registerEntityFields('regionMarketManager', {
  province: '省份/直辖市',
  city: '城市',
  managerId: '市场人员'
})

const seedRows = [
  ['北京市', '北京市'],
  ['天津市', '天津市'],
  ['上海市', '上海市'],
  ['重庆市', '重庆市'],
  ['河北省', '石家庄市'],
  ['河北省', '唐山市'],
  ['山西省', '太原市'],
  ['内蒙古自治区', '呼和浩特市'],
  ['辽宁省', '沈阳市'],
  ['辽宁省', '大连市'],
  ['吉林省', '长春市'],
  ['黑龙江省', '哈尔滨市'],
  ['江苏省', '南京市'],
  ['江苏省', '苏州市'],
  ['江苏省', '无锡市'],
  ['浙江省', '杭州市'],
  ['浙江省', '宁波市'],
  ['浙江省', '温州市'],
  ['安徽省', '合肥市'],
  ['福建省', '福州市'],
  ['福建省', '厦门市'],
  ['江西省', '南昌市'],
  ['山东省', '济南市'],
  ['山东省', '青岛市'],
  ['河南省', '郑州市'],
  ['湖北省', '武汉市'],
  ['湖南省', '长沙市'],
  ['广东省', '广州市'],
  ['广东省', '深圳市'],
  ['广东省', '东莞市'],
  ['广西壮族自治区', '南宁市'],
  ['海南省', '海口市'],
  ['四川省', '成都市'],
  ['贵州省', '贵阳市'],
  ['云南省', '昆明市'],
  ['陕西省', '西安市'],
  ['甘肃省', '兰州市'],
  ['青海省', '西宁市'],
  ['宁夏回族自治区', '银川市'],
  ['新疆维吾尔自治区', '乌鲁木齐市']
]
const seedManagers = [3, 4, 5, 6, 8, 10, 11, 12, 13, 14]
const rows = seedRows.map(([province, city], index) => ({
  id: index + 1,
  province,
  city,
  managerId: seedManagers[index % seedManagers.length],
  createTime: `2026-10-${String((index % 28) + 1).padStart(2, '0')} 09:00:00`,
  // 演示种子创建人轮流取档案内启用的唯一姓名人员（D88）
  creatorName: seedCreatorName(index)
}))
// 创建人档案编号（D82/D85/D88）：种子只记姓名，按唯一姓名回填；重名或不在档案中的姓名保持 null
backfillPersonIdsByUniqueName(rows, [['creatorId', 'creatorName']])
let nextId = rows.length + 1

export function getRegionMarketManagersMock(params: RegionMarketManagerListParams = {}) {
  const allRows = rows.map((row) => ({
    ...row,
    managerName: getUserNameByIdMock(row.managerId) || '',
    // 映射人员当前是否在职：客户档案带出本应归属人时跳过已停用人员（与 matchRegionMarketManagerMock 同口径）
    managerActive: isUserActiveMock(row.managerId)
  }))
  return filterAndPaginateRegionMarketManagers(allRows, params)
}

export function saveRegionMarketManagerMock(data = {}) {
  const province = String(data.province || '').trim()
  const city = String(data.city || '').trim()
  const managerId = Number(data.managerId)
  if (!province) throw new Error('请选择省份或直辖市')
  if (!Number.isInteger(managerId) || !isUserActiveMock(managerId))
    throw new Error('请选择组织架构中已启用的市场人员')
  if (
    rows.some(
      (row) =>
        row.province === province &&
        row.city === city &&
        row.managerId === managerId &&
        row.id !== Number(data.id)
    )
  ) {
    throw new Error('该区域已配置此市场人员')
  }
  const row = {
    id: Number(data.id) || nextId++,
    province,
    city,
    managerId,
    // 新增取当前登录人，编辑保持原创建人
    creatorName: data.id
      ? rows.find((item) => item.id === Number(data.id))?.creatorName || '系统管理员'
      : currentUser().name,
    // 创建人档案编号（D82）：编辑沿用原值，新增取当前登录人
    creatorId: data.id
      ? (rows.find((item) => item.id === Number(data.id))?.creatorId ?? null)
      : currentUser().id,
    createTime: data.id
      ? rows.find((item) => item.id === Number(data.id))?.createTime || nowDateTime()
      : nowDateTime()
  }
  const index = rows.findIndex((item) => item.id === row.id)
  if (index >= 0) {
    const before = rows[index]
    rows.splice(index, 1, row)
    recordUpdate('regionMarketManager', row.id, `${province}/${city}`, before, row)
  } else {
    rows.unshift(row)
    recordAudit({
      entityType: 'regionMarketManager',
      entityId: row.id,
      entityName: `${province}/${city}`,
      action: 'create',
      summary: `新增区域市场人员映射「${province}/${city}」`,
      data: row
    })
  }
  return { ...row, managerName: getUserNameByIdMock(managerId) || '' }
}

export function deleteRegionMarketManagerMock(id) {
  const index = rows.findIndex((row) => row.id === Number(id))
  if (index >= 0) {
    const [row] = rows.splice(index, 1)
    recordAudit({
      entityType: 'regionMarketManager',
      entityId: row.id,
      entityName: `${row.province}/${row.city}`,
      action: 'delete',
      summary: `删除区域市场人员映射「${row.province}/${row.city}」`,
      data: row
    })
  }
}

export function matchRegionMarketManagerMock(province, city) {
  const cityRows = rows.filter((item) => item.province === province && item.city === city)
  const matchedRows = cityRows.length
    ? cityRows
    : rows.filter((item) => item.province === province && !item.city)
  return matchedRows
    .filter((row) => isUserActiveMock(row.managerId))
    .map((row) => ({ managerId: row.managerId, managerName: getUserNameByIdMock(row.managerId) }))
}

registerAuditBaseline('regionMarketManager', {
  records: () => rows,
  id: (row) => row.id,
  name: (row) => `${row.province}/${row.city}`,
  time: (row) => row.createTime,
  fallbackOperator: '系统管理员',
  summary: (row) => `初始区域市场人员映射「${row.province}/${row.city}」`,
  createMethod: () => '系统初始化'
})
