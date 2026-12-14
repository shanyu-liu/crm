<!-- 角色菜单权限页签：菜单/按钮树勾选，check-strictly 下手动实现上下级联动。
     按 roleId 自动回显；父级通过 ref 调用 save(roleId) 保存，加载未成功时 ready 为 false，父级据此拦截保存。 -->
<template>
  <div v-loading="loading" class="menu-perm-tab">
    <div class="tree-header">
      <ElCheckbox
        v-model="checkAll"
        :indeterminate="isIndeterminate"
        :disabled="!ready"
        @change="handleCheckAllChange"
      >
        全选/不全选
      </ElCheckbox>
      <ElButton link @click="handleExpandAll">
        {{ isTreeExpanded ? '折叠' : '展开' }}
      </ElButton>
    </div>
    <ElTree
      ref="treeRef"
      :data="menuTreeData"
      :props="{ label: 'name', children: 'children' }"
      node-key="id"
      show-checkbox
      check-strictly
      :default-expand-all="isTreeExpanded"
      :default-checked-keys="checkedMenuIds"
      @check="handleTreeCheck"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, computed, nextTick, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import { getRoleMenus, setRoleMenus, getMenuTree } from '@/api/permission'
  import { buildPrereqIndex, closureOf } from '@/utils/buttonPrereqs'

  interface MenuItem {
    id: number
    name: string
    /** 0 目录 / 1 菜单页面 / 2 按钮 */
    type?: number
    /** 按钮权限标识，按钮前置依赖按它匹配 */
    perms?: string
    children?: MenuItem[]
  }

  const props = defineProps<{ roleId: number | null }>()

  const menuTreeData = ref<MenuItem[]>([])
  const treeRef = ref()
  const checkedMenuIds = ref<number[]>([])
  const checkAll = ref(false)
  const isIndeterminate = ref(false)
  const isTreeExpanded = ref(true)
  const loading = ref(false)
  // 菜单树与已授权菜单都取到才允许保存，避免加载失败时把空勾选覆盖到服务端
  const ready = ref(false)
  // 请求序号：快速切换角色时只接受最后一次加载结果
  let loadSeq = 0

  const getAllMenuIds = (menus: MenuItem[]): number[] => {
    const ids: number[] = []
    const traverse = (items: MenuItem[]) => {
      items.forEach((item) => {
        ids.push(item.id)
        if (item.children?.length) traverse(item.children)
      })
    }
    traverse(menus)
    return ids
  }

  /** 清空树与勾选状态 */
  function reset() {
    loadSeq++
    ready.value = false
    loading.value = false
    menuTreeData.value = []
    checkedMenuIds.value = []
    checkAll.value = false
    isIndeterminate.value = false
  }

  /** 加载菜单树与角色已授权菜单并回显 */
  async function load(roleId: number) {
    reset()
    const seq = loadSeq
    loading.value = true
    try {
      const [menuRes, permsRes] = await Promise.all([getMenuTree(), getRoleMenus(roleId)])
      if (seq !== loadSeq) return
      menuTreeData.value = menuRes.data || []
      // 树为 check-strictly，已授权节点逐个原样回显：「授了页面、按钮一个没授」（只读访问）也能如实显示和保存。
      // 已不在菜单树里的编号不回显，保存时随之清掉
      const allIds = new Set(getAllMenuIds(menuTreeData.value))
      const granted: number[] = Array.isArray(permsRes.data) ? permsRes.data : []
      checkedMenuIds.value = granted.filter((id) => allIds.has(id))
      // 树实例复用时 default-checked-keys 只在初次渲染生效，须显式设置
      await nextTick()
      if (seq !== loadSeq) return
      treeRef.value?.setCheckedKeys(checkedMenuIds.value)
      updateCheckAllStatus()
      ready.value = true
    } catch {
      if (seq === loadSeq) ElMessage.error('获取菜单权限失败')
    } finally {
      if (seq === loadSeq) loading.value = false
    }
  }

  watch(
    () => props.roleId,
    (id) => {
      if (id == null) reset()
      else void load(id)
    },
    { immediate: true }
  )

  const handleExpandAll = () => {
    isTreeExpanded.value = !isTreeExpanded.value
    const nodes = treeRef.value?.store?.nodesMap
    if (nodes) {
      Object.values(nodes).forEach((node: any) => {
        node.expanded = isTreeExpanded.value
      })
    }
  }

  const handleCheckAllChange = (val: any) => {
    if (val) {
      treeRef.value?.setCheckedKeys(getAllMenuIds(menuTreeData.value))
    } else {
      treeRef.value?.setCheckedKeys([])
    }
    isIndeterminate.value = false
  }

  /**
   * 勾选联动（check-strictly 下手动实现）：
   * 勾上某节点时连带勾上全部下级和全部上级（有按钮必有所在页面）；
   * 取消时连带取消全部下级；上级页面保留（允许只授页面、不授按钮），
   * 上级目录若已没有勾选的下级则一并取消（避免侧边栏出现空目录）
   */
  const handleTreeCheck = (data: MenuItem) => {
    const tree = treeRef.value
    if (!tree) return
    const checked = (tree.getCheckedKeys() as number[]).includes(data.id)
    const setDeep = (item: MenuItem) => {
      tree.setChecked(item.id, checked, false)
      item.children?.forEach(setDeep)
    }
    setDeep(data)
    // 根节点 level 为 0，不是菜单
    let parent = tree.getNode(data.id)?.parent
    while (parent && parent.level > 0) {
      if (checked) {
        tree.setChecked(parent.data.id, true, false)
      } else {
        const isDir = (parent.data as MenuItem).type === 0
        const hasCheckedChild = parent.childNodes.some((n: { checked: boolean }) => n.checked)
        // 遇到页面或仍有勾选下级的目录即停止向上
        if (!isDir || hasCheckedChild) break
        tree.setChecked(parent.data.id, false, false)
      }
      parent = parent.parent
    }
    applyPrereqs(data, checked)
    updateCheckAllStatus()
  }

  // 按钮前置依赖的 id 索引，随菜单树重建；依赖关系集中在 utils/buttonPrereqs，组件不写死
  const prereqIndex = computed(() => buildPrereqIndex(menuTreeData.value))

  /** 勾上节点及其全部上级 */
  function checkWithAncestors(id: number) {
    const tree = treeRef.value
    if (!tree) return
    tree.setChecked(id, true, false)
    let parent = tree.getNode(id)?.parent
    while (parent && parent.level > 0) {
      tree.setChecked(parent.data.id, true, false)
      parent = parent.parent
    }
  }

  /**
   * 前置依赖联动：勾上后给所有已勾按钮补齐缺的前置（如勾编辑自动勾详情）；
   * 取消后连带取消依赖本次取消项的按钮（如取消详情一并取消编辑、查看密码）
   */
  function applyPrereqs(data: MenuItem, checked: boolean) {
    const tree = treeRef.value
    if (!tree) return
    const { prereqs, dependents } = prereqIndex.value
    if (checked) {
      closureOf(tree.getCheckedKeys() as number[], prereqs).forEach(checkWithAncestors)
    } else {
      const unchecked = getAllMenuIds([data])
      closureOf(unchecked, dependents).forEach((id) => tree.setChecked(id, false, false))
    }
  }

  function updateCheckAllStatus() {
    const checkedCount = treeRef.value?.getCheckedKeys()?.length || 0
    const allCount = getAllMenuIds(menuTreeData.value).length
    // 菜单树为空时不显示为全选
    checkAll.value = allCount > 0 && checkedCount === allCount
    isIndeterminate.value = checkedCount > 0 && checkedCount < allCount
  }

  /**
   * 保存菜单权限：由父级通过 ref 调用。
   * 加载未成功时抛错拦截，避免把空勾选覆盖到服务端；接口失败原样抛给父级提示
   */
  async function save(roleId: number): Promise<void> {
    if (!ready.value) throw new Error('菜单权限未加载完成，不能保存')
    // check-strictly 下没有半选，勾选联动已保证上级随下级一起勾上
    const menuIds: number[] = treeRef.value?.getCheckedKeys() || []
    await setRoleMenus(roleId, menuIds)
  }

  defineExpose({ save, ready })
</script>

<style lang="scss" scoped>
  .menu-perm-tab {
    max-height: 500px;
    overflow: auto;

    .tree-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 16px;
      padding-bottom: 12px;
      border-bottom: 1px solid #ebeef5;
    }
  }
</style>
