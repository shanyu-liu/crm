// 证照类型级联选项：值为字典项编码（证照存编码，显示名称按字典派生）。
// 不用共享的 loadDictTree：它以名称为值且只收启用项，存量证照用到的已停用类型会回显不出来
import { getDictItemList, type DictItem } from '@/api/dictionary'

/** 证照类型级联节点 */
export interface LicenseTypeOption {
  value: string
  label: string
  /** 已停用的类型不可再选，但保留在树里让存量证照能回显 */
  disabled?: boolean
  children?: LicenseTypeOption[]
}

/** 字典项 → 级联树（按 parentItemId 组装、按排序号排序；上级已删除的挂到顶层） */
function buildTree(items: DictItem[]): LicenseTypeOption[] {
  const ids = new Set(items.map((it) => it.id))
  const toNodes = (parentId: number | null): LicenseTypeOption[] =>
    items
      .filter((it) =>
        parentId === null
          ? !it.parentItemId || !ids.has(it.parentItemId)
          : it.parentItemId === parentId
      )
      .sort((a, b) => (a.orderNum || 0) - (b.orderNum || 0))
      .map((it) => {
        const children = toNodes(it.id)
        return {
          value: it.itemCode,
          label: it.status === 1 ? it.itemName : `${it.itemName}（已停用）`,
          ...(it.status === 1 ? {} : { disabled: true }),
          ...(children.length ? { children } : {})
        }
      })
  return toNodes(null)
}

/**
 * 拉取证照类型级联树（每次实时拉取不缓存，字典改名/停用后立即生效）
 * @returns 级联选项，失败返回空数组
 */
export async function loadLicenseTypeTree(): Promise<LicenseTypeOption[]> {
  try {
    const { data } = await getDictItemList('licenseType')
    return buildTree(data?.list || [])
  } catch {
    return []
  }
}
