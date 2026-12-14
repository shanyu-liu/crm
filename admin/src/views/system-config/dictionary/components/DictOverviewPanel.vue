<!-- 字典概览面板：选中字典后常驻展示字段类型预览、已绑定字段位置、参与的枚举映射三块摘要 -->
<template>
  <div class="dict-overview" v-loading="loading">
    <!-- 字段类型 + 样式预览 -->
    <section class="overview-block">
      <div class="block-head">
        <span class="block-title">控件类型</span>
        <ElTag size="small" type="warning" disable-transitions>
          {{ FIELD_TYPE_LABEL_MAP[fieldType] }}
        </ElTag>
      </div>
      <FieldTypePreview
        :field-type="fieldType"
        :file-formats="fileFormats"
        :sample-items="sampleItems"
        :searchable="searchable"
      />
    </section>

    <!-- 字段位置配置摘要 -->
    <section class="overview-block">
      <div class="block-head">
        <span class="block-title">字段位置配置</span>
        <span class="block-count">已绑定 {{ placements.length }} 处</span>
        <ElButton link type="primary" size="small" @click="emit('open-placement')">
          管理位置
        </ElButton>
      </div>
      <div v-if="placements.length" class="placement-list">
        <div v-for="p in placements" :key="p.id" class="placement-item">
          <span class="placement-path">
            {{ p.menuName }} / {{ p.subPageName }} / {{ p.subModuleName }}
          </span>
          <ElTag :type="p.required === 1 ? 'danger' : 'info'" size="small" disable-transitions>
            {{ p.required === 1 ? '必填' : '非必填' }}
          </ElTag>
          <ElTag
            v-if="p.status !== 1"
            type="info"
            size="small"
            disable-transitions
            class="disabled-tag"
          >
            已停用
          </ElTag>
        </div>
      </div>
      <span v-else class="empty-hint">该字段暂未绑定到任何位置</span>
    </section>

    <!-- 枚举映射配置摘要 -->
    <section class="overview-block">
      <div class="block-head">
        <span class="block-title">枚举映射配置</span>
        <span class="block-count">参与 {{ mappings.length }} 条</span>
        <ElButton link type="primary" size="small" @click="emit('open-mapping')">
          管理映射
        </ElButton>
      </div>
      <div v-if="mappings.length" class="mapping-list">
        <div v-for="m in mappings" :key="m.id" class="mapping-item">
          <span class="mapping-name">{{ m.mappingName }}</span>
          <ElTag
            :type="m.roleType === 'parent' ? 'success' : 'primary'"
            size="small"
            disable-transitions
          >
            {{ m.roleType === 'parent' ? '作为上级' : '作为下级' }}
          </ElTag>
          <span class="mapping-count">{{ m.mappingItems?.length || 0 }} 条明细</span>
          <ElTag
            v-if="m.status !== 1"
            type="info"
            size="small"
            disable-transitions
            class="disabled-tag"
          >
            已停用
          </ElTag>
        </div>
      </div>
      <span v-else class="empty-hint">该字段暂未参与任何枚举映射</span>
    </section>
  </div>
</template>

<script setup lang="ts">
  import { ref, computed, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import {
    getFieldGroupPlacementList,
    getDictMappingList,
    getDictItemList,
    FIELD_TYPE_LABEL_MAP,
    type DictFieldType,
    type DictGroupPlacement,
    type DictMapping
  } from '@/api/dictionary'
  import { errorText } from '@/utils/errorText'
  import FieldTypePreview from './FieldTypePreview.vue'

  /** 参与映射的角色（当前字典是上级还是下级） */
  type MappingWithRole = DictMapping & { roleType: 'parent' | 'child' }

  const props = defineProps<{
    /** 当前字典编码（为空时不加载概览；字典项、映射查询键的兜底） */
    dictCode: string
    /** 字典项归属键：配了枚举字典为 enumCode，否则同 dictCode（查字典项、映射用） */
    dictKey?: string
    /** 当前字典字段类型 */
    fieldType: DictFieldType
    /** file 类型允许的文件格式 */
    fileFormats?: string[]
    /** select 类型是否可搜索：1 可检索 / 0 仅下拉 */
    searchable?: number
    /**
     * 当前字段定义 id：按它汇总该业务字段全部定义的位置绑定（与位置配置弹窗同一口径）。
     * 不按编码查——同名编码会串位（如「状态」会列出含费用/归档/启用状态的绑定）
     */
    definitionId: number | null
  }>()

  const emit = defineEmits<{
    'open-placement': []
    'open-mapping': []
  }>()

  // 字典项与映射的查询键，未传时退回字段编码
  const itemKey = computed(() => props.dictKey || props.dictCode)

  const loading = ref(false)
  const placements = ref<DictGroupPlacement[]>([])
  const mappings = ref<MappingWithRole[]>([])
  // 下拉类型的示例选项（真实启用字典项，最多取 5 个用于预览）
  const sampleItems = ref<string[]>([])

  /** 加载当前字典的位置绑定、参与映射、示例字典项 */
  async function loadOverview() {
    if (!props.dictCode) {
      placements.value = []
      mappings.value = []
      sampleItems.value = []
      return
    }
    loading.value = true
    try {
      const definitionId = props.definitionId
      const [placementRes, mappingRes] = await Promise.all([
        definitionId != null ? getFieldGroupPlacementList(definitionId) : null,
        getDictMappingList({ dictCode: itemKey.value })
      ])
      placements.value = placementRes?.data?.list || []
      // 标注当前字典在每条映射中的角色（上级/下级）
      mappings.value = (mappingRes.data?.list || []).map((m) => ({
        ...m,
        roleType: m.parentDictCode === itemKey.value ? 'parent' : 'child'
      }))
      // 仅下拉类型加载示例项供预览
      sampleItems.value = props.fieldType === 'select' ? await loadSampleItems() : []
    } catch (error: unknown) {
      ElMessage.error(errorText(error, '获取字典概览失败'))
    } finally {
      loading.value = false
    }
  }

  /** 加载启用字典项名称作为下拉预览示例 */
  async function loadSampleItems() {
    try {
      const { data } = await getDictItemList(itemKey.value)
      return (data?.list || [])
        .filter((it) => it.status === 1)
        .slice(0, 5)
        .map((it) => it.itemName)
    } catch {
      return []
    }
  }

  // 切换字典、类型或定义变化时刷新概览
  watch(() => [props.dictCode, itemKey.value, props.fieldType, props.definitionId], loadOverview, {
    immediate: true
  })

  // 暴露刷新方法，供父级在位置/映射配置变更后主动刷新
  defineExpose({ refresh: loadOverview })
</script>

<style lang="scss" scoped>
  .dict-overview {
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 16px;
    margin-bottom: 16px;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 10px;
    background-color: var(--el-fill-color-blank);

    .overview-block {
      .block-head {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 10px;

        .block-title {
          font-size: 14px;
          font-weight: 600;
        }

        // 数量说明推到操作按钮左侧
        .block-count {
          font-size: 12px;
          color: var(--el-text-color-secondary);
          margin-right: auto;
        }
      }

      .placement-list,
      .mapping-list {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }

      .placement-item,
      .mapping-item {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 13px;
        color: var(--el-text-color-primary);

        .placement-path,
        .mapping-name {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .mapping-count {
          font-size: 12px;
          color: var(--el-text-color-secondary);
        }

        // 停用标签不抢视觉重心
        .disabled-tag {
          opacity: 0.8;
        }
      }

      .empty-hint {
        font-size: 12px;
        color: var(--el-text-color-secondary);
      }
    }
  }
</style>
