/**
 * 菜单树种子汇总：按 src/router/modules/index.ts 中 routeModules 的顺序拼接业务与系统目录。
 * 导出的是唯一的可变数组实例：getMenuTreeMock 原样返回、addMenuMock 直接 push、
 * deleteMenuMock 级联清理与审计快照都引用它，因此不能 freeze，也不能在别处复制一份再改。
 */
import { linkParents, type MockMenuNode } from './menuIdScheme'
import { businessMenus } from './menus.business'
import { systemMenus } from './menus.system'

/** 菜单树（type：0=目录 1=菜单 2=按钮；isShow：1=显示 0=隐藏） */
export const mockMenus: MockMenuNode[] = linkParents([...businessMenus, ...systemMenus])
