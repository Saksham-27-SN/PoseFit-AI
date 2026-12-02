import { Activity as Pulse, ArrowUpRight, ScanLine } from 'lucide-react'
import ExerciseArt from './ExerciseArt'
import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'
import type { Rule } from '../vision/movement'
import { exerciseLibrary, type LibraryExercise } from '../exercises'

export { exercises } from '../exercises'

export const ruleNames:Record<Rule,string> = {
  upper_arm_drift:'Keep your elbow close to your ribs',torso_lean:'Lift your chest slightly as you lower',
  partial_rep:'Use a comfortable full range, then return to the start',fast_movement:'Slow down and move with control',
}

export function Brand() {
  return <Link className="brand" to="/" aria-label="PoseFit AI home"><span className="brand-icon"><Pulse size={22} strokeWidth={2.6}/></span><span>PoseFit<span className="brand-ai"> AI</span></span></Link>
}

export function PageHeading({title,description,children}:{title:string;description?:string;children?:ReactNode}) {
  return <div className="page-heading"><div><h1>{title}</h1>{description && <p>{description}</p>}</div>{children}</div>
}

export function Empty({title,children}:{title:string;children?:ReactNode}) {
  return <div className="empty"><span className="empty-icon"><ActivityIcon/></span><strong>{title}</strong>{children && <div>{children}</div>}</div>
}
function ActivityIcon(){return <Pulse size={23}/>}

export function ErrorBox({message}:{message:string}) {
  return <p className="notice error" role="alert">{message}</p>
}
export function duration(seconds:number) {
  const m=Math.floor(seconds/60), s=seconds%60
  return m >= 60 ? `${Math.floor(m/60)}h ${m%60}m` : m > 0 ? `${m}m ${s}s` : `${s}s`
}
export function clock(seconds:number) {
  return [Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':')
}
export function workoutDate(date:string) {
  return new Date(/(?:Z|[+-]\d\d:\d\d)$/.test(date) ? date : date+'Z').toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short',timeZone:'UTC'})
}
export function dayLabel(date:string) {
  return new Date(date+'T12:00').toLocaleDateString(undefined,{month:'short',day:'numeric'})
}

export function ExerciseCard({exercise}:{exercise:LibraryExercise}) {
  const info=exerciseLibrary[exercise]
  return <Link className="exercise-card" to={'/library/'+exercise}>
    <div className="exercise-image"><ExerciseArt exercise={exercise}/></div>
    <div className="exercise-body"><span className="exercise-symbol"><ScanLine size={19}/></span>
      <div><h3>{info.name}</h3><p>{info.focus}</p><small>{info.equipment} · Camera coaching</small></div><ArrowUpRight size={18} className="exercise-arrow"/>
    </div>
  </Link>
}
