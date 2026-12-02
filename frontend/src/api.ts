import type { Exercise } from './vision/movement'
import type { Workout } from './vision/session'
import type { VoicePreferences } from './voiceCoach'

export type TrainingProfile = {
  injury:'none'|'knee'|'shoulder'|'back'|'wrist'|'ankle'|'other'
  note:string
  reviewed:boolean
  experience:'new'|'regular'|'experienced'
  focus:'balanced'|'upper'|'lower'|'core'
  duration_minutes?:number|null
  preferred_days?:number[]
}

export type FitnessAssessment = {
  age:number; height:number; weight:number; sex:'female'|'male'|null
  goal:'lose'|'gain'|'weight-gain'|'maintain'|'general'; activity:'low'|'light'|'moderate'|'high'
}

export type Preferences = {
  goal:number; fitness_goal:string; exercise:Exercise; voice:boolean; mirror:boolean;
  voice_coach?:VoicePreferences|null;
  plan_equipment?:'any'|'bodyweight'|'dumbbells'|null; avoid_exercises?:Exercise[]|null;
  pause_for_review?:boolean|null;
  training_profile?:TrainingProfile|null;
  fitness_assessment?:FitnessAssessment|{skipped:true}|null;
  camera:string; theme:'dark'|'light'|'system'; store_events:boolean;
}
export type Profile = { id:number; name:string; email:string; settings:Preferences; created_at:string }
export type Point = { date:string; workouts:number; reps:number; duration:number }
export type Activity = {
  workouts:number; reps:number; duration:number; streak:number; weekly_count:number; goal:number; active_days:number;
  days:Point[]; weeks:Point[]; months:Point[]; distribution:Partial<Record<Exercise,number>>;
  records:Partial<Record<Exercise,number>>;
}
export type WorkoutPage = {items:Workout[]; total:number}
export type WorkoutEffort = 'normal'|'light'|'rest'
export type WorkoutCheckIn = {day:string;effort:WorkoutEffort|null}

export class ApiError extends Error {
  constructor(public status:number, message:string) { super(message) }
}

export const sessionExpiredEvent='posefit:session-expired'

export async function api<T>(path:string, method = 'GET', data?:unknown, signal?:AbortSignal):Promise<T> {
  const res = await fetch('/api'+path, {method,signal,credentials:'same-origin',
    headers:data === undefined ? undefined : {'Content-Type':'application/json'},
    body:data === undefined ? undefined : JSON.stringify(data)})
  if (!res.ok) {
    if(res.status===401&&path!=='/auth/login'&&path!=='/auth/register'&&!(path==='/me'&&method==='GET')){
      window.dispatchEvent(new Event(sessionExpiredEvent))
    }
    const body = await res.json().catch(() => null)
    const detail = body?.detail
    const message = typeof detail === 'string' ? detail : Array.isArray(detail)
      ? detail.map(issue => `${issue.loc?.at(-1) ?? 'Input'}: ${issue.msg}`).join('. ')
      : 'The service is unavailable. Check your connection and try again.'
    throw new ApiError(res.status,message)
  }
  return res.status === 204 ? undefined as T : await res.json() as T
}
