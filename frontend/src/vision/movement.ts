import rules from './rules.json'

type OriginalExercise = 'squat' | 'curl'
export const additionalExercises = [
  'push-up','plank','reverse-lunge','glute-bridge','overhead-press',
  'bent-over-dumbbell-row','calf-raise','bird-dog','romanian-deadlift','wall-sit',
] as const
type AdditionalExercise = typeof additionalExercises[number]
export type Exercise = OriginalExercise | AdditionalExercise
export const isHold = (exercise:Exercise|null):boolean => exercise==='plank'||exercise==='wall-sit'
export type Side = 'left' | 'right'
export type Rule = 'upper_arm_drift' | 'torso_lean' | 'partial_rep' | 'fast_movement'
export type Point = {x: number; y: number; visibility?: number}
export type Phase = 'ready' | 'extending' | 'flexing' | 'bottom' | 'returning' | 'completed'
type RuleConfig = typeof rules.squat

export function reliable(point: Point | undefined): point is Point {
  return !!point && (point.visibility ?? 0) >= rules.tracking.visibility
    && Number.isFinite(point.x) && Number.isFinite(point.y)
    && point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1
}

export function jointAngle(a: Point, b: Point, c: Point, aspect = 1): number | null {
  const ax = (a.x - b.x) * aspect, ay = a.y - b.y
  const cx = (c.x - b.x) * aspect, cy = c.y - b.y
  const denominator = Math.hypot(ax, ay) * Math.hypot(cx, cy)
  if (denominator < 1e-9 || !Number.isFinite(denominator)) return null
  return Math.acos(Math.max(-1, Math.min(1, (ax * cx + ay * cy) / denominator))) * 180 / Math.PI
}

export function smooth(previous: number | null, next: number, alpha = rules.tracking.smoothing) {
  return previous === null ? next : previous + alpha * (next - previous)
}

export class Cycle {
  private filtered: number | null = null
  private last = -Infinity
  private started = 0
  private peak = 0
  private low = 180
  private phase: Phase = 'extending'
  private stableSince: number | null = null

  constructor(private config: RuleConfig) {}

  reset() {
    this.phase = 'extending'
    this.filtered = null
    this.stableSince = null
    this.last = -Infinity
  }

  sample(raw: number | null, ts: number): { angle: number | null; phase: Phase; rep: boolean; rule?: Rule } {
    if (raw === null || !Number.isFinite(raw)) {
      this.reset()
      return {angle: null, phase: this.phase, rep: false}
    }
    if (ts - this.last > rules.tracking.gapMs) this.reset()
    this.last = ts
    const angle = this.filtered = smooth(this.filtered, raw)
    const {extended, contracted, departure, rebound, minRange, minMs, maxMs} = this.config
    let rule: Rule | undefined
    let rep = false
    if (this.phase === 'extending' || this.phase === 'completed') {
      if (angle >= extended) {
        this.stableSince ??= ts
        if (ts - this.stableSince >= rules.tracking.confirmMs) {
          this.phase = 'ready'
          this.peak = angle
        }
      } else this.stableSince = null
    } else if (this.phase === 'ready') {
      this.peak = Math.max(angle, this.peak)
      if (angle < extended - departure) {
        this.started = ts
        this.low = angle
        this.stableSince = null
        this.phase = 'flexing'
      }
    } else {
      this.low = Math.min(angle, this.low)
      if (angle <= contracted) this.phase = 'bottom'
      if (this.phase === 'bottom' && angle > this.low + rebound) this.phase = 'returning'
      if (ts - this.started > maxMs) {
        this.phase = 'extending'
        this.stableSince = null
      } else if (angle >= extended) {
        if (this.low <= contracted && this.peak - this.low >= minRange) {
          rep = ts - this.started >= minMs
          if (!rep) rule = 'fast_movement'
        } else rule = 'partial_rep'
        this.phase = 'completed'
        this.stableSince = ts
      }
    }
    return {angle, phase: this.phase, rep, rule}
  }
}

const joints = {
  left: {shoulder:11, elbow:13, wrist:15, hip:23, knee:25, ankle:27, toe:31},
  right: {shoulder:12, elbow:14, wrist:16, hip:24, knee:26, ankle:28, toe:32},
}

export function measure(exercise: OriginalExercise, points: Point[], aspect: number, side: Side) {
  const j = joints[side]
  const indices = exercise === 'squat' ? [j.hip, j.knee, j.ankle] : [j.shoulder, j.elbow, j.wrist]
  const [a,b,c] = indices.map(i => points[i])
  if (![a,b,c].every(reliable)) return {angle:null, posture:null, quality:0}
  const shoulder = points[j.shoulder], hip = points[j.hip], elbow = points[j.elbow]
  const posture = exercise === 'squat'
    ? (reliable(shoulder) ? jointAngle(shoulder, hip, {x:hip.x, y:hip.y - 1}, aspect) : null)
    : (reliable(hip) ? jointAngle(hip, shoulder, elbow, aspect) : null)
  const angle = jointAngle(a,b,c,aspect)
  return {angle, posture, quality:angle === null ? 0 : ((a.visibility ?? 0)+(b.visibility ?? 0)+(c.visibility ?? 0))/3}
}

