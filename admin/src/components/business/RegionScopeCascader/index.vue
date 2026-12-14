<template>
  <!-- 切换单选/多选时重建级联，避免内部选中状态串用 -->
  <ElCascader
    :key="multiple ? 'multiple' : 'single'"
    :model-value="modelValue"
    :options="options"
    :props="{ checkStrictly: true, multiple }"
    filterable
    :collapse-tags="multiple"
    :collapse-tags-tooltip="multiple"
    :placeholder="multiple ? '可同时勾选多个省份或城市' : '请选择省份/城市'"
    style="width: 100%"
    @update:model-value="emit('update:modelValue', ($event || []) as RegionValue)"
  >
    <!-- 「（已配置）」只在下拉面板里提示，不拼进 label，避免已选值和多选标签也带上后缀 -->
    <template #default="{ data }">
      <span>{{ data.label }}{{ data.disabled ? '（已配置）' : '' }}</span>
    </template>
  </ElCascader>
</template>

<script setup lang="ts">
  // 省市级联选择：选项统一取 CHINA_REGIONS，可选到省或市；multiple 为多选。
  // occupied 中的地区已被其他配置占用，置灰并注明「已配置」；省级被占用时仍可展开选择其下城市
  import { computed } from 'vue'
  import { CHINA_REGIONS, type RegionNode } from '@/utils/constants/chinaRegion'
  import { regionKey } from './occupiedRegions'

  /** 单选为 [省] 或 [省, 市]；多选为其数组 */
  type RegionValue = string[] | string[][]

  /** 级联选项：省市节点补禁用标记 */
  interface RegionOption extends RegionNode {
    disabled?: boolean
    children?: RegionOption[]
  }

  const props = withDefaults(
    defineProps<{
      modelValue?: RegionValue
      multiple?: boolean
      /** 已占用地区键「省/市」（省级为「省/」） */
      occupied?: string[]
    }>(),
    {
      modelValue: () => [],
      multiple: false,
      occupied: () => []
    }
  )
  const emit = defineEmits<{ 'update:modelValue': [value: RegionValue] }>()

  /** 标记一个节点：被占用时禁用；「（已配置）」由模板插槽在下拉面板里追加，label 保持原值 */
  function markNode(node: RegionNode, used: boolean, children?: RegionOption[]): RegionOption {
    return {
      ...node,
      ...(children ? { children } : {}),
      disabled: used
    }
  }

  const options = computed<RegionOption[]>(() => {
    if (!props.occupied.length) return CHINA_REGIONS
    const used = new Set(props.occupied)
    return CHINA_REGIONS.map((province) =>
      markNode(
        province,
        used.has(regionKey(province.value)),
        province.children?.map((city) =>
          markNode(city, used.has(regionKey(province.value, city.value)))
        )
      )
    )
  })
</script>
