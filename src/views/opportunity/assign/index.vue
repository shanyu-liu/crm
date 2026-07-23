<!-- 商机分配页面：按不同分配规则配置各自的人员 -->
<template>
  <div class="opportunity-assign">
    <!-- 分配规则配置卡片 -->
    <ElCard shadow="never" class="config-card">
      <template #header><span class="card-title">分配规则配置</span></template>
      <ElForm :model="config" label-width="120px" class="config-form annot-oppo-assign-field-config-form">
        <ElFormItem label="启用自动分配">
          <ElSwitch v-model="config.enabled" />
        </ElFormItem>
        <ElFormItem label="分配规则">
          <ElRadioGroup v-model="config.ruleType" :disabled="!config.enabled">
            <ElRadio :value="1">轮流分配</ElRadio>
            <ElRadio :value="2">按地域</ElRadio>
            <ElRadio :value="3">按负载均衡</ElRadio>
            <ElRadio :value="4">按客户归属</ElRadio>
          </ElRadioGroup>
        </ElFormItem>

        <!-- 轮流分配：有序参与人员列表 -->
        <ElFormItem v-if="config.ruleType === 1" label="参与人员">
          <div class="rule-block">
            <ElSelect
              v-model="config.rotationParticipants"
              multiple
              filterable
              collapse-tags
              collapse-tags-tooltip
              placeholder="按顺序选择参与轮流分配的市场人员"
              :disabled="!config.enabled"
              style="width: 100%; max-width: 480px"
            >
              <ElOption v-for="u in userOptions" :key="u.id" :label="u.name" :value="u.id" />
            </ElSelect>
            <p class="rule-tip">系统按所选人员顺序依次轮流指派新商机</p>
          </div>
        </ElFormItem>

        <!-- 按地域：地域→人员映射，可增删行 -->
        <ElFormItem v-else-if="config.ruleType === 2" label="地域人员配置">
          <div class="rule-block region-block">
            <div v-for="(item, index) in config.regionAssignments" :key="index" class="region-row">
              <ElCascader
                v-model="item.regionPath"
                :options="CHINA_REGIONS"
                :props="regionCascaderProps"
                filterable
                clearable
                placeholder="选择省 / 市"
                :disabled="!config.enabled"
                class="region-select"
              />
              <ElSelect
                v-model="item.userIds"
                multiple
                filterable
                collapse-tags
                collapse-tags-tooltip
                placeholder="选择该地域对应人员"
                :disabled="!config.enabled"
                class="region-users"
              >
                <ElOption v-for="u in userOptions" :key="u.id" :label="u.name" :value="u.id" />
              </ElSelect>
              <ElButton
                link
                type="danger"
                :disabled="!config.enabled"
                @click="removeRegionRow(index)"
              >
                删除
              </ElButton>
            </div>
            <ElButton :icon="Plus" :disabled="!config.enabled" @click="addRegionRow"
              >添加地域</ElButton
            >
            <p class="rule-tip">商机按其所属地域匹配到对应人员，同地域多人时轮流分配</p>
          </div>
        </ElFormItem>

        <!-- 负载均衡：参与人员列表 -->
        <ElFormItem v-else-if="config.ruleType === 3" label="参与人员">
          <div class="rule-block">
            <ElSelect
              v-model="config.loadBalanceParticipants"
              multiple
              filterable
              collapse-tags
              collapse-tags-tooltip
              placeholder="选择参与负载均衡的市场人员"
              :disabled="!config.enabled"
              style="width: 100%; max-width: 480px"
            >
              <ElOption v-for="u in userOptions" :key="u.id" :label="u.name" :value="u.id" />
            </ElSelect>
            <p class="rule-tip">系统将新商机分配给当前在手商机数最少的人员</p>
          </div>
        </ElFormItem>

        <!-- 客户归属：无归属兜底人员 -->
        <ElFormItem v-else-if="config.ruleType === 4" label="兜底人员">
          <div class="rule-block">
            <ElSelect
              v-model="config.ownershipFallback"
              multiple
              filterable
              collapse-tags
              collapse-tags-tooltip
              placeholder="选择客户无归属时的兜底人员"
              :disabled="!config.enabled"
              style="width: 100%; max-width: 480px"
            >
              <ElOption v-for="u in userOptions" :key="u.id" :label="u.name" :value="u.id" />
            </ElSelect>
            <p class="rule-tip">优先分配给客户已有负责人，无归属时在兜底人员中轮流分配</p>
          </div>
        </ElFormItem>

        <ElFormItem label="规则说明">
          <ElInput
            v-model="config.remark"
            type="textarea"
            :rows="2"
            maxlength="200"
            placeholder="补充说明分配规则"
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
  import { ref, reactive, onMounted } from 'vue'
  import { ElMessage } from 'element-plus'
  import { Plus } from '@element-plus/icons-vue'
  import { getAssignConfig, saveAssignConfig, type AssignConfig } from '@/api/opportunity'
  import { getUserList } from '@/api/organization'
  import { CHINA_REGIONS, formatRegionPath } from '@/utils/constants/chinaRegion'

  defineOptions({ name: 'OpportunityAssign' })

  interface UserOption {
    id: number
    name: string
  }

  // 级联选择配置：checkStrictly 允许仅选到省，也可继续选到市
  const regionCascaderProps = {
    expandTrigger: 'hover' as const,
    checkStrictly: true
  }

  const userOptions = ref<UserOption[]>([])

  // 分配规则配置：每种规则各自独立的人员配置
  const config = reactive<AssignConfig>({
    enabled: true,
    ruleType: 1,
    rotationParticipants: [],
    regionAssignments: [],
    loadBalanceParticipants: [],
    ownershipFallback: [],
    remark: ''
  })
  const configLoading = ref(false)

  /** 加载市场人员选项 */
  async function loadUsers() {
    try {
      const { data } = await getUserList({ page: 1, pageSize: 100 })
      userOptions.value = (data?.list || []).map((u: any) => ({ id: u.id, name: u.name }))
    } catch {
      userOptions.value = []
    }
  }

  /** 加载分配规则配置 */
  async function loadConfig() {
    try {
      configLoading.value = true
      const { data } = await getAssignConfig()
      if (data) {
        config.enabled = data.enabled ?? true
        config.ruleType = data.ruleType ?? 1
        config.rotationParticipants = data.rotationParticipants ?? []
        config.regionAssignments = data.regionAssignments ?? []
        config.loadBalanceParticipants = data.loadBalanceParticipants ?? []
        config.ownershipFallback = data.ownershipFallback ?? []
        config.remark = data.remark ?? ''
      }
    } catch (error: any) {
      ElMessage.error(error.message || '获取分配配置失败')
    } finally {
      configLoading.value = false
    }
  }

  /** 添加一行地域配置 */
  function addRegionRow() {
    config.regionAssignments.push({ regionPath: [], userIds: [] })
  }

  /** 删除一行地域配置 */
  function removeRegionRow(index: number) {
    config.regionAssignments.splice(index, 1)
  }

  /**
   * 检测省市配置是否存在上下级重叠（某条路径是另一条路径的前缀）
   * 例如同时配置 ['广东省'] 与 ['广东省','广州市']
   * @param paths 所有地域路径
   * @returns 被上级覆盖的路径文本，无重叠时返回 null
   */
  function findRegionOverlap(paths: string[][]): string | null {
    for (let i = 0; i < paths.length; i++) {
      for (let j = 0; j < paths.length; j++) {
        if (i === j) continue
        const parent = paths[i]
        const child = paths[j]
        // parent 更短且是 child 的前缀 → child 被 parent 覆盖
        if (parent.length < child.length && parent.every((v, k) => v === child[k])) {
          return formatRegionPath(child)
        }
      }
    }
    return null
  }

  /** 保存前按当前规则类型校验对应配置 */
  function validateConfig(): string | null {
    if (!config.enabled) return null
    if (config.ruleType === 1 && config.rotationParticipants.length === 0) {
      return '请选择参与轮流分配的人员'
    }
    if (config.ruleType === 2) {
      if (config.regionAssignments.length === 0) return '请至少配置一个地域'
      const invalid = config.regionAssignments.some(
        (r) => !r.regionPath || r.regionPath.length === 0 || r.userIds.length === 0
      )
      if (invalid) return '每个地域都需要选择省/市和对应人员'
      // 同一地域不能重复配置，避免出现互相冲突的映射（按完整省市路径判重）
      const regionKeys = config.regionAssignments.map((r) => formatRegionPath(r.regionPath))
      if (new Set(regionKeys).size !== regionKeys.length) return '同一地域不能重复配置'
      // 省与其下属市不能同时配置，否则该市商机存在省/市规则歧义
      const overlap = findRegionOverlap(config.regionAssignments.map((r) => r.regionPath))
      if (overlap) return `地域范围重叠：「${overlap}」已被上级省份覆盖，请勿同时配置`
    }
    if (config.ruleType === 3 && config.loadBalanceParticipants.length === 0) {
      return '请选择参与负载均衡的人员'
    }
    if (config.ruleType === 4 && config.ownershipFallback.length === 0) {
      return '请选择无归属时的兜底人员'
    }
    return null
  }

  /** 保存分配规则配置 */
  async function handleSaveConfig() {
    const errMsg = validateConfig()
    if (errMsg) {
      ElMessage.warning(errMsg)
      return
    }
    try {
      configLoading.value = true
      await saveAssignConfig({ ...config })
      ElMessage.success('配置保存成功')
    } catch (error: any) {
      ElMessage.error(error.message || '保存失败')
    } finally {
      configLoading.value = false
    }
  }

  onMounted(() => {
    loadUsers()
    loadConfig()
  })
</script>

<style lang="scss" scoped>
  .opportunity-assign {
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

    // 规则配置区块
    .rule-block {
      width: 100%;

      .rule-tip {
        margin: 8px 0 0;
        font-size: 12px;
        color: var(--el-text-color-secondary);
      }
    }

    // 地域映射行
    .region-block {
      max-width: 640px;

      .region-row {
        display: flex;
        gap: 12px;
        align-items: center;
        margin-bottom: 12px;

        .region-select {
          width: 240px;
          flex-shrink: 0;
        }

        .region-users {
          flex: 1;
        }
      }
    }
  }
</style>