function originalEngine(exercise: OriginalExercise, arm: Side | 'both') {
  const cycles = {left:new Cycle(rules[exercise]), right:new Cycle(rules[exercise])}
  const deviations:Record<Side,{since:number|null;active:boolean}> = {
    left:{since:null,active:false}, right:{since:null,active:false},
  }
  let squatSide: Side | undefined
  let squatLast = -Infinity
  return {
    sample(points: Point[], aspect: number, ts: number) {
      const left = measure(exercise, points, aspect, 'left')
      const right = measure(exercise, points, aspect, 'right')
      if (exercise === 'squat') {
        if (ts - squatLast > rules.tracking.gapMs) {
          if (squatSide) deviations[squatSide] = {since:null,active:false}
          squatSide = undefined
        }
        squatSide ??= left.quality >= right.quality ? 'left' : 'right'
        const current = squatSide === 'left' ? left : right
        if (current.angle !== null) squatLast = ts
      }
      const sides: Side[] = exercise === 'squat' ? [squatSide ?? 'left'] : arm === 'both' ? ['left','right'] : [arm]
      return sides.map(side => {
        const reading = side === 'left' ? left : right
        const result = cycles[side].sample(reading.angle, ts)
        const deviation=deviations[side]
        const threshold=rules[exercise].posture-(deviation.active ? rules.tracking.postureRelease : 0)
        const inMotion=result.phase==='flexing' || result.phase==='bottom' || result.phase==='returning'
        let posture:Rule|undefined
        if (reading.posture===null || reading.posture<threshold || !inMotion) {
          deviation.since=null
          deviation.active=false
        } else {
          deviation.since ??= ts
          if (!deviation.active && ts-deviation.since>=rules.tracking.postureDwellMs) {
            deviation.active=true
            posture=exercise==='squat' ? 'torso_lean' : 'upper_arm_drift'
          }
        }
        return {side,...result,posture,postureAngle:reading.posture}
      })
    },
  }
}

type Reading={side:Side;angle:number|null;phase:Phase;rep:boolean;rule?:Rule;posture?:Rule;postureAngle:number|null;holding?:boolean}

const cycleTargets:Record<Exclude<AdditionalExercise,'plank'|'wall-sit'>,readonly [number,number,boolean]>={
  'push-up':[150,108,false],
  'reverse-lunge':[153,108,false],
  'glute-bridge':[126,156,true],
  'overhead-press':[115,153,true],
  'bent-over-dumbbell-row':[150,111,false],
  'calf-raise':[107,125,true],
  'bird-dog':[123,151,true],
  'romanian-deadlift':[151,120,false],
}

function bodyReading(exercise:AdditionalExercise,points:Point[],aspect:number,side:Side) {
  const j=joints[side], other=joints[side==='left'?'right':'left']
  function angle(a:number,b:number,c:number) {
    const values=[points[a],points[b],points[c]]
    return values.every(reliable)?jointAngle(values[0],values[1],values[2],aspect):null
  }
  function horizontal(a:number,b:number) {
    if(!reliable(points[a])||!reliable(points[b])) return null
    return Math.atan2(Math.abs(points[a].y-points[b].y),Math.abs(points[a].x-points[b].x)*aspect)*180/Math.PI
  }
  const elbow=()=>angle(j.shoulder,j.elbow,j.wrist)
  const knee=()=>angle(j.hip,j.knee,j.ankle)
  const hip=()=>angle(j.shoulder,j.hip,j.knee)
  const torso=()=>horizontal(j.shoulder,j.hip)
  let reading:number|null=null, holding=false
  switch(exercise) {
    case 'push-up': {
      const inclination=horizontal(j.shoulder,j.ankle), alignment=angle(j.shoulder,j.hip,j.ankle)
      if(inclination!==null&&inclination<38&&alignment!==null&&alignment>=140) reading=elbow()
      break
    }
    case 'bent-over-dumbbell-row': {
      const inclination=torso()
      if(inclination!==null&&inclination<=60) reading=elbow()
      break
    }
    case 'overhead-press':
      if(reliable(points[j.wrist])&&reliable(points[j.shoulder])&&points[j.wrist].y<=points[j.shoulder].y+.05)
        reading=elbow()
      break
    case 'reverse-lunge': reading=knee();break
    case 'glute-bridge': {
      const inclination=torso(), bend=knee()
      if(inclination!==null&&inclination<=45&&bend!==null&&bend<=125) reading=hip()
      break
    }
    case 'romanian-deadlift': {
      const bend=knee()
      if(bend!==null&&bend>=125) reading=hip()
      break
    }
    case 'calf-raise': reading=angle(j.knee,j.ankle,j.toe);break
    case 'bird-dog': {
      const arm=angle(j.hip,j.shoulder,j.elbow), leg=angle(other.shoulder,other.hip,other.knee)
      reading=arm===null||leg===null?null:Math.min(arm,leg)
      break
    }
    case 'plank': {
      const alignment=angle(j.shoulder,j.hip,j.ankle), inclination=torso(), arm=elbow()
      if(alignment!==null&&inclination!==null&&arm!==null) {
        reading=alignment
        holding=alignment>=157&&inclination<=23&&arm>=60&&arm<=120
      }
      break
    }
    case 'wall-sit': {
      const bend=knee(), inclination=torso(), thigh=horizontal(j.hip,j.knee)
      if(bend!==null&&inclination!==null&&thigh!==null) {
        reading=bend
        holding=bend>=70&&bend<=115&&inclination>=65&&thigh<=25
      }
      break
    }
  }
  return {angle:reading,holding}
}

