/**
 * useDynamicForm - 配置驱动表单状态（对应 admin DynamicFormRuntime 的数据层）
 * 拉取位置字段 + 联动规则 + 数据源，维护 model 与错误；按联动规则实时计算生效字段
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Toast } from 'antd-mobile'
import { applyLinkage } from '@admin/components/DynamicForm/linkageEngine'
import { loadPlacement, buildFieldContext, fieldKey } from './fieldSource'
import { validateFields } from './validate'
import { useRequest } from '@/hooks/useRequest'

const EMPTY_CONFIG = { fields: [], rules: [], context: { optionsMap: {}, disabledMap: {}, treeMap: {} } }
const NUMERIC_TYPES = ['number', 'amount']

/**
 * @param {{menu:string, subPage:string, subModule:string}} loc 位置
 * @param {object} [opts]
 * @param {object} [opts.extraOptions] 页面注入的选项（按数据键），变化时即时生效
 * @param {object} [opts.extraTrees] 页面注入的树（按数据键），变化时即时生效
 * @param {string[]} [opts.hiddenCodes] 运行时隐藏的数据键
 * @param {(fields:object[]) => object} [opts.initModel] 配置加载后生成初始值（覆盖字段默认值）
 */
export function useDynamicForm(loc, opts = {}) {
  const { extraOptions, extraTrees, hiddenCodes, initModel } = opts
  const [model, setModel] = useState({})
  const [errors, setErrors] = useState({})
  const [dirty, setDirty] = useState(false)
  const initRef = useRef(initModel)
  useEffect(() => {
    initRef.current = initModel
  })

  // 加载配置；完成时初始化 model：字段默认值 < 页面初始值 < 配置返回前已写入的值
  const locKey = `${loc.menu}/${loc.subPage}/${loc.subModule}`
  const locKeyRef = useRef(locKey)
  useEffect(() => {
    locKeyRef.current = locKey
  })
  const { data, loading } = useRequest(async () => {
    const requestKey = locKey
    try {
      const { fields, rules } = await loadPlacement(loc)
      const context = await buildFieldContext(fields)
      // 位置已切换则丢弃旧结果的初始化
      if (requestKey !== locKeyRef.current) return { fields, rules, context }
      const defaults = {}
      fields.forEach((f) => {
        const k = fieldKey(f)
        if (k && f.defaultValue != null && f.defaultValue !== '') defaults[k] = f.defaultValue
      })
      const init = initRef.current ? initRef.current(fields) : {}
      setModel((m) => ({ ...defaults, ...init, ...m }))
      return { fields, rules, context }
    } catch (e) {
      Toast.show({ content: e?.message || '加载表单配置失败', icon: 'fail' })
      return { ...EMPTY_CONFIG, failed: true }
    }
  }, locKey)
  const config = data || EMPTY_CONFIG
  // 配置加载失败或该位置没有任何字段：提交会带出空值覆盖原数据，必须拦截
  const configFailed = !!data && (data.failed || !data.fields.length)

  // 页面注入的选项 / 树优先于字典数据源
  const context = useMemo(
    () => ({
      optionsMap: { ...config.context.optionsMap, ...(extraOptions || {}) },
      disabledMap: config.context.disabledMap || {},
      treeMap: { ...config.context.treeMap, ...(extraTrees || {}) }
    }),
    [config.context, extraOptions, extraTrees]
  )

  // 生效字段：按当前值求联动规则，再叠加页面隐藏
  const hiddenKey = (hiddenCodes || []).join(',')
  const fields = useMemo(() => {
    const linked = applyLinkage(config.fields, config.rules, model)
    const hidden = hiddenKey ? hiddenKey.split(',') : []
    return hidden.length ? linked.filter((f) => !hidden.includes(fieldKey(f))) : linked
  }, [config.fields, config.rules, model, hiddenKey])

  /** 写单个字段（清除该字段错误，标记已填写） */
  const setField = useCallback((key, value) => {
    setModel((m) => ({ ...m, [key]: value }))
    setErrors((e) => (e[key] ? { ...e, [key]: '' } : e))
    setDirty(true)
  }, [])

  /** 批量写值（回填 / 联动带出，不视为用户改动） */
  const patchModel = useCallback((patch) => setModel((m) => ({ ...m, ...patch })), [])

  /**
   * 校验生效字段；页面自定义校验错误经 extraErrors 合并（空串表示该项无额外错误，仍走编排校验）
   * @param {Record<string,string>} [extraErrors]
   * @param {string[]} [skipKeys] 由页面自管、不按编排校验的字段（如服务端定格的申请人）
   * @returns {boolean}
   */
  const validate = useCallback(
    (extraErrors = {}, skipKeys = []) => {
      if (configFailed) {
        Toast.show({ content: '表单配置加载失败，请返回后重新进入', icon: 'fail' })
        return false
      }
      const extra = Object.fromEntries(Object.entries(extraErrors).filter(([, v]) => v))
      const errs = { ...validateFields(fields, model, skipKeys), ...extra }
      setErrors(errs)
      const first = Object.values(errs).find(Boolean)
      if (first) Toast.show({ content: first })
      return !first
    },
    [fields, model, configFailed]
  )

  /**
   * 提交值：去掉被联动隐藏的编排字段；页面写入的非编排键（关联 ID、派生名称等）保留；数字字段转数字
   */
  const getValues = useCallback(() => {
    const shown = new Set(fields.map(fieldKey))
    const hiddenByLinkage = new Set(config.fields.map(fieldKey).filter((k) => !shown.has(k)))
    const numeric = new Set(config.fields.filter((f) => NUMERIC_TYPES.includes(f.fieldType)).map(fieldKey))
    const out = {}
    for (const [k, v] of Object.entries(model)) {
      if (hiddenByLinkage.has(k)) continue
      out[k] = numeric.has(k) && v !== null && v !== '' && v !== undefined ? Number(v) : v
    }
    return out
  }, [fields, config.fields, model])

  return { fields, allFields: config.fields, context, model, errors, loading: loading && !data, configFailed, dirty, setDirty, setField, patchModel, setErrors, validate, getValues }
}
