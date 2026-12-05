/**
 * 字段聚合表的列定义（单一来源）
 *
 * 列键在此处唯一声明，`DictColumnKey` 由数组派生，因此：
 * - 父页面据此构建列显隐配置（勾选清单 + 本地持久化）
 * - 表格组件的 `visible` prop 按该联合类型收口
 * 增删列只需改这一处，键名对不上会在使用侧编译报错，不会出现某列静默消失。
 *
 * 不含 ID 列：字段定义 id 是配置元数据的对外标识，需求要求恒定可见，故在表格里硬编码渲染、
 * 不进勾选清单。若登记到此处，用户取消勾选后会被 localStorage 记住而长期隐藏。
 * （业务列表的裸 id 已统一换成业务编号，但字段定义没有编号体系——businessCode
 * 前缀表只覆盖 15 类业务实体，故此处直接展示数字 id。）
 */
export const DICT_COLUMN_DEFS = [
  { prop: 'dictName', label: '字段名称', defaultVisible: true },
  { prop: 'dictCode', label: '字段编码', defaultVisible: true },
  { prop: 'menuName', label: '所属模块', defaultVisible: true },
  { prop: 'fieldType', label: '控件类型', defaultVisible: true },
  { prop: 'positions', label: '使用范围', defaultVisible: true },
  { prop: 'status', label: '状态', defaultVisible: true },
  { prop: 'createTime', label: '创建时间', defaultVisible: false },
  { prop: 'updateTime', label: '更新时间', defaultVisible: false }
] as const

/** 可显隐的列键：由列定义派生，故遍历列定义必然覆盖全部键 */
export type DictColumnKey = (typeof DICT_COLUMN_DEFS)[number]['prop']
