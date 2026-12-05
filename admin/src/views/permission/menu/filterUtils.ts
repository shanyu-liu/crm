/**
 * 菜单树筛选工具：无状态纯函数集合
 * 从菜单页抽出，供列表查询与 Excel 导出共用同一套筛选口径
 */

/** 菜单树节点 */
export interface MenuItem {
  id: number
  parentId: number | null
  name: string
  router: string | null
  perms: string | null
  type: number
  icon: string | null
  orderNum: number
  viewPath: string | null
  keepAlive: number
  isShow: number
  createTime: string
  updateTime: string
  children?: MenuItem[]
}

/** 菜单筛选条件 */
export interface MenuFilterCriteria {
  keyword: string
  type: number | undefined
  perms: string
  isShow: number | undefined
}

/** 按菜单名称模糊匹配（命中项保留整棵子树，含命中后代则保留为容器） */
export const filterTreeByName = (tree: MenuItem[], keyword: string): MenuItem[] => {
  return tree.reduce<MenuItem[]>((acc, item) => {
    const children = item.children ? filterTreeByName(item.children, keyword) : []
    if (item.name.includes(keyword) || children.length > 0) {
      acc.push({ ...item, children: children.length > 0 ? children : item.children })
    }
    return acc
  }, [])
}

/** 按菜单类型精确匹配（只保留匹配节点，含命中后代则保留为容器） */
export const filterTreeByType = (tree: MenuItem[], type: number): MenuItem[] => {
  return tree.reduce<MenuItem[]>((acc, item) => {
    const children = item.children ? filterTreeByType(item.children, type) : []
    if (item.type === type || children.length > 0) {
      acc.push({ ...item, children })
    }
    return acc
  }, [])
}

/** 按权限标识模糊匹配（命中项保留整棵子树，含命中后代则保留为容器） */
export const filterTreeByPerms = (tree: MenuItem[], perms: string): MenuItem[] => {
  return tree.reduce<MenuItem[]>((acc, item) => {
    const children = item.children ? filterTreeByPerms(item.children, perms) : []
    if ((item.perms && item.perms.includes(perms)) || children.length > 0) {
      acc.push({ ...item, children: children.length > 0 ? children : item.children })
    }
    return acc
  }, [])
}

/** 按显示状态精确匹配（只保留匹配节点，含命中后代则保留为容器） */
export const filterTreeByShow = (tree: MenuItem[], isShow: number): MenuItem[] => {
  return tree.reduce<MenuItem[]>((acc, item) => {
    const children = item.children ? filterTreeByShow(item.children, isShow) : []
    if (item.isShow === isShow || children.length > 0) {
      acc.push({ ...item, children })
    }
    return acc
  }, [])
}

/**
 * 综合应用筛选条件（名称/类型/权限标识/显示状态）到菜单树
 * @param tree 原始菜单树
 * @param criteria 当前筛选条件
 */
export const applyMenuFilters = (tree: MenuItem[], criteria: MenuFilterCriteria): MenuItem[] => {
  let list = tree
  if (criteria.keyword) list = filterTreeByName(list, criteria.keyword)
  if (criteria.type !== undefined) list = filterTreeByType(list, criteria.type)
  if (criteria.perms) list = filterTreeByPerms(list, criteria.perms)
  if (criteria.isShow !== undefined) list = filterTreeByShow(list, criteria.isShow)
  return list
}

/** 将菜单树递归拍平成一维数组，供导出使用 */
export const flattenMenus = (tree: MenuItem[]): MenuItem[] => {
  return tree.reduce<MenuItem[]>((acc, item) => {
    acc.push(item)
    if (item.children && item.children.length > 0) {
      acc.push(...flattenMenus(item.children))
    }
    return acc
  }, [])
}
