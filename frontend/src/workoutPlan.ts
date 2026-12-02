import { currentRange } from './progress'
import { exerciseIds, exercises } from './exercises'
import type { Preferences, WorkoutEffort } from './api'
import { isHold, type Exercise } from './vision/movement'
import { injuryReview, needsInjuryReview } from './injuryGuide'

const rotation:Exercise[]=['squat','push-up','glute-bridge','bird-dog','calf-raise','plank']
export const reviewedInjurySessionLimit=3

type PlanOptions=Pick<Preferences,'plan_equipment'|'avoid_exercises'|'training_profile'|'fitness_assessment'>
const focusGroups={upper:'Upper body',lower:'Lower body',core:'Core'} as const

export function exerciseChoices(preferred:Exercise,options?:PlanOptions) {
  const ordered=[...new Set([preferred,...rotation,...exerciseIds])]
  const equipment=options?.plan_equipment
  const flagged=injuryReview(options?.training_profile)?.flagged
  const choices=ordered.filter(id=>!flagged?.includes(id)&&!options?.avoid_exercises?.includes(id)&&(
    !equipment||equipment==='any'||exercises[id].equipment==='No equipment'||
    (equipment==='dumbbells'&&exercises[id].equipment==='Dumbbells')))
  const focus=options?.training_profile?.focus
  if(!focus||focus==='balanced') return choices
  return [...choices.filter(id=>exercises[id].group===focusGroups[focus]),...choices.filter(id=>exercises[id].group!==focusGroups[focus])]
}

export function weeklyPlan(preferred:Exercise,goal:number,now=new Date(),options?:PlanOptions) {
  const {since,until}=currentRange('week',now)
  const profile=options?.training_profile
  const assessment=options?.fitness_assessment
  const measured=assessment&&'age' in assessment?assessment:null
  const lowActivity=measured?.activity==='low'
  const duration=profile?.duration_minutes
  const strength=measured?.goal==='gain'
  const sessions=Math.min(injuryReview(profile)?reviewedInjurySessionLimit:7,Math.max(1,goal))
  const choices=needsInjuryReview(profile)?[]:exerciseChoices(preferred,options)
  const lighter=profile?.experience==='new'||lowActivity||Boolean(injuryReview(profile))
  const experienced=profile?.experience==='experienced'&&!lighter
  const trainingDays=assignExercises(trainingDates(sessions,profile?.preferred_days??[]),choices)
  return Array.from({length:7},(_,index)=>{
    const date=new Date(since+'T00:00:00Z')
    date.setUTCDate(date.getUTCDate()+index)
    const day=date.toISOString().slice(0,10)
    const exercise=trainingDays.get(index)
    return {
      day,today:day===until,
      label:date.toLocaleDateString(undefined,{weekday:'short',timeZone:'UTC'}),
      workout:exercise?plannedSession(exercise,lighter,experienced,strength,duration):null,
    }
  })
}

function trainingDates(sessions:number,preferred:number[]){
  const evenlySpaced=Array.from({length:sessions},(_,i)=>Math.floor(i*7/sessions))
  if(!preferred.length)return evenlySpaced
  const days=[...new Set(preferred)].sort((a,b)=>a-b).slice(0,sessions)
  const remaining=[...new Set([...evenlySpaced,0,1,2,3,4,5,6])].filter(day=>!days.includes(day))
  // Place additional sessions as far as possible from an already selected day.
  const spacing=(day:number)=>Math.min(...days.map(other=>Math.min(Math.abs(day-other),7-Math.abs(day-other))))
  while(days.length<sessions){
    remaining.sort((a,b)=>spacing(b)-spacing(a))
    days.push(remaining.shift()!)
  }
  return days.sort((a,b)=>a-b)
}

function assignExercises(days:number[],choices:Exercise[]){
  const assignments=new Map<number,Exercise>()
  if(!choices.length)return assignments
  const used=new Map<Exercise,number>()
  for(const day of days){
    const previous=assignments.get(day-1)
    const nextWeek=day===6?assignments.get(0):undefined
    // Avoid loading the same group on adjacent days when the eligible catalog allows it.
    const conflicts=(exercise:Exercise)=>[previous,nextWeek].reduce((count,neighbor)=>
      count+(neighbor===exercise?2:neighbor&&exercises[neighbor].group===exercises[exercise].group?1:0),0)
    const ranked=[...choices].sort((a,b)=>conflicts(a)-conflicts(b)||(used.get(a)??0)-(used.get(b)??0))
    const exercise=ranked[0]
    assignments.set(day,exercise)
    used.set(exercise,(used.get(exercise)??0)+1)
  }
  return assignments
}

function plannedSession(exercise:Exercise,lighter:boolean,experienced:boolean,strength:boolean,duration?:number|null) {
  const hold=isHold(exercise)
  const target=hold?(lighter?8:experienced?20:15):(lighter?4:experienced?8:6)
  const rest=lighter||strength?60:45
  const activeSeconds=hold?target:target*4
  const maximum=duration==null?3:Math.max(1,Math.floor((duration*60-120+rest)/(activeSeconds+rest)))
  const sets=Math.min(maximum,lighter?1:experienced||strength?3:2)
  return withDuration({exercise,target,sets,rest})
}

function withDuration(session:{exercise:Exercise;target:number;sets:number;rest:number}){
  const activeSeconds=session.target*session.sets*(isHold(session.exercise)?1:4)
  return {...session,activeSeconds,seconds:120+activeSeconds+session.rest*(session.sets-1)}
}

export function workoutForEffort(workout:ReturnType<typeof plannedSession>|null,effort:WorkoutEffort|null){
  if(effort==='rest')return null
  return workout&&effort==='light'?withDuration({...workout,sets:1,target:Math.ceil(workout.target/2)}):workout
}

export function planWorkoutLink({exercise,target,sets,rest}:ReturnType<typeof plannedSession>){
  return '/workout?'+new URLSearchParams({exercise,target:String(target),sets:String(sets),rest:String(rest)})
}

export function plannedTarget(params:URLSearchParams,key:string,fallback:number,min:number,max:number) {
  const value=params.get(key)
  if(value===null||!/^\d+$/.test(value))return fallback
  const number=Number(value)
  return number>=min&&number<=max?number:fallback
}
