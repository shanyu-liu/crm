/**
 * NotFound - 未匹配路由
 */
import { ErrorBlock } from 'antd-mobile'
import SubPage from '@/components/layout/SubPage'

export default function NotFound() {
  return (
    <SubPage title="页面不存在">
      <ErrorBlock status="empty" title="页面不存在" description="请返回工作台重新进入" />
    </SubPage>
  )
}
