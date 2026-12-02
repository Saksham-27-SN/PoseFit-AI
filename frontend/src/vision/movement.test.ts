import { describe, expect, it } from 'vitest'
import { createEngine, Cycle, jointAngle, Recognizer, reliable, smooth, type Exercise, type Point } from './movement'
import rules from './rules.json'

const P=(x:number,y:number,visibility=1)=>({x,y,visibility})

function landmarks(knee:number,elbow:number,confidence=1):Point[] {
  const points=Array.from({length:33},()=>P(0,0,0))
  for(const side of [0,1]) {
    const x=side===0?.33:.64
    points[11+side]=P(x,.18,confidence)
    points[13+side]=P(x,.33,confidence)
    points[15+side]=P(x+.13*Math.sin(elbow*Math.PI/180),.33-.13*Math.cos(elbow*Math.PI/180),confidence)
    points[23+side]=P(x,.43,confidence)
    points[25+side]=P(x,.62,confidence)
    points[27+side]=P(x+.17*Math.sin(knee*Math.PI/180),.62-.17*Math.cos(knee*Math.PI/180),confidence)
  }
  return points
}

const full=(low:number)=>[...Array(6).fill(178),160,142,111,80,low,...Array(6).fill(low),85,115,130,150,163,...Array(9).fill(177)]

describe('angle math',()=>{
  it.each([0,45,90,180])('computes %s degrees',angle=>{
    expect(jointAngle(P(1,0),P(0,0),P(Math.cos(angle*Math.PI/180),Math.sin(angle*Math.PI/180)))).toBeCloseTo(angle,7)
  })
  it('accounts for aspect ratio and rejects degenerate vectors',()=>{
    expect(jointAngle(P(1,0),P(0,0),P(.5,1),2)).toBeCloseTo(45)
    expect(jointAngle(P(0,0),P(0,0),P(0,1))).toBeNull()
  })
  it('validates confidence, bounds, and finite coordinates',()=>{
    expect(reliable(P(.2,.3))).toBe(true)
    for(const point of [P(.5,.6,.1),P(.2,1.2),P(NaN,.1),undefined]) expect(reliable(point)).toBe(false)
  })
  it('smooths inputs while retaining the first sample',()=>{
    expect(smooth(null,70)).toBe(70)
    expect(smooth(100,60,.25)).toBe(90)
  })
})

describe.each(['squat','curl'] as const)('%s movement cycle',exercise=>{
  const low=exercise==='squat'?83:34
  it('counts a complete landmark cycle only once, with named stages',()=>{
    const engine=createEngine(exercise,'right')
    const result=full(low).map((angle,i)=>engine.sample(landmarks(exercise==='squat'?angle:176,exercise==='curl'?angle:170),1,i*80)[0])
    expect(result.filter(r=>r.rep)).toHaveLength(1)
    expect(result.map(r=>r.phase)).toEqual(expect.arrayContaining(['extending','ready','flexing','bottom','returning','completed']))
  })
  it('marks an incomplete rep without incrementing completed reps',()=>{
    const cycle=new Cycle(rules[exercise])
    const midpoint=exercise==='squat'?125:86
    const result=[...Array(5).fill(175),...Array(10).fill(midpoint),...Array(12).fill(175)].map((a,i)=>cycle.sample(a,i*85))
    expect(result.filter(r=>r.rep)).toHaveLength(0)
    expect(result.filter(r=>r.rule==='partial_rep')).toHaveLength(1)
  })
  it('discards a cycle on loss and recovers only from a new starting pose',()=>{
    const engine=createEngine(exercise,'left')
    const seq=full(low)
    const broken=seq.map((angle,i)=>engine.sample(landmarks(exercise==='squat'?angle:176,exercise==='curl'?angle:170,i===13?.2:1),1,80*i)[0])
    expect(broken.filter(r=>r.rep)).toHaveLength(0)
    const recovered=seq.map((angle,i)=>engine.sample(landmarks(exercise==='squat'?angle:176,exercise==='curl'?angle:170),1,80*(i+seq.length))[0])
    expect(recovered.filter(r=>r.rep)).toHaveLength(1)
  })
  it('rejects a full cycle that is too fast',()=>{
    const cycle=new Cycle(rules[exercise])
    const seq=[...Array(8).fill(175),...Array(7).fill(low),...Array(8).fill(175)]
    const result=seq.map((angle,i)=>cycle.sample(angle,i*24))
    expect(result.filter(r=>r.rep)).toHaveLength(0)
    expect(result.filter(r=>r.rule==='fast_movement')).toHaveLength(1)
  })
})

it('tracks left and right curl independently',()=>{
  const engine=createEngine('curl','both')
  const leftOnly=full(35).flatMap((angle,i)=>{
    const points=landmarks(174,angle)
    points[16]=P(.64,.46)
    return engine.sample(points,1,i*80)
  })
  expect(leftOnly.filter(r=>r.rep).map(r=>r.side)).toEqual(['left'])
})

it.each(['squat','curl'] as const)('recognizes sustained %s evidence and waits on static scenes',(exercise:Exercise)=>{
  const recognizer=new Recognizer()
  const points=(a:number)=>landmarks(exercise==='squat'?a:176,exercise==='curl'?a:170)
  const idle=Array.from({length:20},(_,i)=>recognizer.sample(points(174),1,i*75))
  expect(idle).not.toContain(exercise)
  const moving=[...Array(8).fill(176),150,130,90,35,...Array(5).fill(35),80,120,150,...Array(5).fill(176)]
  const results=moving.map((a,i)=>recognizer.sample(points(a),1,(20+i)*75))
  expect(results).toContain(exercise)
})

import shared from '../../../evaluation/synthetic_cycles.json'

it.each(shared.cases)('matches the shared synthetic cycle fixture for $exercise',test=>{
  const cycle=new Cycle(rules[test.exercise==='curl'?'curl':'squat'])
  const results=test.angles.map((angle,index)=>cycle.sample(angle,index*shared.intervalMs))
  expect(results.filter(result=>result.rep)).toHaveLength(test.expectedReps)
  expect(results.filter(result=>result.rule==='partial_rep')).toHaveLength(test.expectedPartials)
})

it('counts a complete push-up only when the body is positioned for it',()=>{
  const engine=createEngine('push-up','right')
  function frame(bend:number,aligned:boolean) {
    const points:Point[]=[]
    points[11]=P(.3,.48)
    points[13]=P(.3,.62)
    points[15]=P(.3+.12*Math.sin(bend*Math.PI/180),.62-.12*Math.cos(bend*Math.PI/180))
    points[23]=P(.55,aligned?.48:.72)
    points[27]=P(.83,.48)
    return points
  }
  const sequence=[...Array(10).fill(172),...Array(12).fill(88),...Array(12).fill(172)]
  expect(sequence.filter((angle,i)=>engine.sample(frame(angle,true),1,90*i)[0].rep)).toHaveLength(1)
  const invalid=createEngine('push-up','right')
  expect(sequence.some((angle,i)=>invalid.sample(frame(angle,false),1,90*i)[0].rep)).toBe(false)
})

it('debounces a sustained visible upper-arm drift into one event',()=>{
  const engine=createEngine('curl','right')
  const points=(a:number)=> {
    const frame=landmarks(176,a)
    frame[24]=P(.30,.30)
    return frame
  }
  const samples=full(30).map((angle,i)=>engine.sample(points(angle),1,i*80)[0])
  expect(samples.filter(sample=>sample.posture==='upper_arm_drift')).toHaveLength(1)
  expect(samples.find(sample=>sample.posture)?.postureAngle).toBeGreaterThan(27)
})
