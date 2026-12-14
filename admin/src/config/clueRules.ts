/**
 * 线索字段规则常量：页面、导入模板与服务端校验共用。
 * 本文件不能引入请求工具或界面依赖，导入测试与移动端都会在纯 Node 环境直接加载它
 */

/** 线索字段长度上限 */
export const CLUE_FIELD_LIMITS = { customerUnitName: 100, detail: 1000, contactName: 50 }

/**
 * 线索联系人电话格式：与商机联系人电话同一条规则（6-20 位数字及 - + ( ) 空格），
 * 转商机带入商机表单时不再因规则不同报错
 */
export const CLUE_CONTACT_PHONE_PATTERN = '^[\\d\\-+() ]{6,20}$'
