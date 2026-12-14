<!-- 字段转换配置启停项：在线索规则页查看并启停对应的字段转换配置；规则启用而配置缺失或停用时提示不会生成线索 -->
<template>
  <ElFormItem label="字段转换配置">
    <div class="conversion-switch">
      <div class="control-line">
        <template v-if="config">
          <span class="config-name">{{ config.name }}</span>
          <ElSwitch
            :model-value="config.status === 1"
            :loading="toggling"
            :disabled="disabled"
            @update:model-value="handleToggle"
          />
        </template>
        <span v-else-if="loadFailed" class="config-name">读取失败，配置状态未知，请刷新重试</span>
        <span v-else-if="!loading" class="config-name">未配置</span>
      </div>
      <p class="rule-tip">生成线索时按该配置带出线索字段；停用后本规则不生成线索，切换即时生效</p>
      <ElAlert
        v-if="warning"
        class="warn-tip"
        :title="warning"
        type="warning"
        :closable="false"
        show-icon
      />
    </div>
  </ElFormItem>
</template>

<script setup lang="ts">
  import { computed, onMounted, ref } from 'vue'
  import { ElMessage } from 'element-plus'
  import {
    getEntityConversionList,
    toggleEntityConversionStatus,
    type EntityConversion
  } from '@/api/entityConversion'

  defineOptions({ name: 'ConversionConfigSwitch' })

  const props = defineProps<{
    /** 来源实体，如 contract、bidding */
    sourceEntity: string
    /** 触发场景，如 expiry、bidFail */
    triggerScene: string
    /** 目标实体，如 clue */
    targetEntity: string
    /** 所在规则是否启用自动生成：只有启用时才需要提示配置缺失或停用 */
    ruleEnabled: boolean
    /** 无启停权限时禁用开关（由所在规则页按按钮权限传入），缺省可操作 */
    disabled?: boolean
  }>()

  const config = ref<EntityConversion | null>(null)
  // 初值为 true：首次渲染早于 onMounted 取数，避免瞬间误报「未配置」
  const loading = ref(true)
  const loadFailed = ref(false)
  const toggling = ref(false)

  // 规则启用但转换配置缺失或停用时线索不会生成，需当场提示；读取失败已单独报错，不再误报「未找到」
  const warning = computed(() => {
    if (!props.ruleEnabled || loading.value || loadFailed.value) return ''
    if (!config.value) return '未找到对应的字段转换配置，启用自动生成也不会生成线索'
    if (config.value.status !== 1) {
      return `字段转换配置「${config.value.name}」已停用，启用自动生成也不会生成线索，请先启用该配置`
    }
    return ''
  })

  /** 按「来源实体 + 触发场景 + 目标实体」取对应的转换配置（不论启停） */
  async function loadConfig() {
    loading.value = true
    loadFailed.value = false
    try {
      const { data } = await getEntityConversionList({
        sourceEntity: props.sourceEntity,
        page: 1,
        pageSize: 100
      })
      const list = Array.isArray(data?.list) ? data.list : []
      config.value =
        list.find(
          (c) => c.triggerScene === props.triggerScene && c.targetEntity === props.targetEntity
        ) || null
    } catch {
      // 错误提示已由 http 层统一弹出，这里只记录失败状态，避免重复提示
      loadFailed.value = true
    } finally {
      loading.value = false
    }
  }

  /** 启停转换配置：即时生效，失败时开关保持原状态 */
  async function handleToggle(value: string | number | boolean) {
    const cfg = config.value
    if (!cfg || toggling.value) return
    const status: 0 | 1 = value ? 1 : 0
    toggling.value = true
    try {
      await toggleEntityConversionStatus(cfg.id, status)
      cfg.status = status
      ElMessage.success(status === 1 ? '字段转换配置已启用' : '字段转换配置已停用')
    } catch {
      // 错误提示已由 http 层统一弹出；开关为受控写法，失败时自动回到原状态
    } finally {
      toggling.value = false
    }
  }

  onMounted(loadConfig)
</script>

<style lang="scss" scoped>
  .conversion-switch {
    width: 100%;
    min-width: 0;
  }

  // 与规则页其余配置项的控件行、说明文字保持同一排版
  .control-line {
    display: flex;
    min-height: 32px;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
  }

  .config-name {
    color: var(--el-text-color-regular);
  }

  .rule-tip {
    max-width: 760px;
    margin: 6px 0 0;
    color: var(--el-text-color-secondary);
    font-size: 13px;
    line-height: 1.6;
  }

  .warn-tip {
    max-width: 760px;
    margin-top: 8px;
  }
</style>
