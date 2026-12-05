export type CustomerImageSource = '营业执照' | '企查查截图'

export const recognitionLabels = {
  name: '企业名称',
  taxNumber: '统一社会信用代码',
  address: '注册地址',
  establishDate: '成立日期',
  legalRepresentative: '法定代表人',
  registeredCapital: '注册资本',
  enterpriseType: '企业类型'
} as const

export type CustomerRecognition = Record<keyof typeof recognitionLabels, string>

const prefillLabels = {
  name: '客户名称',
  taxNumber: '客户税号',
  address: '详细地址',
  establishDate: '成立日期'
} as const

export type DateAvailability = 'pending' | 'visible' | 'hidden'
export type PrefillKey = keyof typeof prefillLabels

export function getCustomerPrefillRows(
  result: CustomerRecognition,
  current: Partial<Record<PrefillKey, unknown>>,
  date: DateAvailability
) {
  return (Object.keys(prefillLabels) as PrefillKey[])
    .filter((key) => Object.hasOwn(current, key) && (key !== 'establishDate' || date !== 'hidden'))
    .map((key) => ({
      key,
      label: prefillLabels[key],
      value: result[key],
      existing: String(current[key] ?? ''),
      fill: !String(current[key] ?? '').trim() && !!result[key]?.trim(),
      deferred: key === 'establishDate' && date === 'pending'
    }))
}

const samples: Record<CustomerImageSource, CustomerRecognition> = {
  营业执照: {
    name: '杭州云舟信息技术有限公司',
    taxNumber: '91330106MA2EX0001A',
    address: '浙江省杭州市西湖区文三路88号',
    establishDate: '2018-05-16',
    legalRepresentative: '陈明',
    registeredCapital: '500万元人民币',
    enterpriseType: '有限责任公司'
  },
  企查查截图: {
    name: '苏州清禾企业服务有限公司',
    taxNumber: '91320594MA2EX0002B',
    address: '江苏省苏州市工业园区星湖街18号',
    establishDate: '2020-09-08',
    legalRepresentative: '王宁',
    registeredCapital: '300万元人民币',
    enterpriseType: '有限责任公司'
  }
}

/** 原型使用按资料来源区分的示例，图片留在浏览器内。 */
export async function recognizeCustomerImage(file: File, source: CustomerImageSource) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('请选择 PNG、JPG 或 WebP 图片')
  }
  if (!file.size) throw new Error('图片为空，请重新选择')
  if (file.size > 10 * 1024 * 1024) throw new Error('图片超过 10 MB，请重新选择')
  return { ...samples[source] }
}