function guidedEngine(exercise:AdditionalExercise) {
  const target=exercise==='plank'||exercise==='wall-sit'?null:cycleTargets[exercise]
  const invert=target?.[2]??false
  const extended=target?(invert?180-target[0]:target[0]):0
  const contracted=target?(invert?180-target[1]:target[1]):0
  const cycles={left:new Cycle({...rules.squat,extended,contracted,minRange:extended-contracted,minMs:550,departure:8,rebound:7}),
    right:new Cycle({...rules.squat,extended,contracted,minRange:extended-contracted,minMs:550,departure:8,rebound:7})}
  let locked:Side|null=null
  let lastSeen=-Infinity
  return {sample(points:Point[],aspect:number,ts:number):Reading[] {
    const left=bodyReading(exercise,points,aspect,'left'),right=bodyReading(exercise,points,aspect,'right')
    const side:Side=locked??(left.angle!==null?'left':'right')
    if(!target) {
      const active:Side=left.holding||right.angle===null?'left':'right'
      const frame=active==='left'?left:right
      return [{side:active,angle:frame.angle,holding:frame.holding,phase:frame.holding?'bottom':'extending',rep:false,postureAngle:null}]
    }
    // Bird-dog alternates opposite arm/leg pairs. Track each independently.
    const sides:Side[]=exercise==='bird-dog'?['left','right']:[side]
    const results=sides.map(which=>{
      const {angle}=which==='left'?left:right
      const result=cycles[which].sample(angle===null?null:invert?180-angle:angle,ts)
      return {side:which,...result,angle:result.angle===null?null:invert?180-result.angle:result.angle,postureAngle:null}
    })
    if(exercise!=='bird-dog'){
      if(results[0].angle!==null){locked=side;lastSeen=ts}
      else if(ts-lastSeen>rules.tracking.gapMs)locked=null
      return results
    }
    const best=results.find(result=>result.rep)??results.find(result=>result.phase==='bottom'||result.phase==='flexing')??
      results.find(result=>result.angle!==null)??results[0]
    return [best]
  }}
}

export function createEngine(exercise:Exercise,arm:Side|'both'):{sample(points:Point[],aspect:number,ts:number):Reading[]} {
  return exercise==='squat'||exercise==='curl'?originalEngine(exercise,arm):guidedEngine(exercise)
}

export class Recognizer {
  private buffer: {t:number; squat:number | null; curl:number | null}[] = []
  private match: OriginalExercise | null = null
  private matchSince = 0

  sample(points: Point[], aspect: number, t: number): OriginalExercise | null {
    const angle = (exercise: OriginalExercise) => {
      const l = measure(exercise, points, aspect, 'left')
      const r = measure(exercise, points, aspect, 'right')
      return l.quality >= r.quality ? l.angle : r.angle
    }
    this.buffer.push({t, squat:angle('squat'), curl:angle('curl')})
    this.buffer = this.buffer.filter(frame => t - frame.t <= 1800)
    if (this.buffer.length < 10 || t - this.buffer[0].t < 580) return null
    const evidence = (exercise: OriginalExercise) => {
      const samples = this.buffer.flatMap(frame => frame[exercise] === null ? [] : [frame[exercise]])
      if (samples.length < this.buffer.length * .75) return null
      return (Math.max(...samples) - Math.min(...samples)) / rules[exercise].minRange
    }
    const knee = evidence('squat'), elbow = evidence('curl')
    const candidate = knee === null || elbow === null ? null
      : knee >= .78 && elbow < .5 ? 'squat' : elbow >= .78 && knee < .5 ? 'curl' : null
    if (candidate !== this.match) {
      this.match = candidate
      this.matchSince = t
    }
    return candidate && t - this.matchSince >= 240 ? candidate : null
  }
}
