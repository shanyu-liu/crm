// 编排页属性面板保存：字段定义层（名称/提示语/默认值/校验）、位置绑定层（必填/占列宽度）、
// 容器层（分组标题）（从编排页 index.vue 拆出，控制单文件行数）
import type { Ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  updateDictDefinition,
  updateFieldPlacement,
  type DictDefinition,
  type FieldValidation,
  type PlacementFieldItem
} from '@/api/dictionary'
import { errorText } from '@/utils/errorText'

/** 字段属性保存载荷（字典分类层：标题/提示语/默认值/校验） */
export interface SaveFieldPayload {
  defId: number | null
  dictCode: string
  dictName: string
  placeholder: string
  defaultValue: PlacementFieldItem['defaultValue']
  validation: FieldValidation | null
}

/** 属性保存依赖的编排页状态 */
export interface PropertySaveDeps {
  /** 画布上已绑定到该位置的节点，保存成功后局部回写 */
  canvasFields: Ref<PlacementFieldItem[]>
  /** 全量字段定义（左侧字段库数据源），改名后同步 */
  allDefinitions: Ref<DictDefinition[]>
  /** 字段属性 / 分组标题保存失败时回调（让属性面板草稿快照失效，离开前重试） */
  onSaveFailed?: () => void
}

/**
 * 编排页属性面板保存集合
 * @param deps 编排页状态
 * @returns 供属性面板保存事件绑定的处理函数，以及等待进行中保存结束的 waitPendingSaves
 */
export function usePropertySave(deps: PropertySaveDeps) {
  const { canvasFields, allDefinitions, onSaveFailed } = deps

  // 进行中的保存请求：离开页面时 flush 发出的保存可能还没返回，再次进入须等它们结束再重拉画布
  const pendingSaves = new Set<Promise<void>>()

  /** 包装保存函数，登记其进行中的请求（各保存函数内部已兜住异常，登记的 Promise 不会 reject） */
  function tracked<A extends unknown[]>(fn: (...args: A) => Promise<void>) {
    return (...args: A): Promise<void> => {
      const task = fn(...args)
      pendingSaves.add(task)
      void task.finally(() => pendingSaves.delete(task))
      return task
    }
  }

  /** 等待当前所有进行中的保存请求结束 */
  async function waitPendingSaves(): Promise<void> {
    await Promise.all([...pendingSaves])
  }

  /** 保存字段属性（字典分类层：标题/提示语/默认值） */
  async function saveField(payload: SaveFieldPayload) {
    // 用位置项自带的 defId 定位定义。此前按 dictCode 在 allDefinitions 里反查有两个坑：
    // 一是 dictCode 不唯一（status/name 等跨模块复用），会改到别模块的同名定义；
    // 二是 allDefinitions 曾只取前 200 条（现已分页取全量），按 defId 定位仍是唯一可靠口径
    if (!payload.defId) {
      // 数据本身缺关联，重试必然再失败，不让快照失效，避免离开时重复报错
      ElMessage.error('该字段缺少字段定义关联，无法保存')
      return
    }
    try {
      await updateDictDefinition({
        id: payload.defId,
        dictName: payload.dictName,
        placeholder: payload.placeholder,
        defaultValue: payload.defaultValue,
        validation: payload.validation
      })
      // 局部更新画布字段展示，避免整表刷新丢失选中。
      // 同一定义可被本位置多次绑定，按 defId 全量更新而非只改首个命中
      canvasFields.value
        .filter((f) => f.defId === payload.defId)
        .forEach((f) => {
          f.dictName = payload.dictName
          f.placeholder = payload.placeholder
          f.defaultValue = payload.defaultValue
          f.validation = payload.validation
        })
      // 同步引用弹窗的字段名（该列表可能未包含此定义，命中才更新）
      const listed = allDefinitions.value.find((d) => d.id === payload.defId)
      if (listed) listed.dictName = payload.dictName
      ElMessage.success('已保存')
    } catch (error: unknown) {
      ElMessage.error(errorText(error, '保存字段属性失败'))
      onSaveFailed?.()
    }
  }

  /** 保存位置属性（位置绑定层：必填 + 占列宽度） */
  async function savePlacement(payload: { id: number; required: number; colSpan: number }) {
    try {
      await updateFieldPlacement(payload)
      const field = canvasFields.value.find((f) => f.id === payload.id)
      if (field) {
        field.required = payload.required
        field.colSpan = payload.colSpan
      }
      ElMessage.success('已保存')
    } catch (error: unknown) {
      ElMessage.error(errorText(error, '保存字段布局失败'))
    }
  }

  /** 保存容器属性（位置绑定层：分组标题） */
  async function saveContainer(payload: { id: number; title: string }) {
    try {
      await updateFieldPlacement(payload)
      const node = canvasFields.value.find((f) => f.id === payload.id)
      if (node) node.title = payload.title
      ElMessage.success('已保存')
    } catch (error: unknown) {
      ElMessage.error(errorText(error, '保存分组标题失败'))
      onSaveFailed?.()
    }
  }

  return {
    handleSaveField: tracked(saveField),
    handleSavePlacement: tracked(savePlacement),
    handleSaveContainer: tracked(saveContainer),
    waitPendingSaves
  }
}
