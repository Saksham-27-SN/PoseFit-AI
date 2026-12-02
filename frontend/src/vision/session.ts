import type { Exercise, Rule, Side } from './movement'
import { isHold } from './movement'

export type SetData = {number:number; reps:number; duration:number}
export type EventData = {rule:Rule; offset:number; angle:number|null}
export type Angles = {min:number; max:number; mean:number; samples:number}
export type WorkoutData = {
  client_id:string; exercise:Exercise; started_at:string; ended_at:string;
  duration:number; reps:number; target_reps:number; target_sets:number;
  completed_sets:number; partials:number; status:'finished'|'ended';
  sets:SetData[]; events:EventData[]; angles:Angles|null; arm_reps:Record<Side,number>|null;
}
export type Workout = WorkoutData & {id:number}
export type Status = 'idle'|'active'|'paused'|'rest'|'summary'

export class Session {
  status: Status = 'idle'
  id = ''
  startedAt = 0
  endedAt = 0
  exercise: Exercise | null = null
  targetReps = 10
  targetSets = 3
  restSeconds = 30
  arm: Side | 'both' = 'right'
  reps = 0
  partials = 0
  arms = {left:0, right:0}
  setArms = {left:0, right:0}
  sets: SetData[] = []
  events: EventData[] = []
  angles: Angles | null = null
  private runningSince = 0
  private elapsed = 0
  private setElapsed = 0
  private restUntil = 0
  private holdStartedAt: number|null = null
  private holdLastSeen = -Infinity
  private heldFor = 0
  private longestHold = 0
  private lastEvents = new Map<string, number>()

  start(exercise: Exercise | null, arm: Side | 'both', reps: number, sets: number, rest: number, now: number, wall: number) {
    if (this.status !== 'idle') return
    this.id = crypto.randomUUID()
    this.exercise = exercise
    this.arm = arm
    this.targetReps = reps
    this.targetSets = sets
    this.restSeconds = rest
    this.startedAt = wall
    this.runningSince = now
    this.status = 'active'
  }

  duration(now:number) {
    return Math.floor((this.elapsed + (this.status === 'active' ? Math.max(0,now - this.runningSince) : 0))/1000)
  }

  restRemaining(now:number) {
    return Math.max(0, Math.ceil((this.restUntil-now)/1000))
  }

  private freeze(now:number) {
    const delta = Math.max(0,now-this.runningSince)
    this.elapsed += delta
    this.setElapsed += delta
  }

  pause(now:number) {
    this.holdStartedAt=null
    this.holdLastSeen=-Infinity
    this.heldFor=0
    if (this.status === 'active') {
      this.freeze(now)
      this.status = 'paused'
    } else if (this.status === 'rest') {
      this.status = 'paused'
    }
  }

  resume(now:number) {
    if (this.status === 'paused' || this.status === 'rest') {
      this.runningSince = now
      this.status = 'active'
    }
  }

  observe(angle:number) {
    if (this.status !== 'active') return
    const stats = this.angles
    this.angles = stats ? {
      min:Math.min(angle,stats.min), max:Math.max(angle,stats.max),
      mean:Math.min(Math.max(stats.max,angle),Math.max(Math.min(stats.min,angle),stats.mean + (angle-stats.mean)/(stats.samples+1))),
      samples:stats.samples+1,
    } : {min:angle,max:angle,mean:angle,samples:1}
  }

  event(rule:Rule, angle:number|null, now:number, side:Side) {
    if (this.status !== 'active') return
    const key = rule + side
    if (now - (this.lastEvents.get(key) ?? -Infinity) < 1400 && rule !== 'partial_rep' && rule !== 'fast_movement') return
    this.lastEvents.set(key,now)
    if (rule === 'partial_rep') this.partials++
    if (this.events.length < 500) this.events.push({rule,angle,offset:this.duration(now)})
  }

  rep(side:Side, now:number, wall:number) {
    if (this.status !== 'active') return false
    if (this.exercise === 'curl') {
      if (this.setArms[side] >= this.targetReps) return false
      this.arms[side]++
      this.setArms[side]++
    }
    this.reps = this.exercise === 'curl' && this.arm === 'both'
      ? Math.min(this.setArms.left,this.setArms.right) : this.reps+1
    if (this.reps < this.targetReps) return true
    this.finishSet(now,wall)
    return true
  }

  get holdSeconds() {
    return Math.floor(this.heldFor/1000)
  }

  trackHold(valid:boolean,now:number,wall:number) {
    if(this.status!=='active'||!isHold(this.exercise)) return false
    if(!valid) {
      this.holdStartedAt=null
      this.heldFor=0
      return false
    }
    if(now-this.holdLastSeen>350) this.holdStartedAt=null
    this.holdLastSeen=now
    this.holdStartedAt??=now
    this.heldFor=now-this.holdStartedAt
    this.longestHold=Math.max(this.longestHold,this.heldFor)
    if(this.holdSeconds<this.targetReps) return false
    this.finishSet(now,wall)
    return true
  }

  private finishSet(now:number,wall:number) {
    this.freeze(now)
    this.recordSet()
    if (this.sets.length === this.targetSets) {
      this.status = 'summary'
      this.endedAt = wall
    } else {
      this.status = 'rest'
      this.restUntil = now + this.restSeconds*1000
    }
  }

  private recordSet() {
    const duration=isHold(this.exercise)?Math.min(this.targetReps,Math.floor(this.longestHold/1000)):Math.floor(this.setElapsed/1000)
    this.sets.push({number:this.sets.length+1,reps:this.reps,duration})
    this.setElapsed = 0
    this.reps = 0
    this.holdStartedAt=null
    this.holdLastSeen=-Infinity
    this.heldFor=0
    this.longestHold=0
    this.setArms = {left:0,right:0}
  }

  end(now:number, wall:number) {
    if (this.status === 'idle' || this.status === 'summary') return
    if (this.status === 'active') this.freeze(now)
    if (this.status !== 'rest' && (this.setElapsed > 0 || this.reps > 0)) this.recordSet()
    this.status = 'summary'
    this.endedAt = wall
  }

  payload(storeEvents: boolean): WorkoutData | null {
    if (this.status !== 'summary' || !this.exercise) return null
    const completed = this.sets.filter(set => (isHold(this.exercise)?set.duration:set.reps) === this.targetReps).length
    return {
      client_id:this.id,exercise:this.exercise,started_at:new Date(this.startedAt).toISOString(),
      ended_at:new Date(this.endedAt).toISOString(),duration:this.duration(0),
      reps:this.sets.reduce((sum,row) => sum+row.reps,0),target_reps:this.targetReps,
      target_sets:this.targetSets,completed_sets:completed,partials:this.partials,
      status:completed === this.targetSets ? 'finished' : 'ended',sets:[...this.sets],
      events:storeEvents ? [...this.events] : [],angles:this.angles,arm_reps:this.exercise === 'curl' ? this.arms : null,
    }
  }
}
