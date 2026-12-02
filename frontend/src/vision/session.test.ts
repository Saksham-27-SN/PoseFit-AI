import { expect, it } from 'vitest'
import { Session } from './session'

const wall=Date.UTC(2026,0,1)
it('counts a continuous visible hold and clears the timer on a tracking gap',()=>{
  const s=new Session()
  s.start('plank','right',1,1,0,0,wall)
  for(const t of [0,250,500,750]) s.trackHold(true,t,wall+t)
  expect(s.trackHold(true,1300,wall+1300)).toBe(false)
  s.trackHold(false,1500,wall+1500)
  for(const t of [1600,1850,2100,2350]) expect(s.trackHold(true,t,wall+t)).toBe(false)
  expect(s.trackHold(true,2600,wall+2600)).toBe(true)
  expect(s.payload(true)).toMatchObject({reps:0,completed_sets:1,status:'finished',
    sets:[{number:1,reps:0,duration:1}]})
})
it('counts active time only, and rejects concurrent start and inactive reps',()=>{
  const s=new Session()
  s.start('squat','right',1,2,5,100,wall)
  const id=s.id
  s.start('curl','both',9,6,20,150,wall)
  expect(s.id).toBe(id)
  s.pause(3000);s.rep('right',3500,wall+3500)
  expect(s.reps).toBe(0)
  expect(s.duration(7600)).toBe(2)
  s.resume(8000)
  s.rep('right',9300,wall+9300)
  expect(s.status).toBe('rest')
  expect(s.restRemaining(11300)).toBe(3)
  expect(s.duration(11300)).toBe(4)
  s.resume(14300)
  s.rep('right',15500,wall+15500)
  expect(s.payload(true)).toMatchObject({duration:5,reps:2,status:'finished',completed_sets:2})
  expect(s.status).toBe('summary')
})

it('requires one rep from each arm before counting both-arm curl reps',()=>{
  const s=new Session()
  s.start('curl','both',2,1,0,0,wall)
  s.rep('left',1200,wall+1200);s.rep('left',2400,wall+2400)
  expect(s.rep('left',3600,wall+3600)).toBe(false)
  expect(s.reps).toBe(0)
  s.rep('right',4700,wall+4700)
  expect(s.reps).toBe(1)
  s.rep('right',5800,wall+5800)
  expect(s.payload(true)).toMatchObject({reps:2,arm_reps:{left:2,right:2},status:'finished'})
})

it('retains partial sets and respects movement event privacy',()=>{
  const s=new Session()
  s.start('squat','right',3,4,0,0,wall)
  s.observe(90);s.observe(170);s.event('partial_rep',113,1700,'left')
  s.rep('left',2500,wall+2500);s.pause(2700);s.end(5000,wall+5000)
  expect(s.payload(false)).toMatchObject({reps:1,partials:1,events:[],duration:2,status:'ended',
    angles:{min:90,max:170,mean:130,samples:2},sets:[{number:1,reps:1,duration:2}]})
})
