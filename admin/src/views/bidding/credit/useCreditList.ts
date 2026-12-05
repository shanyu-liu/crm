import { ref, reactive, type Ref } from 'vue'
import { ElMessage } from 'element-plus'

/** 分页参数 */
interface PageParams {
  page?: number
  pageSize?: number
}

/** 列表接口返回结构 */
interface ListResponse<T> {
  data: {
    list: T[]
    pagination: { page: number; pageSize: number; total: number }
  }
}

/**
 * 企业资信库列表通用逻辑：封装 loading、分页、加载与错误提示
 * @param fetcher 传入分页参数、返回列表响应的接口函数
 */
export function useCreditList<T>(fetcher: (params: PageParams) => Promise<ListResponse<T>>) {
  const loading = ref(false)
  const submitLoading = ref(false)
  const list = ref<T[]>([]) as Ref<T[]>
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })

  /** 加载列表 */
  async function fetchList() {
    loading.value = true
    try {
      const { data } = await fetcher({ page: pagination.page, pageSize: pagination.pageSize })
      list.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '加载失败')
    } finally {
      loading.value = false
    }
  }

  return { loading, submitLoading, list, pagination, fetchList }
}
