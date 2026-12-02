import { expect, it } from 'vitest'
import { plannedTarget, weeklyPlan } from './workoutPlan'
import { defaultTrainingProfile } from './injuryGuide'
import { exercises } from './exercises'

it.each([1,2,3,4,5,6,7])('schedules %i workout days even for a mostly sedentary beginner',frequency=>{
  const now=new Date('2026-12-02T12:00:00Z')
  const week=weeklyPlan('squat',frequency,now,{
    training_profile:{...defaultTrainingProfile,experience:'new',preferred_days:[1],duration_minutes:5},
    fitness_assessment:{age:25,height:175,weight:75,sex:null,activity:'low',goal:'gain'},
  })
  const workouts=week.flatMap(day=>day.workout?[day.workout]:[])
  expect(workouts).toHaveLength(frequency)
  expect(week.filter(day=>!day.workout)).toHaveLength(7-frequency)
  expect(week[1].workout).not.toBeNull()
  expect(new Set(workouts.map(workout=>workout.exercise)).size).toBe(frequency)
  expect(workouts.every(workout=>workout.sets===1&&workout.seconds<=300)).toBe(true)
  for(let day=0;day<7;day++){
    const previous=week[(day+6)%7].workout,current=week[day].workout
    if(previous&&current)expect(exercises[previous.exercise].group).not.toBe(exercises[current.exercise].group)
  }
})

it('leaves the unselected day for recovery when six preferred days are chosen',()=>{
  const preferred_days=[0,1,2,4,5,6]
  const week=weeklyPlan('squat',6,new Date('2026-12-02T12:00:00Z'),{
    plan_equipment:'bodyweight',training_profile:{...defaultTrainingProfile,preferred_days},
  })
  expect(week.flatMap((day,index)=>day.workout?[index]:[])).toEqual(preferred_days)
  expect(week.every(day=>!day.workout||exercises[day.workout.exercise].equipment==='No equipment')).toBe(true)
})

it('spreads training days across the UTC week and applies the preferred exercise',()=>{
  const week=weeklyPlan('wall-sit',3,new Date('2026-12-02T12:00:00Z'))
  expect(week.filter(day=>day.workout).map(day=>day.day)).toEqual(['2026-11-30','2026-12-02','2026-12-04'])
  expect(week[0].workout).toEqual({exercise:'wall-sit',target:15,sets:2,rest:45,activeSeconds:30,seconds:195})
  expect(week.filter(day=>day.today).map(day=>day.day)).toEqual(['2026-12-02'])
  expect(weeklyPlan('squat',21).filter(day=>day.workout)).toHaveLength(7)
})

it('accepts bounded integer workout targets and preserves defaults for invalid links',()=>{
  const params=new URLSearchParams('target=6&sets=21&rest=0&invalid=1e2')
  expect(plannedTarget(params,'target',10,1,200)).toBe(6)
  expect(plannedTarget(params,'sets',3,1,20)).toBe(3)
  expect(plannedTarget(params,'rest',30,0,300)).toBe(0)
  expect(plannedTarget(params,'invalid',10,1,200)).toBe(10)
})

it('honors exclusions and equipment even when they rule out the preferred exercise',()=>{
  const now=new Date('2026-12-02T12:00:00Z')
  const week=weeklyPlan('curl',7,now,{plan_equipment:'bodyweight',avoid_exercises:['squat']})
  expect(week[0].workout?.exercise).toBe('push-up')
  const suggested=week.flatMap(day=>day.workout?[day.workout.exercise]:[])
  expect(suggested).not.toContain('squat')
  expect(suggested).not.toContain('curl')
  const empty=weeklyPlan('curl',3,now,{plan_equipment:'bodyweight',
    avoid_exercises:['squat','push-up','plank','reverse-lunge','glute-bridge','calf-raise','bird-dog']})
  expect(empty.every(day=>day.workout===null)).toBe(true)
})

it('requires review before scheduling and filters injury flags from a reviewed plan',()=>{
  const now=new Date('2026-12-02T12:00:00Z')
  const profile={...defaultTrainingProfile,injury:'knee' as const}
  expect(weeklyPlan('squat',7,now,{training_profile:profile}).every(day=>!day.workout)).toBe(true)
  const scheduled=weeklyPlan('squat',7,now,{training_profile:{...profile,reviewed:true}}).flatMap(day=>day.workout?[day.workout]:[])
  expect(scheduled).toHaveLength(3)
  expect(scheduled.every(item=>!['squat','reverse-lunge','wall-sit'].includes(item.exercise)&&item.sets===1)).toBe(true)
  expect(weeklyPlan('squat',7,now,{training_profile:{...profile,injury:'other',reviewed:true}}).every(day=>!day.workout)).toBe(true)
})
