import {expect,test} from 'vitest'
import type {FitnessAssessment} from './api'
import {allowedFood,buildMealPlan,defaultNutrition,item,nutritionInsight,nutritionTargets,targetBalance,totals,type NutritionPreferences} from './nutrition'

test('target balance uses displayed precision and distinguishes an excess',()=>{
  expect(targetBalance(33.2,40)).toBe(7)
  expect(targetBalance(40.2,40)).toBe(0)
  expect(targetBalance(44.9,40)).toBe(-5)
})

test('nutrition insight responds to a logged protein gap and observes exclusions',()=>{
  const targets={kcal:2100,protein:110,carbs:250,fat:65}
  const logged={kcal:900,protein:20,carbs:130,fat:25}
  const plan=[{label:'Sample combinations',foods:[item('tofu',80),item('dal',80)]}]
  const prefs:NutritionPreferences={...defaultNutrition,diet:'vegan',allergies:['soy']}
  expect(nutritionInsight('gain',logged,targets,prefs,plan)).toMatch(/90 g of protein.*lentils/)
  expect(nutritionInsight('gain',{...logged,kcal:2250},targets,prefs,plan)).toContain('reached your estimated calorie target')
  expect(nutritionInsight('gain',logged,targets,{...prefs,medical:true},plan)).toBeNull()
})

test('serving weights scale energy and all macronutrients from the same food snapshot',()=>{
  const nutrients=totals([item('rice',158),item('dal',198)])
  expect(nutrients.kcal).toBeCloseTo(435.08)
  expect(nutrients.protein).toBeCloseTo(22.110)
  expect(nutrients.carbs).toBeCloseTo(84.367)
  expect(nutrients.fat).toBeCloseTo(1.195)
})

const assessment:FitnessAssessment={age:30,height:170,weight:72,sex:'male',goal:'maintain',activity:'moderate'}

test('portions and macros are computed from the current assessment',()=>{
  const target=nutritionTargets(assessment)!
  const plan=buildMealPlan(target,defaultNutrition)!
  expect(plan).toHaveLength(4)
  expect(Math.abs(totals(plan.flatMap(slot=>slot.meal.foods)).kcal-target.kcal)).toBeLessThan(25)
  expect(nutritionTargets({...assessment,weight:82})!.kcal).toBeGreaterThan(target.kcal)
  expect(nutritionTargets({...assessment,goal:'lose'})!.kcal).toBeLessThan(target.kcal)
  expect(nutritionTargets({...assessment,sex:null})).toBeNull()
})

test('alternatives respect diet and ingredient exclusions',()=>{
  const prefs:NutritionPreferences={...defaultNutrition,diet:'vegan',allergies:['soy','peanuts','milk'],workout_meals:true}
  const target=nutritionTargets(assessment)!
  const results=buildMealPlan(target,prefs)!
  expect(results).toHaveLength(6)
  for(const slot of results){
    expect(slot.meal.foods.every(food=>!['tofu','peanuts','curd','eggs','chicken'].includes(food.id))).toBe(true)
    for(const alternative of slot.alternatives){
      expect(alternative.foods.every(food=>!['tofu','peanuts','curd','eggs','chicken'].includes(food.id))).toBe(true)
      expect(Math.abs(totals(alternative.foods).kcal-totals(slot.meal.foods).kcal)).toBeLessThan(15)
    }
  }
  expect(allowedFood('oats',{...prefs,restrictions:['gluten']})).toBe(false)
  expect(buildMealPlan(target,{...prefs,allergies:['soy','peanuts','sesame'],restrictions:['legumes','gluten']})).toBeNull()
})
