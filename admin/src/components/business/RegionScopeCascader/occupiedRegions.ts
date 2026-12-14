/**
 * 按地区配置人员的系统配置页（招投标立项分配接收人、线索分配查看范围、商机分配查看范围）共用的地区占用：
 * 一个地区只对应一名人员；市级与省级是两个不同地区，可分别配置（如「吉林省/长春市」与「吉林省」）。
 * 新增/编辑表单里，已被其他配置占用的地区在级联中置灰不可选。
 */
import { ref, type Ref } from 'vue'
import { ElMessage } from 'element-plus'

/** 一条按地区配置的记录（省级配置 city 为空串） */
export interface RegionConfigRow {
  id: number
  province: string
  city: string
}

/**
 * 地区占用键「省/市」，省级为「省/」
 * @param province 省份
 * @param city 城市；省级不传或传空串
 */
export function regionKey(province: string, city?: string): string {
  return `${province}/${city || ''}`
}

/** 表单用的地区占用 */
export interface OccupiedRegions {
  /** 已被其他配置占用的地区键 */
  occupiedKeys: Ref<string[]>
  /** 刷新已占用地区；传入编辑中的记录 ID 时，其地区不算占用 */
  refreshOccupied: (excludeId?: number) => Promise<void>
}

/**
 * 表单用的地区占用：打开表单时拉取全部配置，编辑时排除当前记录自身的地区
 * @param fetchAll 拉取全部配置
 * @returns 已占用地区及刷新方法
 */
export function useOccupiedRegions(fetchAll: () => Promise<RegionConfigRow[]>): OccupiedRegions {
  const occupiedKeys = ref<string[]>([])
  // 只采用最后一次请求的结果，避免快速切换新增/编辑时旧结果覆盖新结果
  let seq = 0

  /**
   * 刷新已占用地区
   * @param excludeId 编辑中的记录 ID，其地区不算占用
   */
  async function refreshOccupied(excludeId?: number): Promise<void> {
    const current = ++seq
    occupiedKeys.value = []
    try {
      const rows = await fetchAll()
      if (current !== seq) return
      occupiedKeys.value = rows
        .filter((row) => row.id !== excludeId)
        .map((row) => regionKey(row.province, row.city))
    } catch {
      // 拉取失败不阻断填写：保存时仍会校验地区是否已被占用
      if (current === seq) ElMessage.warning('已配置地区加载失败，保存时仍会校验地区是否已配置')
    }
  }

  return { occupiedKeys, refreshOccupied }
}
