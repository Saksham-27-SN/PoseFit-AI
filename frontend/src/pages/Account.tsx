import { Camera, Eye, EyeOff, LockKeyhole, Palette, Save, ShieldCheck, Trash2, Volume2 } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api, type Preferences, type Profile } from '../api'
import {useAuth} from '../auth'
import {ErrorBox,PageHeading} from '../components/common'
import { defaultVoice, speechAvailable, VoiceCoach, voiceText, type VoicePreferences } from '../voiceCoach'
import { useRef } from 'react'

function FormResult({error,message}:{error:string;message:string}) {
  return error?<ErrorBox message={error}/>:message?<p className="notice success" role="status">{message}</p>:null
}
export function ProfilePage() {
  const {user,setUser}=useAuth()
  const [error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState('')
  const [passwordVisible,setPasswordVisible]=useState(false),[deleting,setDeleting]=useState(false)
  if(!user) return null
  async function submit(event:FormEvent<HTMLFormElement>,action:'profile'|'password'|'delete') {
    event.preventDefault()
    if(busy)return
    const form=event.currentTarget,data=Object.fromEntries(new FormData(form))
    if(action==='delete'&&!window.confirm('Permanently delete your account and all workouts?')) return
    setBusy(action);setError('');setMessage('')
    try {
      if(action==='profile'){setUser(await api<Profile>('/me','PUT',data));setMessage('Profile updated.')}
      else if(action==='password'){await api('/me/password','PUT',data);form.reset();setMessage('Password changed. Other sessions were signed out.')}
      else{await api('/me','DELETE',data);window.location.replace('/')}
    }catch(err){setError((err as Error).message)}
    finally{setBusy('')}
  }
  return <><PageHeading title="My profile" description="Manage your account details and password."/><FormResult error={error} message={message}/>
    <div className="two-col account-grid">
      <section className="panel"><h2>Personal details</h2><form className="form-stack" onSubmit={e=>submit(e,'profile')}>
        <label>Name<input name="name" defaultValue={user.name} required maxLength={80} autoComplete="name"/></label><label>Email address<input name="email" type="email" defaultValue={user.email} required maxLength={254} autoComplete="email"/></label>
        <button className="button primary" disabled={!!busy}><Save size={17}/>{busy==='profile'?'Saving…':'Save profile'}</button>
      </form></section>
      <section className="panel"><h2 className="icon-text"><LockKeyhole size={19}/>Change password</h2><form className="form-stack" onSubmit={e=>submit(e,'password')}>
        <label>Current password<input name="current" type={passwordVisible?'text':'password'} required maxLength={128} autoComplete="current-password"/></label>
        <label>New password<input name="replacement" type={passwordVisible?'text':'password'} required minLength={8} maxLength={128} autoComplete="new-password"/><small>Use at least 8 characters.</small></label>
        <button className="text-link" type="button" onClick={()=>setPasswordVisible(!passwordVisible)}>{passwordVisible?<EyeOff size={17}/>:<Eye size={17}/>} {passwordVisible?'Hide':'Show'} passwords</button>
        <button className="button secondary" disabled={!!busy}>{busy==='password'?'Updating…':'Update password'}</button>
      </form></section>
    </div>
    <section className="panel"><h2>Health &amp; Wellness</h2><div className="heading-actions"><Link className="button secondary" to="/assessment">Fitness Assessment</Link><Link className="button secondary" to="/nutrition">Nutrition &amp; Diet</Link></div></section>
    <section className="panel danger-panel"><h2>Delete account</h2><p>Delete your profile, settings, saved workouts, and nutrition records.</p>
      {!deleting?<button className="button danger" onClick={()=>setDeleting(true)}><Trash2 size={17}/>Delete account</button>:
        <form className="form-stack" onSubmit={e=>submit(e,'delete')}><label>Confirm your password<input name="password" type="password" required maxLength={128} autoComplete="current-password"/></label><div className="summary-actions"><button className="button danger" disabled={!!busy}>{busy==='delete'?'Deleting…':'Permanently delete account'}</button><button type="button" className="button secondary" onClick={()=>setDeleting(false)} disabled={!!busy}>Cancel</button></div></form>}
    </section>
  </>
}
export function SettingsPage() {
  const {user,setUser}=useAuth()
  const [draft,setDraft]=useState(()=>user?applicationFields(user.settings):null)
  const [devices,setDevices]=useState<MediaDeviceInfo[]>([])
  const [error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false)
  const [voicePreview,setVoicePreview]=useState('')
  const preview=useRef<VoiceCoach|null>(null)
  useEffect(()=>()=>preview.current?.stop(),[])
  useEffect(()=>{
    let active=true
    const get=()=>navigator.mediaDevices?.enumerateDevices().then(all=>{if(active)setDevices(all.filter(d=>d.kind==='videoinput'&&d.deviceId))}).catch(()=>{})
    get();navigator.mediaDevices?.addEventListener('devicechange',get)
    return()=>{active=false;navigator.mediaDevices?.removeEventListener('devicechange',get)}
  },[])
  if(!draft||!user)return null
  function setVoicePreference<K extends keyof VoicePreferences>(key:K,value:VoicePreferences[K]){
    if(draft)setDraft({...draft,voice_coach:{...draft.voice_coach,[key]:value}})
  }
  async function submit(e:FormEvent){
    e.preventDefault()
    if(!user||!draft||busy)return
    setBusy(true);setError('');setMessage('')
    try{
      const changes={...user.settings,...draft}
      delete changes.fitness_assessment
      const preferences=await api<Preferences>('/settings','PUT',changes)
      setUser({...user,settings:preferences})
      setDraft(applicationFields(preferences))
      setMessage('Settings saved.')
    }catch(error){setError((error as Error).message)}
    finally{setBusy(false)}
  }
  return <><PageHeading title="Settings" description="Manage your application preferences and privacy."/>
    <FormResult error={error} message={message}/>
    <form className="app-preferences" onSubmit={submit}>
      <section className="panel form-stack"><h2 className="icon-text"><Palette size={19}/>Appearance</h2>
        <label>Theme<select value={draft.theme} onChange={e=>setDraft({...draft,theme:e.target.value as Preferences['theme']})}>
          <option value="dark">Dark</option><option value="light">Light</option><option value="system">System</option>
        </select></label>
      </section>
      <section className="panel form-stack"><h2 className="icon-text"><Camera size={19}/>Camera preferences</h2>
        <label>Preferred camera<select value={draft.camera} onChange={e=>setDraft({...draft,camera:e.target.value})}><option value="">Default camera</option>
          {draft.camera&&!devices.some(d=>d.deviceId===draft.camera)&&<option value={draft.camera}>Saved camera</option>}
          {devices.map((device,i)=><option key={device.deviceId} value={device.deviceId}>{device.label||'Camera '+(i+1)}</option>)}
        </select><small>Grant camera access in the trainer to see named devices.</small></label>
        <SettingsSwitch label="Mirror camera preview" value={draft.mirror} onChange={mirror=>setDraft({...draft,mirror})}/>
      </section>
      <section className="panel form-stack"><h2 className="icon-text"><Volume2 size={19}/>AI trainer preferences</h2>
        <SettingsSwitch label="Enable spoken workout feedback" value={draft.voice} onChange={voice=>setDraft({...draft,voice})}/>
        <details className="form-stack"><summary>Voice coach settings</summary>
          <div className="form-stack">
            <label>Voice language<select value={draft.voice_coach.language} onChange={e=>setVoicePreference('language',e.target.value as VoicePreferences['language'])}>
              <option value="en">English</option><option value="hi">Hindi</option><option value="hinglish">Hinglish</option>
            </select><small>Hindi and Hinglish use a device Hindi voice when available. Otherwise cues use English.</small></label>
            <label>Coaching mode<select value={draft.voice_coach.mode} onChange={e=>setVoicePreference('mode',e.target.value as VoicePreferences['mode'])}>
              <option value="basic">Basic</option><option value="detailed">Detailed</option>
            </select></label>
            <label>Speaking speed · {draft.voice_coach.rate.toFixed(2)}×<input type="range" min=".7" max="1.3" step=".05" value={draft.voice_coach.rate}
              onChange={e=>setVoicePreference('rate',Number(e.target.value))}/></label>
            <label>Voice volume · {Math.round(draft.voice_coach.volume*100)}%<input type="range" min="0" max="1" step=".05" value={draft.voice_coach.volume}
              onChange={e=>setVoicePreference('volume',Number(e.target.value))}/></label>
            {([['steps','Step-by-step instructions'],['corrections','Form correction'],['repetitions','Repetition and hold counts'],
              ['motivation','Motivational feedback'],['rest','Rest timer announcements']] as const).map(([key,label])=>
              <SettingsSwitch key={key} label={label} value={draft.voice_coach[key]} onChange={value=>setVoicePreference(key,value)}/>)}
            <button type="button" className="button secondary" disabled={!speechAvailable()||draft.voice_coach.volume===0} onClick={()=>{
              preview.current??=new VoiceCoach(setVoicePreview)
              preview.current.stop();preview.current.say(voiceText.go,'test',5,draft.voice_coach,{cooldown:0})
            }}>Test Voice</button>
            {voicePreview&&<p className="muted" role="status">{voicePreview}</p>}
          </div>
        </details>
        <SettingsSwitch label="Save movement feedback with workouts" value={draft.store_events} onChange={store_events=>setDraft({...draft,store_events})}/>
      </section>
      <section className="panel form-stack"><h2 className="icon-text"><ShieldCheck size={19}/>Privacy &amp; data</h2>
        <p>Video is processed on your device and never saved.</p>
        <Link className="text-link accent" to="/profile">Manage your account and saved data</Link>
      </section>
      <button className="button primary" disabled={busy}><Save size={17}/>{busy?'Saving…':'Save settings'}</button>
    </form>
  </>
}

function applicationFields({camera,mirror,voice,voice_coach,theme,store_events}:Preferences){
  return {camera,mirror,voice,voice_coach:voice_coach??defaultVoice,theme,store_events}
}

function SettingsSwitch({label,value,onChange}:{label:string;value:boolean;onChange:(checked:boolean)=>void}){
  return <label className="settings-switch">{label}<input type="checkbox" role="switch" checked={value} onChange={e=>onChange(e.target.checked)}/></label>
}
