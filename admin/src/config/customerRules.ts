/**
 * 客户档案（关键人 / 甲方经营单元）字段校验规则：页面字段定义与服务端 mock 共用同一份，避免两处漂移
 */

/** 联系电话：手机号（1 开头 11 位）或座机（区号 0 开头 3-4 位，可带连字符，号码 7-8 位） */
export const CUSTOMER_CONTACT_PHONE_PATTERN = '^(1\\d{10}|0\\d{2,3}-?\\d{7,8})$'

/** 联系电话格式错误提示：与页面校验文案（`${字段名}格式不正确`）一致 */
export const CUSTOMER_CONTACT_PHONE_MESSAGE = '联系电话格式不正确'
