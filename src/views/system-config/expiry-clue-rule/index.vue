<!-- 合同到期线索生成规则配置页：设置合同结束时间前的提前天数，系统据此自动生成跟进线索 -->
<template>
  <div class="expiry-clue-rule">
    <ElCard shadow="never" class="config-card">
      <template #header><span class="card-title">合同到期线索生成规则</span></template>
      <ElForm :model="config" label-width="140px" class="config-form">
        <ElFormItem label="启用自动生成">
          <ElSwitch v-model="config.enabled" />
          <p class="rule-tip">关闭后系统不再自动生成合同到期跟进线索</p>
        </ElFormItem>

        <ElFormItem label="到期前提前天数">
          <ElInputNumber
            v-model="config.advanceDays"
            :min="1"
            :max="365"
            :step="1"
            step-strictly
            :disabled="!config.enabled"
            controls-position="right"
          />
          <span class="unit-text">天</span>
          <p class="rule-tip">
            合同结束时间前该天数内，系统自动为未生成过线索的合同生成跟进线索（已到期合同一并纳入）
          </p>
        </ElFormItem>

        <ElFormItem label="规则说明">
          <ElInput
            v-model="config.remark"
            type="textarea"
            :rows="2"
            maxlength="200"
            placeholder="补充说明该规则的适用场景"
            style="max-width: 480px"
          />
        </ElFormItem>

        <ElFormItem>
          <ElButton type="primary" :loading="configLoading" @click="handleSaveConfig"
            >保存配置</ElButton
          >
        </ElFormItem>
      </ElForm>
    </ElCard>
  </div>
</template>

<script setup lang="ts">
  // 合同到期线索生成规则配置页：维护单例规则（启用开关 + 到期前提前天数），
  // 系统据此在合同结束时间前 N 天自动生成跟进线索
  import { reactive, ref, onMounted } from 'vue'
  import { ElMessage } from 'element-plus'
  import {
    getExpiryClueRule,
    saveExpiryClueRule,
    type ExpiryClueRule
  } from '@/api/contractExpiryClue'

  defineOptions({ name: 'ExpiryClueRule' })

  // 合同到期线索生成规则（单例全局配置）
  const config = reactive<ExpiryClueRule>({
    enabled: true,
    advanceDays: 90,
    remark: ''
  })
  const configLoading = ref(false)

  /** 加载规则配置 */
  async function loadConfig() {
    try {
      configLoading.value = true
      const { data } = await getExpiryClueRule()
      if (data) {
        config.enabled = data.enabled ?? true
        config.advanceDays = data.advanceDays ?? 90
        config.remark = data.remark ?? ''
      }
    } catch (error: any) {
      ElMessage.error(error.message || '获取规则配置失败')
    } finally {
      configLoading.value = false
    }
  }

  /** 保存前校验：启用时提前天数必须为 1-365 的整数 */
  function validateConfig(): string | null {
    if (!config.enabled) return null
    const days = config.advanceDays
    if (!Number.isInteger(days) || days < 1 || days > 365) {
      return '请填写 1-365 之间的提前天数'
    }
    return null
  }

  /** 保存规则配置 */
  async function handleSaveConfig() {
    const errMsg = validateConfig()
    if (errMsg) {
      ElMessage.warning(errMsg)
      return
    }
    try {
      configLoading.value = true
      await saveExpiryClueRule({ ...config })
      ElMessage.success('配置保存成功')
    } catch (error: any) {
      ElMessage.error(error.message || '保存失败')
    } finally {
      configLoading.value = false
    }
  }

  onMounted(loadConfig)
</script>

<style lang="scss" scoped>
  .expiry-clue-rule {
    height: 100%;
    display: flex;
    flex-direction: column;
    gap: 16px;
    overflow: auto;

    .config-card {
      border: none !important;
      box-shadow: none !important;
      border-radius: 12px;
      flex-shrink: 0;

      .card-title {
        font-size: 15px;
        font-weight: 600;
        color: var(--el-text-color-primary);
      }
    }

    // 天数单位文字，紧随数字输入框
    .unit-text {
      margin-left: 8px;
      color: var(--el-text-color-regular);
    }

    // 规则说明提示文字
    .rule-tip {
      margin: 8px 0 0;
      font-size: 12px;
      color: var(--el-text-color-secondary);
    }
  }
</style>
