// 编排页画布操作：拖入绑定字段、新增分组、移除绑定、拖拽排序（从编排页 index.vue 拆出，控制单文件行数）
import type { Ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  addFieldPlacement,
  deleteFieldPlacement,
  sortFieldPlacements,
  type FieldsByLocationParams,
  type PlacementFieldItem
} from '@/api/dictionary'
import { supportsPlacementField } from '@/config/placementFieldSupport'
import { errorText } from '@/utils/errorText'

/** 当前位置六字段：三级编码 + 各级显示名，新增绑定时随请求携带 */
export interface ResolvedLocation extends FieldsByLocationParams {
  menuName: string
  subPageName: string
  subModuleName: string
}

/** 画布操作依赖的编排页状态 */
export interface CanvasActionDeps {
  /** 画布上已绑定到该位置的节点 */
  canvasFields: Ref<PlacementFieldItem[]>
  /** 当前选中的画布节点 id */
  selectedId: Ref<number | null>
  /** 画布加载态 */
  loading: Ref<boolean>
  /** 重新拉取当前位置的画布数据 */
  fetchData: () => Promise<void>
  /** 解析当前位置六字段 */
  resolveLocation: () => ResolvedLocation
}

/** 画布操作集合：供画布事件绑定的处理函数 */
export interface CanvasActions {
  handleAddField: (e: { newIndex?: number }) => Promise<void>
  handleAddGroup: () => Promise<void>
  handleRemove: (row: PlacementFieldItem) => Promise<void>
  handleSort: () => Promise<void>
}

/**
 * 画布节点的稳定排序键：字段用 dictCode（唯一），容器无 dictCode 用 id 派生键。
 * 容器 dictCode 为空，若直接用 dictCode 排序会与其他空 dictCode 冲突，故单独派生。
 */
function nodeKey(f: Pick<PlacementFieldItem, 'id' | 'dictCode'> | undefined): string {
  return f?.dictCode ? f.dictCode : `__id_${f?.id}`
}

/**
 * 编排页画布操作集合
 * @param deps 编排页状态与数据加载方法
 * @returns 供画布事件绑定的处理函数
 */
export function useCanvasActions(deps: CanvasActionDeps): CanvasActions {
  const { canvasFields, selectedId, loading, fetchData, resolveLocation } = deps

  /** 按期望的节点键顺序重排画布并批量保存（落点位置生效，兼容字段与容器混排） */
  async function persistOrder(desiredKeys: string[]) {
    canvasFields.value.sort(
      (a, b) => desiredKeys.indexOf(nodeKey(a)) - desiredKeys.indexOf(nodeKey(b))
    )
    const orders = canvasFields.value.map((f, index) => ({ id: f.id, orderNum: index + 1 }))
    await sortFieldPlacements(orders)
  }

  /**
   * 从左侧已有字段库拖入画布 = 把该字段绑定到当前位置（不新建字典分类）
   * 拖入项携带 dictCode 引用标记，落点位置即字段顺序
   */
  async function handleAddField(e: { newIndex?: number }) {
    // newIndex 缺失（边缘场景）：克隆项可能已被塞入画布，刷新还原避免遗留幽灵节点
    if (e.newIndex == null) {
      await fetchData()
      return
    }
    // 拖入的克隆项未必完整，按可能缺失处理
    const raw = canvasFields.value[e.newIndex] as PlacementFieldItem | undefined
    const dictCode: string | undefined = raw?.dictCode
    // 无 dictCode 视为异常拖入，刷新还原画布
    if (!dictCode) {
      await fetchData()
      return
    }
    if (!supportsPlacementField(resolveLocation(), dictCode)) {
      ElMessage.warning('该位置不支持该字段，无法绑定')
      await fetchData()
      return
    }
    // 重复绑定守卫：同 dictCode 已在画布（除刚拖入项外仍有同码项），撤销此次拖入
    if (canvasFields.value.filter((f) => f.dictCode === dictCode).length > 1) {
      ElMessage.warning('该字段已绑定到当前位置')
      await fetchData()
      return
    }
    // 记录落点后的期望顺序（含刚拖入项），绑定成功后据此重排。
    // 拖入项已携带真实 dictCode，nodeKey 可直接取得稳定键。
    const desiredKeys = canvasFields.value.map((f) => nodeKey(f))
    loading.value = true
    // 绑定是否成功：绑定本身失败与后续重排失败区分提示
    let bindingSucceeded = false
    try {
      // 只建位置绑定，把已有字段绑定到当前位置
      await addFieldPlacement({ dictCode, ...resolveLocation() })
      bindingSucceeded = true
      // 绑定成功后的收尾（刷新+重排），失败仅提示排序未生效
      await fetchData()
      await persistOrder(desiredKeys)
      // 自动选中新绑定字段，方便立即配置
      selectedId.value = canvasFields.value.find((f) => f.dictCode === dictCode)?.id ?? null
      ElMessage.success('已绑定字段到该位置')
    } catch (error: unknown) {
      if (!bindingSucceeded) {
        ElMessage.error(errorText(error, '绑定字段失败'))
      } else {
        // 绑定已成功，仅重排/刷新出错：字段已落位，仅提示排序未生效
        ElMessage.warning('字段已绑定，但排序未生效，可手动拖动调整')
      }
      await fetchData()
    } finally {
      loading.value = false
    }
  }

  /** 新增分组：在当前位置末尾建一个分组标题容器节点，建好后选中便于改标题 */
  async function handleAddGroup() {
    loading.value = true
    try {
      const { data } = await addFieldPlacement({
        dictCode: '',
        nodeType: 'group',
        title: '新分组',
        ...resolveLocation()
      })
      await fetchData()
      selectedId.value = data?.id ?? null
      ElMessage.success('已新增分组')
    } catch (error: unknown) {
      ElMessage.error(errorText(error, '新增分组失败'))
    } finally {
      loading.value = false
    }
  }

  /** 移除字段 = 解除该字段在当前位置的绑定 */
  async function handleRemove(row: PlacementFieldItem) {
    try {
      await ElMessageBox.confirm(
        `确定移除字段「${row.dictName}」吗？仅解除其在当前位置的绑定，字段定义保留`,
        '提示',
        { type: 'warning' }
      )
    } catch {
      // 用户取消确认，直接返回，不触发任何请求
      return
    }
    loading.value = true
    try {
      await deleteFieldPlacement(row.id)
      if (selectedId.value === row.id) selectedId.value = null
      ElMessage.success('已移除字段')
    } catch (error: unknown) {
      ElMessage.error(errorText(error, '移除失败'))
    } finally {
      await fetchData()
      loading.value = false
    }
  }

  /** 画布内拖拽调整顺序 = 批量保存显示顺序 */
  async function handleSort() {
    const orders = canvasFields.value.map((f, index) => ({ id: f.id, orderNum: index + 1 }))
    loading.value = true
    try {
      await sortFieldPlacements(orders)
      ElMessage.success('字段顺序已保存')
    } catch (error: unknown) {
      ElMessage.error(errorText(error, '保存排序失败'))
      await fetchData()
    } finally {
      loading.value = false
    }
  }

  return { handleAddField, handleAddGroup, handleRemove, handleSort }
}
