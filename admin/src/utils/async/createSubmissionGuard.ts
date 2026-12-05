/** 防止异步提交尚未完成时重复触发。 */
export function createSubmissionGuard() {
  let isSubmitting = false

  return async <T>(submit: () => Promise<T>): Promise<T | undefined> => {
    if (isSubmitting) return

    isSubmitting = true
    try {
      return await submit()
    } finally {
      isSubmitting = false
    }
  }
}
