<!-- 角色字段权限页签：按位置（菜单/子页面/子模块）列出字段，逐个配置可见、可编辑。
     只保存受限条目（不可见或只读），未配置的字段默认可见可编辑；父级通过 ref 调用 save(roleId)。 -->
<template>
  <div v-loading="loading" class="field-perm-tab">
    <div class="toolbar">
      <ElCascader
        v-model="location"
        :options="catalog"
        :props="{ value: 'value', label: 'label', children: 'children' }"
        :disabled="!ready"
        placeholder="请选择字段位置"
        filterable
        clearable
      />
      <span class="tip">未配置的字段默认可见、可编辑；不可见的字段必不可编辑</span>
    </div>
    <ElTable
      v-loading="fieldsLoading"
      :data="rows"
      height="420"
      :empty-text="location?.length === 3 ? '该位置暂无字段' : '请先选择字段位置'"
    >
      <ElTableColumn label="字段名称" prop="label" min-width="180">
        <template #default="{ row }">
          <span>{{ row.label }}</span>
          <!-- 必填且无默认值的字段被限制后，新建时该人员填不了、落库为空，提示配置人知悉 -->
          <ElTooltip
            v-if="row.requiredNoDefault && row.editable !== 1"
            content="该字段必填且无默认值，设为只读或不可见后，此角色新建记录时该字段将为空"
            placement="top"
          >
            <ElTag type="warning" size="small" class="risk-tag">必填无默认值</ElTag>
          </ElTooltip>
        </template>
      </ElTableColumn>
      <ElTableColumn label="字段编码" prop="dictCode" min-width="180" />
      <ElTableColumn label="可见" width="100" align="center">
        <template #default="{ row }">
          <ElSwitch
            :model-value="row.visible === 1"
            @change="
              (v: string | number | boolean) => setFlag(row as FieldRow, 'visible', v === true)
            "
          />
        </template>
      </ElTableColumn>
      <ElTableColumn label="可编辑" width="100" align="center">
        <template #default="{ row }">
          <ElSwitch
            :model-value="row.editable === 1"
            :disabled="row.visible !== 1"
            @change="
              (v: string | number | boolean) => setFlag(row as FieldRow, 'editable', v === true)
            "
          />
        </template>
      </ElTableColumn>
    </ElTable>
  </div>
</template>

