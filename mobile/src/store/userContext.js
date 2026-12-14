/**
 * 登录状态 Context 与读取 hook（Provider 在 userStore.jsx）
 */
import { createContext, useContext } from 'react'

export const UserContext = createContext(null)

/** 读取登录状态：{ token, profile, login, logout } */
export const useUser = () => useContext(UserContext)
