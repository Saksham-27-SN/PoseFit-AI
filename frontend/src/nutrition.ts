import type { FitnessAssessment } from './api'
import { assessFitness } from './fitnessAssessment'

export type Nutrients={kcal:number;protein:number;carbs:number;fat:number}
export type FoodLog={id:string;label:string;grams:number;per100:Nutrients}
export type Meal={label:string;foods:FoodLog[]}
export type NutritionDay={version:number;water:number;foods:FoodLog[];plan:Meal[];overrides:Record<number,string>;targets:Nutrients|null;water_target:number|null}
export const waterLimit=12000
export const adjustedWater=(water:number,change:number)=>Math.min(waterLimit,Math.max(0,water+change))
export const allergens={milk:'Milk',egg:'Egg',fish:'Fish',shellfish:'Shellfish',nuts:'Tree nuts',peanuts:'Peanuts',wheat:'Wheat',soy:'Soy',sesame:'Sesame'}
export const restrictions={gluten:'Avoid gluten',dairy:'Avoid dairy',egg:'Avoid eggs',legumes:'Avoid legumes',alliums:'Avoid onion and garlic'}
export type NutritionPreferences={
  diet:'vegetarian'|'non-vegetarian'|'vegan';allergies:(keyof typeof allergens)[];
  restrictions:(keyof typeof restrictions)[];preferred:string[];other:string;medical:boolean;workout_meals:boolean
}
export const defaultNutrition:NutritionPreferences={diet:'vegetarian',allergies:[],restrictions:[],preferred:[],other:'',medical:false,workout_meals:false}

function food(label:string,kcal:number,protein:number,carbs:number,fat:number,tags:string[]=[]){
  return {label,per100:{kcal,protein,carbs,fat},tags}
}

// Rounded USDA FoodData Central SR Legacy values. Weights refer to the named preparation.
export const foods={
  oats:food('Rolled oats (dry)',379,13.15,67.7,6.52,['gluten']),
  rice:food('White rice (cooked)',130,2.69,28.17,0.28),
  atta:food('Whole-wheat atta (dry, for roti)',340,13.21,71.97,2.5,['wheat','gluten']),
  dal:food('Lentils / dal (boiled)',116,9.02,20.13,0.38,['legumes']),
  chana:food('Chickpeas / chana (boiled)',164,8.86,27.42,2.59,['legumes']),
  rajma:food('Kidney beans / rajma (boiled)',127,8.67,22.8,0.50,['legumes']),
  tofu:food('Firm tofu (plain)',144,17.3,2.78,8.72,['soy','legumes']),
  curd:food('Plain whole-milk curd',61,3.47,4.66,3.25,['milk','dairy']),
  eggs:food('Egg (hard-boiled, peeled)',155,12.58,1.12,10.61,['egg','non-vegetarian']),
  chicken:food('Chicken breast (roasted)',165,31.02,0,3.57,['non-vegetarian']),
  banana:food('Banana (peeled)',89,1.09,22.84,0.33),
  apple:food('Apple (with skin)',52,0.26,13.81,0.17),
  spinach:food('Spinach / palak (boiled)',23,2.97,3.75,0.26),
  cauliflower:food('Cauliflower / gobi (boiled)',23,1.84,4.11,0.45),
  potato:food('Potato / aloo (boiled)',87,1.87,20.13,0.1),
  peanuts:food('Peanuts (dry-roasted, unsalted)',587,24.35,21.26,49.66,['peanuts','legumes']),
  sesame:food('Sesame seeds / til',573,17.73,23.45,49.67,['sesame']),
  oil:food('Canola oil',884,0,0,100),
}
export type FoodKey=keyof typeof foods
type Ingredient=[FoodKey,number]
type Recipe={label:string;ingredients:Ingredient[]}
type Slot={label:string;share:number;recipes:Recipe[]}

