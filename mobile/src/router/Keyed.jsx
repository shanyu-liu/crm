/**
 * Keyed - 按路由 id 重新挂载组件：同一路由切换记录（如上下级客户互跳）时不残留上一条的数据与状态
 */
import { useParams } from 'react-router-dom'

export default function Keyed({ Component }) {
  const { id } = useParams()
  return <Component key={id} />
}
