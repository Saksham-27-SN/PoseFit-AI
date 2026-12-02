import { Activity, ArrowUpRight, CalendarDays, ChartNoAxesCombined, Dumbbell, History, LayoutGrid, LogIn, LogOut, Menu, ScanLine, Settings, ShieldCheck, UserRound, Utensils, X } from 'lucide-react'
import { useEffect, useState, useRef } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../auth'
import { Brand, ErrorBox } from './common'

const nav=[
  {to:'/dashboard',label:'Overview',icon:LayoutGrid},
  {to:'/assessment',label:'Fitness Assessment',icon:Activity},
  {to:'/workout-planner',label:'Workout Planner',icon:CalendarDays},
  {to:'/workout',label:'AI Workout',icon:ScanLine},
  {to:'/library',label:'Exercise Library',icon:Dumbbell},
  {to:'/history',label:'Workout History',icon:History},
  {to:'/analytics',label:'Progress Analytics',icon:ChartNoAxesCombined},
]
const wellness={to:'/nutrition',label:'Nutrition & Diet',icon:Utensils}
const account=[{to:'/profile',label:'My Profile',icon:UserRound},{to:'/settings',label:'Settings',icon:Settings}]

export default function Shell() {
  const {user}=useAuth(), {pathname}=useLocation()
  const [menu,setMenu]=useState(false),[error,setError]=useState(''),[busy,setBusy]=useState(false)
  const menuTrigger=useRef<HTMLButtonElement>(null), closeButton=useRef<HTMLButtonElement>(null)
  useEffect(()=>{
    if(!menu)return
    closeButton.current?.focus()
    function escape(event:KeyboardEvent) {
      if(event.key==='Escape')setMenu(false)
    }
    function viewport(event:MediaQueryListEvent) {
      if(!event.matches)setMenu(false)
    }
    const mobile=window.matchMedia('(max-width: 840px)')
    mobile.addEventListener('change',viewport)
    document.addEventListener('keydown',escape)
    return ()=>{
      mobile.removeEventListener('change',viewport)
      document.removeEventListener('keydown',escape)
      if(mobile.matches)queueMicrotask(()=>menuTrigger.current?.focus())
    }
  },[menu])
  const title=[...nav,wellness,...account].find(item=>pathname.startsWith(item.to))?.label ?? 'Overview'
  async function logout() {
    setError('');setBusy(true)
    try {await api('/auth/logout','POST');window.location.replace('/')}
    catch(err){setError((err as Error).message)}
    finally{setBusy(false)}
  }
  return <div className="app-shell">
    {menu && <button className="scrim" type="button" tabIndex={-1} aria-hidden="true" onClick={()=>setMenu(false)}/>}
    <aside id="posefit-sidebar" className={'sidebar'+(menu?' open':'')}>
      <div className="rail-brand"><Brand/><button ref={closeButton} className="icon-button close-menu" aria-label="Close navigation" onClick={()=>setMenu(false)}><X size={19}/></button></div>
      <nav aria-label="Main navigation" className="rail-links">
        <span className="rail-label">WORKSPACE</span>
        {nav.map(({to,label,icon:Icon})=><NavLink key={to} to={to} className={({isActive})=>isActive || (to==='/dashboard' && pathname==='/')?'active':''} onClick={()=>setMenu(false)}><Icon size={18}/>{label}</NavLink>)}
        <span className="rail-label account-label">Health &amp; Wellness</span>
        <NavLink to={wellness.to} onClick={()=>setMenu(false)}><Utensils size={18}/>{wellness.label}</NavLink>
        <span className="rail-label account-label">ACCOUNT</span>
        {account.map(({to,label,icon:Icon})=><NavLink key={to} to={to} onClick={()=>setMenu(false)}><Icon size={18}/>{label}</NavLink>)}
        {user
          ? <button className="rail-button" onClick={logout} disabled={busy}><LogOut size={18}/>{busy?'Signing out…':'Logout'}</button>
          : <Link to="/login" onClick={()=>setMenu(false)}><LogIn size={18}/>Sign in</Link>}
      </nav>
      <div className="rail-bottom">
        <Link className="rail-privacy" to="/#privacy" onClick={()=>setMenu(false)}><ShieldCheck size={17}/><span>Private by design<small>Camera stays on your device</small></span><ArrowUpRight size={13}/></Link>
        <div className="rail-user"><span className="avatar">{user?.name.trim().charAt(0).toUpperCase() ?? <Activity size={17}/>}</span><div><strong>{user?.name ?? 'Guest session'}</strong><small>{user?.email ?? 'PoseFit AI'}</small></div></div>
      </div>
    </aside>
    <div className="shell-main" inert={menu}>
      <header className="topbar"><div className="top-title"><button ref={menuTrigger} className="icon-button menu-button" aria-label="Open navigation" aria-controls="posefit-sidebar" aria-expanded={menu} onClick={()=>setMenu(true)}><Menu size={21}/></button>{pathname==='/'&&<Link className="mobile-wordmark" to="/">PoseFit <span className="accent">AI</span></Link>}<span className={pathname==='/'?'landing-title':''}>{title}</span></div>
        {user ? <Link className="top-user" to="/profile" aria-label="My profile"><span className="avatar">{user.name.charAt(0).toUpperCase()}</span></Link> : <div className="top-actions"><Link className="text-link" to="/login">Sign in</Link><Link className="button primary small" to="/register">Get started <ArrowUpRight size={15}/></Link></div>}
      </header>
      <main className="main-content" id="content">{error && <ErrorBox message={error}/>}<Outlet/><Link className="media-credit" to="/artwork-credits">Exercise artwork credits</Link></main>
    </div>
  </div>
}