function recipe(label:string,...ingredients:Ingredient[]):Recipe{return {label,ingredients}}
function mainRecipes(side:'spinach'|'cauliflower'):Recipe[]{
  const veg:Ingredient=[side,85]
  return [
    recipe('Dal and rice',['dal',175],['rice',115],veg,['oil',10]),
    recipe('Chana and roti',['chana',145],['atta',40],veg,['oil',9]),
    recipe('Rajma chawal',['rajma',178],['rice',108],veg,['oil',9]),
    recipe('Palak tofu with roti',['tofu',155],['atta',52],veg,['oil',5]),
    recipe('Tofu and rice bowl',['tofu',155],['rice',135],veg,['oil',5]),
    recipe('Chicken and rice bowl',['chicken',105],['rice',170],veg,['oil',13]),
    recipe('Chicken and roti',['chicken',100],['atta',60],veg,['oil',12]),
    recipe('Egg and aloo bowl',['eggs',100],['potato',200],veg,['oil',8]),
    recipe('Curd, rice and palak',['curd',180],['rice',130],veg,['sesame',21]),
    recipe('Til aloo and rice',['potato',165],['rice',110],veg,['sesame',24]),
  ]
}
const mainSlots:Slot[]=[
  {label:'Breakfast',share:.25,recipes:[
    recipe('Banana and peanut oats',['oats',45],['banana',90],['peanuts',28]),
    recipe('Curd, apple and oats',['curd',190],['apple',112],['oats',45],['sesame',10]),
    recipe('Tofu and aloo breakfast bowl',['tofu',155],['potato',172],['spinach',60],['oil',5]),
    recipe('Egg and roti',['eggs',100],['atta',58],['spinach',45],['oil',6]),
    recipe('Dal and roti',['dal',155],['atta',59],['oil',7]),
    recipe('Rice, banana and til',['rice',140],['banana',105],['sesame',27]),
  ]},
  {label:'Lunch',share:.32,recipes:mainRecipes('spinach')},
  {label:'Evening snack',share:.13,recipes:[
    recipe('Roasted peanuts and banana',['peanuts',27],['banana',90]),
    recipe('Curd and apple',['curd',170],['apple',145]),
    recipe('Chana and apple',['chana',110],['apple',90]),
    recipe('Banana and til',['banana',112],['sesame',19]),
    recipe('Egg and banana',['eggs',83],['banana',100]),
    recipe('Tofu and apple',['tofu',90],['apple',125]),
  ]},
  {label:'Dinner',share:.30,recipes:mainRecipes('cauliflower')},
]
const workoutSlots:Slot[]=[
  {label:'Pre-workout (optional)',share:.07,recipes:[
    recipe('Banana',['banana',120]),recipe('Apple and rice',['apple',115],['rice',43]),recipe('Aloo',['potato',115]),
  ]},
  {label:'Post-workout (optional)',share:.11,recipes:[
    recipe('Curd and banana',['curd',170],['banana',90]),recipe('Tofu and banana',['tofu',85],['banana',80]),
    recipe('Dal and rice',['dal',110],['rice',52]),recipe('Egg and apple',['eggs',75],['apple',130]),
  ]},
]
export const isFoodKey=(id:string):id is FoodKey=>Object.hasOwn(foods,id)

export function item(key:FoodKey,grams:number,id:string=key):FoodLog{
  return {id,grams,label:foods[key].label,per100:foods[key].per100}
}

export function totals(list:FoodLog[]):Nutrients{
  return list.reduce((sum,{grams,per100})=>({
    kcal:sum.kcal+grams*per100.kcal/100,protein:sum.protein+grams*per100.protein/100,
    carbs:sum.carbs+grams*per100.carbs/100,fat:sum.fat+grams*per100.fat/100,
  }),{kcal:0,protein:0,carbs:0,fat:0})
}

export function targetBalance(consumed:number,target:number){
  return Math.round(target)-Math.round(consumed)
}

export function nutritionInsight(goal:FitnessAssessment['goal'],consumed:Nutrients,target:Nutrients,prefs:NutritionPreferences,plan:Meal[]){
  if(prefs.medical||prefs.other.trim())return null
  if(consumed.kcal===0)return 'Log a meal to see which nutrients your next meal could help cover.'
  const remaining=targetBalance(consumed.kcal,target.kcal)
  if(remaining<=0)return 'You’ve reached your estimated calorie target. Keep logging as usual so today’s totals reflect what you ate.'
  const macros=['protein','carbs','fat'] as const
  const ranked=macros.map(key=>({key,gap:targetBalance(consumed[key],target[key]),
    share:consumed[key]/target[key]-(goal==='gain'&&key==='protein'?.15:0)}))
    .filter(row=>row.gap>0).sort((a,b)=>a.share-b.share)
  const next=ranked[0]
  if(!next)return 'Your logged meals have reached your estimated macro targets. Use your appetite and usual meal routine for the rest of the day.'
  const {key,gap}=next
  const label={protein:'protein',carbs:'carbohydrates',fat:'fat'}[key]
  const candidates=[...new Set(plan.flatMap(meal=>meal.foods.map(food=>food.id)))].filter(isFoodKey)
    .filter(id=>allowedFood(id,prefs)&&foods[id].per100[key]>0&&id!=='oil')
  const food=candidates.sort((a,b)=> {
    const density=(id:FoodKey)=>foods[id].per100[key]/foods[id].per100.kcal*(prefs.preferred.includes(id)?1.15:1)
    return density(b)-density(a)
  })[0]
  if(!food)return `About ${gap} g of ${label} remain for your estimated target. Use the logged totals to guide your next meal.`
  const name=foods[food].label.split(' (')[0].toLowerCase()
  return goal==='gain'&&key==='protein'
    ? `About ${gap} g of protein remain. If you’re planning another meal, ${name} from your plan can help spread protein across the day.`
    : `About ${gap} g of ${label} remain. If you’re planning another meal, ${name} is one option from your plan.`
}

