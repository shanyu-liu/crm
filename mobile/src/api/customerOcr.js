/**
 * 客户资料图片识别（营业执照 / 企查查截图），与后台新增客户共用同一份实现
 * - recognizeCustomerImage(file, source)：识别图片，返回企业名称、税号、注册地址、成立日期等；原型阶段返回示例数据，图片不离开浏览器
 * - getCustomerPrefillRows(result, current, dateAvailability)：算出可预填的行，只填入空白字段
 * - recognitionLabels：识别字段的中文名
 */
export { getCustomerPrefillRows, recognizeCustomerImage, recognitionLabels } from '@admin/api/customerOcr'