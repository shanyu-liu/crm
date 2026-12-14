/**
 * 当前登录人可见人员选项：商机、线索各列表页的「负责人」「创建人」筛选共用
 * 超管可选全部人员；非超管只能选本人及所有层级下属；非超管且无下属时不显示「负责人」筛选
 */
import { ref, computed } from 'vue'
import { getVisibleUserOptions } from '@/api/organization'

/** 筛选下拉的人员选项 */
export interface VisibleUserOption {
  id: number
  name: string
}

/** 可见人员选项及「负责人」筛选显隐 */
export function useVisibleUserOptions() {
  const visibleUserOptions = ref<VisibleUserOption[]>([])
  const isSuperAdmin = ref(false)
  const hasSubordinate = ref(false)
  /** 是否显示「负责人」筛选：超管或有下属 */
  const showOwnerFilter = computed(() => isSuperAdmin.value || hasSubordinate.value)

  /** 加载可见人员；接口失败或返回结构异常时按无可选人员处理 */
  async function loadVisibleUsers() {
    try {
      const { data } = await getVisibleUserOptions()
      const list = Array.isArray(data?.list) ? data.list : []
      visibleUserOptions.value = list
        .filter((u) => u != null && Number.isFinite(Number(u.id)))
        .map((u) => ({ id: Number(u.id), name: String(u.name ?? '') }))
      isSuperAdmin.value = data?.isSuperAdmin === true
      hasSubordinate.value = data?.hasSubordinate === true
    } catch {
      visibleUserOptions.value = []
      isSuperAdmin.value = false
      hasSubordinate.value = false
    }
  }

  /**
   * 按可见人员范围过滤人员姓名（如线索「创建人」这类按姓名筛选的选项）
   * 超管不过滤；非超管只保留可见人员中的姓名
   */
  function filterVisibleNames(names: string[]): string[] {
    if (isSuperAdmin.value) return names
    const visible = new Set(visibleUserOptions.value.map((u) => u.name))
    return names.filter((n) => visible.has(n))
  }

  return { visibleUserOptions, isSuperAdmin, showOwnerFilter, loadVisibleUsers, filterVisibleNames }
}