export function nutritionTargets(assessment:FitnessAssessment){
  const {target}=assessFitness(assessment)
  if(target===null||assessment.sex===null)return null
  const proteinShare=assessment.goal==='gain'?.25:assessment.goal==='lose'?.23:.20
  const fatShare=assessment.goal==='weight-gain'?.32:.30
  return {kcal:Math.round(target),protein:Math.round(target*proteinShare/4),
    carbs:Math.round(target*(1-proteinShare-fatShare)/4),fat:Math.round(target*fatShare/9),
    water:assessment.sex==='male'?3000:2200}
}

export function allowedFood(id:FoodKey,preferences:NutritionPreferences):boolean{
  const tags=foods[id].tags
  return !(tags.some(tag=>preferences.allergies.includes(tag as keyof typeof allergens)||preferences.restrictions.includes(tag as keyof typeof restrictions))||
    (preferences.diet!=='non-vegetarian'&&tags.some(tag=>tag==='non-vegetarian'||tag==='egg'))||
    (preferences.diet==='vegan'&&tags.includes('milk')))
}

export function buildMealPlan(target:Nutrients,prefs:NutritionPreferences,overrides:Record<number,string>={},previous:Meal[]=[]){
  const slots=prefs.workout_meals?
    [...mainSlots.map(slot=>({...slot,share:slot.share*.82})),...workoutSlots]:mainSlots
  const candidates=slots.map(({label,share,recipes})=>recipes
    .filter(({ingredients})=>ingredients.every(([id])=>allowedFood(id,prefs)))
    .map(({label:name,ingredients})=>{
      const base=ingredients.map(([key,grams])=>item(key,grams))
      const scale=target.kcal*share/totals(base).kcal
      const foods=base.map(food=>({...food,grams:Math.max(1,Math.round(food.grams*scale))}))
      return {slot:label,meal:{label:name,foods},nutrition:totals(foods),
        preference:ingredients.filter(([id])=>prefs.preferred.includes(id)).length}
    }))
  if(candidates.some(options=>!options.length))return null
  const score=(actual:Nutrients)=>Math.abs(actual.protein/target.protein-1)+
    Math.abs(actual.carbs/target.carbs-1)+Math.abs(actual.fat/target.fat-1)
  const add=(a:Nutrients,b:Nutrients):Nutrients=>({kcal:a.kcal+b.kcal,protein:a.protein+b.protein,carbs:a.carbs+b.carbs,fat:a.fat+b.fat})
  const scale=(a:Nutrients,f:number):Nutrients=>({kcal:a.kcal*f,protein:a.protein*f,carbs:a.carbs*f,fat:a.fat*f})
  let beam:{indices:number[];total:Nutrients;preference:number}[]=[{indices:[],total:totals([]),preference:0}]
  let assigned=0
  candidates.forEach((options,i)=>{
    assigned+=slots[i].share
    const saved=overrides[i]
    const fixed=options.findIndex(option=>option.meal.label===saved)
    beam=beam.flatMap(state=>options.flatMap((option,index)=>fixed>=0&&fixed!==index?[]:[{
      indices:[...state.indices,index],total:add(state.total,option.nutrition),
      preference:state.preference+option.preference-
        (state.indices.some((selected,position)=>candidates[position][selected].meal.label===option.meal.label)?2:0)-
        (previous[i]?.label===option.meal.label?10:0),
    }])).sort((a,b)=>(score(add(a.total,scale(target,1-assigned)))-a.preference*.045)-
      (score(add(b.total,scale(target,1-assigned)))-b.preference*.045)).slice(0,64)
  })
  return candidates.map((options,i)=>{
    const chosen=options[beam[0].indices[i]]
    const rest=beam[0].indices.reduce((sum,index,position)=>position===i?sum:add(sum,candidates[position][index].nutrition),totals([]))
    return {slot:chosen.slot,meal:chosen.meal,
      alternatives:options.filter(option=>option!==chosen).sort((a,b)=>score(add(rest,a.nutrition))-score(add(rest,b.nutrition))).map(option=>option.meal)}
  })
}

export const localDay=(date=new Date())=>[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-')
