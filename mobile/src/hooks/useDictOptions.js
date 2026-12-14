/**
 * useDictOptions - 按枚举字典编码取启用选项与「值 → 名称」映射（与后台 useDictOptions 同口径）
 * 数字型字典的值转为数字
 * GET /admin/sys/dict/item/list
 */
import { useMemo } from 'react'
import { getDictItemList } from '@/api/common'
import { useRequest } from './useRequest'

// 进程内缓存：字典键 → Promise
const cache = new Map()

/** 拉取字典条目（失败不缓存） */
function load(code) {
  if (!cache.has(code)) {
    cache.set(
      code,
      getDictItemList(code)
        .then(({ data }) => {
          const valueType = data?.valueType
          const items = [...(data?.list || [])].sort((a, b) => a.orderNum - b.orderNum)
          const toValue = (c) => (valueType === 'number' && !Number.isNaN(Number(c)) ? Number(c) : c)
          return items.map((it) => ({ label: it.itemName, value: toValue(it.itemCode), enabled: it.status === 1 }))
        })
        .catch((e) => {
          cache.delete(code)
          throw e
        })
    )
  }
  return cache.get(code)
}

/**
 * @param {string} code 枚举字典编码
 * @returns {{options:{label:string,value:any}[], labelMap:Record<string,string>}}
 */
export function useDictOptions(code) {
  const { data } = useRequest(() => load(code).catch(() => []), code || null)
  return useMemo(() => {
    const all = data || []
    return {
      options: all.filter((x) => x.enabled).map(({ label, value }) => ({ label, value })),
      labelMap: Object.fromEntries(all.map((x) => [String(x.value), x.label]))
    }
  }, [data])
}
