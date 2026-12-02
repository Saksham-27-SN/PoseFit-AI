import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { api, ApiError, sessionExpiredEvent, type Profile } from './api'
import { ErrorBox } from './components/common'

const Auth = createContext<{user:Profile|null; loading:boolean; error:string; setUser:(user:Profile|null)=>void; refresh:()=>void} | null>(null)
export function AuthProvider({children}:{children:ReactNode}) {
  const [user,setUser]=useState<Profile|null>(null)
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')
  const [revision,setRevision]=useState(0)
  useEffect(()=>{
    const control=new AbortController()
    api<Profile>('/me','GET',undefined,control.signal).then(profile=>{if(!control.signal.aborted)setUser(profile)}).catch(err=>{
      if(control.signal.aborted)return
      if(err instanceof ApiError && err.status===401)setUser(null)
      else setError(err.message)
    }).finally(()=>{if (!control.signal.aborted) setLoading(false)})
    return ()=>control.abort()
  },[revision])
  useEffect(()=>{
    const expire=()=>setUser(null)
    window.addEventListener(sessionExpiredEvent,expire)
    return()=>window.removeEventListener(sessionExpiredEvent,expire)
  },[])
  useEffect(()=>{
    document.documentElement.dataset.theme=user?.settings.theme ?? 'dark'
  },[user?.settings.theme])
  return <Auth.Provider value={{user,loading,error,setUser,refresh:()=>{setError('');setLoading(true);setRevision(n=>n+1)}}}>{children}</Auth.Provider>
}
export function useAuth() {
  const value=useContext(Auth)
  if (!value) throw new Error('AuthProvider is required')
  return value
}
export function Protected() {
  const {user,loading,error,refresh}=useAuth()
  const {pathname,search,hash}=useLocation()
  if (loading) return <div className="panel loading" role="status">Checking your session…</div>
  if (error && !user) return <div className="panel"><ErrorBox message={error}/><button className="button secondary" onClick={refresh}>Retry</button></div>
  return user ? <Outlet/> : <Navigate replace to="/login" state={{from:pathname+search+hash}}/>
}
