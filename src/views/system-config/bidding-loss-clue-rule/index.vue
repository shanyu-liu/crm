<!-- 招投标未中标线索生成规则配置页：设置项目结束前的天数窗口，未中标项目在窗口内自动生成跟进线索 -->
<template>
  <div class="bidding-loss-clue-rule">
    <ElCard shadow="never" class="config-card">
      <template #header><span class="card-title">招投标未中标线索生成规则</span></template>
      <ElForm :model="config" label-width="140px" class="config-form">
        <ElFormItem label="启用自动生成">
          <ElSwitch v-model="config.enabled" />
          <p class="rule-tip">关闭后系统不再为未中标项目自动生成跟进线索</p>
        </ElFormItem>

        <ElFormItem label="项目结束前天数">
          <ElInputNumber
            v-model="config.endDays"
            :min="1"
            :max="365"
            :step="1"
            step-strictly
            :disabled="!config.enabled"
            controls-position="right"
          />
          <span class="unit-text">天</span>
          <p class="rule-tip">
            项目结束时间前该天数内（含已结束），未中标项目登记归因时自动生成跟进线索；结束时间距今超过该天数则暂不生成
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
  import { reactive, ref, onMounted } from 'vue'
  import { ElMessage } from 'element-plus'
  import {
    getBiddingLossClueRule,
    saveBiddingLossClueRule,
    type BiddingLossClueRule
  } from '@/api/biddingLossClue'

  defineOptions({ name: 'BiddingLossClueRule' })

  // 招投标未中标线索生成规则（单例全局配置）
  const config = reactive<BiddingLossClueRule>({
    enabled: true,
    endDays: 90,
    remark: ''
  })
  const configLoading = ref(false)

  /** 加载规则配置 */
  async function loadConfig() {
    try {
      configLoading.value = true
      const { data } = await getBiddingLossClueRule()
      if (data) {
        config.enabled = data.enabled ?? true
        config.endDays = data.endDays ?? 90
        config.remark = data.remark ?? ''
      }
    } catch (error: any) {
      ElMessage.error(error.message || '获取规则配置失败')
    } finally {
      configLoading.value = false
    }
  }

  /** 保存前校验：启用时结束前天数必须为 1-365 的整数 */
  function validateConfig(): string | null {
    if (!config.enabled) return null
    const days = config.endDays
    if (!Number.isInteger(days) || days < 1 || days > 365) {
      return '请填写 1-365 之间的结束前天数'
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
      await saveBiddingLossClueRule({ ...config })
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
  .bidding-loss-clue-rule {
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
