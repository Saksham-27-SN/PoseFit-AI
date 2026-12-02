import { expect, it } from 'vitest'
import { assessFitness, exerciseEnergy } from './fitnessAssessment'
import type { FitnessAssessment } from './api'

const sample:FitnessAssessment={age:22,height:170,weight:75,sex:'male',goal:'maintain',activity:'light'}
it('computes BMI, resting energy, daily energy and exercise estimates',()=>{
  const result=assessFitness(sample)
  expect(result.bmi).toBeCloseTo(25.95,2)
  expect(result.band.name).toBe('Overweight range')
  expect(Math.round(result.bmr!)).toBe(1708)
  expect(Math.round(result.maintenance!)).toBe(2348)
  expect(result.target).toBe(result.maintenance)
  expect(exerciseEnergy(75,30,3.8)).toBe(150)
})

it('withholds unavailable estimates and avoids an underweight deficit',()=>{
  expect(assessFitness({...sample,sex:null})).toMatchObject({bmr:null,maintenance:null,target:null})
  expect(assessFitness({...sample,weight:46,goal:'lose'}).target).toBeNull()
  expect(assessFitness({...sample,age:74,height:100,weight:36,sex:'female',goal:'lose',activity:'low'}).target).toBeNull()
})
