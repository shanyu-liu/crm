import { CHINA_REGIONS } from '@/utils/constants/chinaRegion'
import {
  matchActivePerson,
  type ImportPerson
} from '@/components/business/RegionScopeCascader/importRegionRow'

/** 可导入的市场人员；status 为 0 表示已停用，code 为工号 */
export type ImportManager = ImportPerson

export function resolveRegionMarketImportRow(
  raw: Record<string, string>,
  managers: ImportManager[],
  occupied: Set<string>
) {
  const scope = String(raw['配置范围'] || '').trim()
  const provinceName = String(raw['省份'] || '').trim()
  const cityName = String(raw['城市'] || '').trim()
  const province = CHINA_REGIONS.find((item) => item.value === provinceName)
  if (!province) throw new Error('省份不合法')
  if (scope !== '省级' && scope !== '市级') throw new Error('配置范围需填写“省级”或“市级”')
  if (scope === '省级' && cityName) throw new Error('省级配置不需要填写城市')
  if (scope === '市级' && !cityName) throw new Error('市级配置必须填写城市')
  const municipality = !province.children?.length && province.value === cityName
  if (
    scope === '市级' &&
    !municipality &&
    !province.children?.some((item) => item.value === cityName)
  )
    throw new Error('城市不属于所选省份')
  const city = scope === '省级' ? '' : cityName
  // 市场人员可填工号、姓名（工号）或姓名；只填姓名且同名在职多人时提示改填工号
  const manager = matchActivePerson(raw['市场人员'], managers, '市场人员')
  const key = `${provinceName}/${city}/${manager.id}`
  if (occupied.has(key)) throw new Error('该区域已配置此市场人员')
  occupied.add(key)
  return { province: provinceName, city, managerId: manager.id }
}
