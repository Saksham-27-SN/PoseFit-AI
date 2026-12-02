import '@fontsource-variable/inter'
import './style.css'
import { Component, lazy, StrictMode, Suspense, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import {AuthProvider,Protected} from './auth'
import Shell from './components/Shell'
import Landing from './pages/Landing'
import AuthPage from './pages/AuthPage'
import {crossFitExercises,crossFitSource} from './exerciseMedia'
import {exerciseIds,exerciseLibrary} from './exercises'

function MediaCredits() {
  return <section className="panel"><h1>Exercise artwork credits</h1>
    <p>3D exercise frames by CrossFitOS under <a className="accent" href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. The artwork uses Z-Anatomy (CC BY-SA 4.0), based on BodyParts3D (CC BY 4.0), and MakeHuman (CC0).</p>
    <p>The original files are displayed at different sizes, paired for comparison, and sequenced in the movement demos.</p>
    <ul className="instruction-list">{exerciseIds.map(id=>{
      const source=crossFitExercises[id]
      return source&&<li key={id}><a className="accent" href={crossFitSource+source}>{exerciseLibrary[id].name}</a></li>
    })}</ul>
  </section>
}

const Dashboard=lazy(()=>import('./pages/Dashboard'))
const Trainer=lazy(()=>import('./pages/Trainer'))
const Library=lazy(()=>import('./pages/Library'))
const History=lazy(()=>import('./pages/History'))
const HistoryDetail=lazy(()=>import('./pages/History').then(m=>({default:m.HistoryDetail})))
const Analytics=lazy(()=>import('./pages/Analytics'))
const Profile=lazy(()=>import('./pages/Account').then(m=>({default:m.ProfilePage})))
const Settings=lazy(()=>import('./pages/Account').then(m=>({default:m.SettingsPage})))
const Nutrition=lazy(()=>import('./pages/Nutrition'))
const Assessment=lazy(()=>import('./pages/Assessment'))
const Planner=lazy(()=>import('./pages/Planner'))

class ErrorBoundary extends Component<{children:ReactNode},{failed:boolean}> {
  state={failed:false}
  static getDerivedStateFromError(){return {failed:true}}
  render(){return this.state.failed?<main className="fatal panel"><h1>PoseFit could not load</h1><p>Reload the page to try again.</p><button className="button primary" onClick={()=>window.location.reload()}>Reload</button></main>:this.props.children}
}

createRoot(document.getElementById('root')!).render(<StrictMode><ErrorBoundary><BrowserRouter><AuthProvider>
  <a href="#content" className="skip-link">Skip to content</a>
  <Suspense fallback={<main className="panel loading" role="status">Loading PoseFit…</main>}>
    <Routes>
      <Route path="/login" element={<AuthPage key="login"/>}/><Route path="/register" element={<AuthPage register key="register"/>}/>
      <Route element={<Shell/>}>
        <Route index element={<Landing/>}/><Route path="workout" element={<Trainer/>}/>
        <Route path="library" element={<Library/>}/><Route path="library/:exercise" element={<Library/>}/>
        <Route path="artwork-credits" element={<MediaCredits/>}/>
        <Route element={<Protected/>}><Route path="dashboard" element={<Dashboard/>}/><Route path="history" element={<History/>}/>
          <Route path="history/:id" element={<HistoryDetail/>}/><Route path="analytics" element={<Analytics/>}/>
          <Route path="profile" element={<Profile/>}/><Route path="settings" element={<Settings/>}/><Route path="assessment" element={<Assessment/>}/><Route path="workout-planner" element={<Planner/>}/><Route path="nutrition" element={<Nutrition/>}/></Route>
        <Route path="*" element={<section className="panel"><h1>Page not found</h1><Link className="button primary" to="/">Back to PoseFit</Link></section>}/>
      </Route>
    </Routes>
  </Suspense>
</AuthProvider></BrowserRouter></ErrorBoundary></StrictMode>)