<script setup lang="ts">
  import { ref, computed, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import { getRoleFieldPerms, setRoleFieldPerms, type RoleFieldPerm } from '@/api/permission'
  import {
    getPlacementCatalog,
    getFieldsByPlacement,
    type PlacementNode,
    type PlacementFieldItem
  } from '@/api/dictionary'

  interface FieldRow {
    dictCode: string
    label: string
    visible: 0 | 1
    editable: 0 | 1
    /** 位置配置为必填且没有默认值：限制后新建时无人能填 */
    requiredNoDefault: boolean
  }

  const props = defineProps<{ roleId: number | null }>()

  const catalog = ref<PlacementNode[]>([])
  // 角色全部受限条目（跨位置），键为位置四元组
  const perms = ref<Record<string, RoleFieldPerm>>({})
  const location = ref<string[]>([])
  const fields = ref<PlacementFieldItem[]>([])
  const loading = ref(false)
  const fieldsLoading = ref(false)
  // 位置目录与已配置条目都取到才允许保存，避免加载失败时把空配置覆盖到服务端
  const ready = ref(false)
  // 请求序号：快速切换角色/位置时只接受最后一次结果
  let loadSeq = 0
  let fieldsSeq = 0

  /** 位置四元组键（dictCode 跨模块重名，必须带全三级位置） */
  function keyOf(menu: string, subPage: string, subModule: string, dictCode: string) {
    return `${menu}|${subPage}|${subModule}|${dictCode}`
  }

  // 当前位置的字段行：只列字段/列节点，布局容器无 dictCode、不受字段权限控制
  const rows = computed<FieldRow[]>(() => {
    const [menu, subPage, subModule] = location.value || []
    if (!menu || !subPage || !subModule) return []
    return fields.value
      .filter((f) => (f.nodeType === 'field' || f.nodeType === 'column') && !!f.dictCode)
      .map((f) => {
        const entry = perms.value[keyOf(menu, subPage, subModule, f.dictCode)]
        return {
          dictCode: f.dictCode,
          label: f.dictName || f.dictCode,
          visible: entry ? entry.visible : 1,
          editable: entry ? entry.editable : 1,
          requiredNoDefault: f.required === 1 && f.defaultValue == null
        }
      })
  })

  /** 清空位置目录、已配置条目与字段列表 */
  function reset() {
    loadSeq++
    fieldsSeq++
    ready.value = false
    loading.value = false
    fieldsLoading.value = false
    catalog.value = []
    perms.value = {}
    location.value = []
    fields.value = []
  }

  /** 加载位置目录与角色已配置的字段权限 */
  async function load(roleId: number) {
    reset()
    const seq = loadSeq
    loading.value = true
    try {
      const [catRes, permRes] = await Promise.all([
        getPlacementCatalog(),
        getRoleFieldPerms(roleId)
      ])
      if (seq !== loadSeq) return
      catalog.value = Array.isArray(catRes.data) ? catRes.data : []
      const map: Record<string, RoleFieldPerm> = {}
      const list: RoleFieldPerm[] = Array.isArray(permRes.data) ? permRes.data : []
      list.forEach((e) => {
        map[keyOf(e.menu, e.subPage, e.subModule, e.dictCode)] = { ...e }
      })
      perms.value = map
      ready.value = true
    } catch {
      if (seq === loadSeq) ElMessage.error('获取字段权限失败')
    } finally {
      if (seq === loadSeq) loading.value = false
    }
  }

  /** 加载所选位置的全部字段：设计态取全量，不受当前操作人自身字段权限过滤 */
  async function loadFields(loc: string[]) {
    const seq = ++fieldsSeq
    fields.value = []
    if (loc.length !== 3) {
      fieldsLoading.value = false
      return
    }
    const [menu, subPage, subModule] = loc
    fieldsLoading.value = true
    try {
      const { data } = await getFieldsByPlacement({ menu, subPage, subModule, scene: 'design' })
      if (seq !== fieldsSeq) return
      fields.value = data?.list || []
    } catch (error: any) {
      if (seq === fieldsSeq) ElMessage.error(error?.message || '获取字段失败')
    } finally {
      if (seq === fieldsSeq) fieldsLoading.value = false
    }
  }

  /**
   * 切换可见/可编辑：不可见时强制不可编辑，重新设为可见时恢复可编辑；
   * 可见且可编辑等同默认值，从受限条目中移除
   */
  function setFlag(row: FieldRow, flag: 'visible' | 'editable', on: boolean) {
    const [menu, subPage, subModule] = location.value || []
    if (!menu || !subPage || !subModule) return
    const visible: 0 | 1 = flag === 'visible' ? (on ? 1 : 0) : row.visible
    let editable: 0 | 1 = flag === 'editable' ? (on ? 1 : 0) : row.editable
    if (flag === 'visible') editable = visible
    if (!visible) editable = 0
    const key = keyOf(menu, subPage, subModule, row.dictCode)
    const next = { ...perms.value }
    if (visible && editable) delete next[key]
    else next[key] = { menu, subPage, subModule, dictCode: row.dictCode, visible, editable }
    perms.value = next
  }

  watch(
    () => props.roleId,
    (id) => {
      if (id == null) reset()
      else void load(id)
    },
    { immediate: true }
  )

  watch(location, (loc) => void loadFields(loc || []))

  /**
   * 保存字段权限：由父级通过 ref 调用，整体覆盖角色的受限条目（跨全部位置）。
   * 加载未成功时抛错拦截，避免把空配置覆盖到服务端；接口失败原样抛给父级提示
   */
  async function save(roleId: number): Promise<void> {
    if (!ready.value) throw new Error('字段权限未加载完成，不能保存')
    await setRoleFieldPerms(roleId, Object.values(perms.value))
  }

  defineExpose({ save, ready })
</script>

<style lang="scss" scoped>
  .field-perm-tab {
    .toolbar {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 12px;
    }

    .tip {
      color: var(--el-text-color-secondary);
      font-size: 12px;
    }

    .risk-tag {
      margin-left: 6px;
    }
  }
</style>
