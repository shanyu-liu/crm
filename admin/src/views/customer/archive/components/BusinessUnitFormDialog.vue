<!-- 甲方经营单元新增/编辑表单：字段与顺序由「客户详情 / 经营单元基本信息」编排决定，
     上级单元树与状态开关走字段插槽（树需按当前客户过滤并排除自身子树防环）。
     嵌在客户详情抽屉内，按既有约定保留弹窗形态不叠抽屉。 -->
<template>
  <ElDialog
    :model-value="props.open"
    :title="isEditing ? '编辑经营单元' : '新增经营单元'"
    width="720px"
    append-to-body
    @update:model-value="emit('update:open', $event)"
    @closed="handleClosed"
  >
    <DynamicFormRuntime
      ref="runtimeRef"
      class="bu-form"
      menu="customer"
      sub-page="customer_detail"
      sub-module="business_unit_form"
      label-width="100px"
      @loaded="onLoaded"
    >
      <!-- 上级单元：同客户下的单元树，编辑态排除自身及自身子树防环 -->
      <template #field:parentId="{ value, set }">
        <ElTreeSelect
          filterable
          :model-value="value == null ? null : Number(value)"
          :data="parentTreeOptions"
          :props="{ label: 'name' }"
          node-key="id"
          placeholder="请选择上级单元（可空）"
          clearable
          check-strictly
          :render-after-expand="false"
          style="width: 100%"
          @update:model-value="set($event)"
        />
      </template>

      <!-- 状态：启用/停用开关，停用后合同表单不再可选该单元 -->
      <template #field:status="{ value, set }">
        <ElSwitch
          :model-value="value === 1"
          active-text="启用"
          inactive-text="停用"
          @update:model-value="set($event ? 1 : 0)"
        />
      </template>
    </DynamicFormRuntime>

    <template #footer>
      <ElButton @click="emit('update:open', false)">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">确定</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { ref, computed, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import {
    getBusinessUnitTree,
    addBusinessUnit,
    updateBusinessUnit,
    type CustomerBusinessUnit,
    type BusinessUnitTreeNode
  } from '@/api/customerBusinessUnit'

  defineOptions({ name: 'BusinessUnitFormDialog' })

  const props = defineProps<{
    open: boolean
    customerId: number | null
    /** 编辑目标；为空即新增 */
    editData: CustomerBusinessUnit | null
    /** 「新增下级」入口带入的上级单元 ID，新增态用作默认值 */
    defaultParentId: number | null
  }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  const submitting = ref(false)
  const unitTree = ref<BusinessUnitTreeNode[]>([])

  const isEditing = computed(() => !!props.editData?.id)

  /**
   * 上级单元候选树：编辑态剪掉自身所在子树
   *
   * 服务端也会拦循环引用，这里剪树是为了让用户压根选不到——只靠服务端报错
   * 会让用户先填完再被打回
   */
  const parentTreeOptions = computed<BusinessUnitTreeNode[]>(() => {
    const selfId = props.editData?.id
    if (!selfId) return unitTree.value
    const prune = (nodes: BusinessUnitTreeNode[]): BusinessUnitTreeNode[] =>
      nodes.filter((n) => n.id !== selfId).map((n) => ({ ...n, children: prune(n.children || []) }))
    return prune(unitTree.value)
  })

  /** 拉取当前客户的单元树，供上级单元选择（不传筛选条件，取全量含停用） */
  async function loadUnitTree() {
    if (!props.customerId) {
      unitTree.value = []
      return
    }
    try {
      // 只取审批通过的单元作上级候选：未生效的单元不能被挂靠
      const { data } = await getBusinessUnitTree({
        customerId: props.customerId,
        approvedOnly: true
      })
      unitTree.value = data || []
    } catch {
      // 树拉取失败不阻断表单录入：上级单元选填，候选为空时提示「暂无可选」
      unitTree.value = []
    }
  }

  /** 新增态的初始模型：状态默认启用，其余留空 */
  function initialModel(): Record<string, unknown> {
    return {
      name: '',
      unitType: '',
      parentId: props.defaultParentId ?? null,
      managerName: '',
      managerTitle: '',
      managerPhone: '',
      region: [],
      status: 1,
      remark: ''
    }
  }

  /** 弹窗首次打开时内容懒渲染，运行时组件尚未挂载，需等 @loaded 后再回填 */
  function onLoaded() {
    const d = props.editData
    if (!d) {
      runtimeRef.value?.setModel(initialModel())
      return
    }
    runtimeRef.value?.setModel({
      name: d.name,
      unitType: d.unitType,
      parentId: d.parentId,
      managerName: d.managerName,
      managerTitle: d.managerTitle,
      managerPhone: d.managerPhone,
      // 所在地在表单里是级联数组，提交时再拆回 province/city
      region: [d.province, d.city].filter(Boolean),
      status: d.status,
      remark: d.remark
    })
  }

  async function handleSubmit() {
    if (!props.customerId) return
    const runtime = runtimeRef.value
    if (!runtime) return
    try {
      if (!(await runtime.validate())) return
      submitting.value = true
      // region 数组拆回 province/city，剔除仅表单用的 region 键
      const { region, ...rest } = runtime.getModel()
      const regionArr = (region as string[]) || []
      const payload = {
        ...rest,
        province: regionArr[0] || '',
        city: regionArr[1] || ''
      }
      // 审批人由服务端取默认值；编辑时仅切换状态直接生效，其余改动转变更审批
      if (isEditing.value && props.editData) {
        const { data } = await updateBusinessUnit({ ...payload, id: props.editData.id })
        // 三种结果：转变更审批 / 仅切换状态已直接生效 / 无改动
        ElMessage.success(
          data?.pending
            ? '已提交变更审批，审批通过后生效'
            : data?.applied
              ? '保存成功'
              : '未修改任何内容'
        )
      } else {
        await addBusinessUnit({ ...payload, customerId: props.customerId })
        ElMessage.success('已提交新增审批，审批通过后生效')
      }
      emit('update:open', false)
      emit('success')
    } catch (error: any) {
      // validate 返回 false 走上面的 return，此处只处理接口报错（同层同名/循环引用等）
      if (error?.message) ElMessage.error(error.message)
    } finally {
      submitting.value = false
    }
  }

  /** 关闭后清空表单，避免下次打开残留上一条数据 */
  function handleClosed() {
    runtimeRef.value?.setModel(initialModel())
  }

  // 打开时回填并拉取上级单元候选树（组件已挂载过时 @loaded 不再触发，需显式回填）。
  // 回填必须排在树请求之前：弹窗与 open 同一拍就显示，等 await 会让编辑态先闪一个空表单。
  // 候选树晚到只影响下拉展开时的选项，不影响已选值的显示。
  watch(
    () => props.open,
    (open) => {
      if (!open) return
      if (runtimeRef.value) onLoaded()
      loadUnitTree()
    }
  )
</script>

<style lang="scss" scoped>
  /* 校验文案属于字段节点的自然高度；给动态表单行留出明确间距，避免提示贴住下一行。 */
  .bu-form :deep(.dynamic-grid) {
    row-gap: 12px;
    align-items: flex-start;
  }

  .bu-form :deep(.el-form-item) {
    margin-bottom: 8px;
  }
</style>
