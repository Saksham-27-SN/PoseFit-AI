import { ArrowRight, Eye, EyeOff, LockKeyhole } from 'lucide-react'
import ExerciseArt from '../components/ExerciseArt'
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { api, type Profile } from '../api'
import { useAuth } from '../auth'
import { Brand, ErrorBox } from '../components/common'

export default function AuthPage({register=false}:{register?:boolean}) {
  const {user,setUser}=useAuth(), location=useLocation()
  const [show,setShow]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('')
  const candidate=location.state?.from
  const next=typeof candidate==='string' && /^\/(?!\/)/.test(candidate) ? candidate : '/dashboard'
  if(user) {
    const onboarding=user.settings.fitness_assessment==null
    return <Navigate to={onboarding?'/assessment':next} replace state={onboarding?{onboarding,next}:undefined}/>
  }
  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data=Object.fromEntries(new FormData(e.currentTarget))
    setBusy(true);setError('')
    try {
      const profile=await api<Profile>('/auth/'+(register?'register':'login'),'POST',data)
      setUser(profile)
    }
    catch(err){setError((err as Error).message)}
    finally{setBusy(false)}
  }
  return <main className="auth-layout" id="content">
    <section className="auth-visual"><Brand/><ExerciseArt exercise="squat" className="auth-art"/><div><h2>Train smarter.<br/><em>Move better.</em></h2><p>Make every rep count.</p></div></section>
    <section className="auth-main"><div className="auth-form-wrap"><Link to="/" className="text-link">← Back to PoseFit AI</Link>
      <span className="feature-icon auth-icon"><LockKeyhole size={24}/></span>
      <h1>{register?'Create your account':'Welcome back'}</h1><p>{register?'Save workouts and track your progress over time.':'Sign in to access your workouts and progress.'}</p>
      <form onSubmit={submit} className="form-stack">
        {register && <label>Name<input name="name" autoComplete="name" required maxLength={80}/></label>}
        <label>Email address<input type="email" name="email" autoComplete="email" required maxLength={254}/></label>
        <div className="form-field"><label htmlFor="password">Password</label><div className="password-field"><input id="password" type={show?'text':'password'} name="password" required minLength={register?8:1} maxLength={128} autoComplete={register?'new-password':'current-password'} aria-describedby={register?'password-hint':undefined}/><button type="button" className="icon-button" aria-label={show?'Hide password':'Show password'} onClick={()=>setShow(!show)}>{show?<EyeOff size={19}/>:<Eye size={19}/>}</button></div>{register && <small id="password-hint">Use at least 8 characters.</small>}</div>
        {error && <ErrorBox message={error}/>}
        <button className="button primary full" disabled={busy}>{busy?'Please wait…':register?'Create account':'Sign in'} <ArrowRight size={17}/></button>
      </form>
      <p>{register?'Already have an account?':'New to PoseFit?'} <Link to={register?'/login':'/register'} state={location.state} className="accent">{register?'Sign in':'Create an account'}</Link></p>
      <Link className="media-credit" to="/artwork-credits">Exercise artwork credits</Link>
    </div></section>
  </main>
}
