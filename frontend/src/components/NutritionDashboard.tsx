import { Activity, Beef, Droplet, Goal, Leaf, Scale, Wheat } from 'lucide-react'
import type { FitnessAssessment } from '../api'
import { assessFitness } from '../fitnessAssessment'
import { isFoodKey, targetBalance, totals, type FoodLog, type Meal, type Nutrients } from '../nutrition'

export const round=(value:number)=>Math.round(value).toLocaleString()
export const unit=(metric:keyof Nutrients)=>metric==='kcal'?'kcal':'g'
export const metrics={kcal:'Calories',protein:'Protein',carbs:'Carbohydrates',fat:'Fat'} as const

const goalLabels:Record<FitnessAssessment['goal'],string>={gain:'Muscle gain',lose:'Weight loss','weight-gain':'Healthy weight gain',maintain:'Weight maintenance',general:'General fitness'}
const advice:Record<FitnessAssessment['goal'],string>={
  gain:'Spread protein across meals to support strength training.',
  lose:'Choose regular, balanced meals and adjust portions to your appetite.',
  'weight-gain':'Use regular meals and snacks to support gradual weight gain.',
  maintain:'Keep meal portions and activity consistent across the week.',
  general:'Aim for variety and build a meal routine you can sustain.',
}

export function FitnessStrip({profile,diet,target}:{profile:FitnessAssessment;diet:string;target:number|null}){
  const bmi=assessFitness(profile)
  const data=[
    {label:'Fitness goal',value:goalLabels[profile.goal],Icon:Goal},
    {label:'Current weight',value:profile.weight.toLocaleString()+' kg',Icon:Scale},
    {label:'BMI category',value:bmi.band.name,Icon:Activity},
    {label:'Diet preference',value:diet,Icon:Leaf},
  ]
  return <section className="panel nutrition-profile" aria-label="Fitness profile">
    <div><h2>Your fitness profile</h2><dl>{data.map(({label,value,Icon})=><div key={label}>
      <Icon size={19} aria-hidden="true"/><div><dt>{label}</dt><dd>{value}</dd></div>
    </div>)}</dl></div>
    <aside><span>Estimated daily target</span><strong>{target===null?'Unavailable':round(target)+' kcal'}</strong>
      {target!==null&&<p>{advice[profile.goal]}</p>}</aside>
  </section>
}

const macroRows=[{key:'protein',Icon:Beef},{key:'carbs',Icon:Wheat},{key:'fat',Icon:Droplet}] as const
const percentage=(value:number,target:number)=>Math.min(100,value/target*100)
function balance(value:number,target:number,unit:string){
  const difference=targetBalance(value,target)
  return difference===0?'Target reached':round(Math.abs(difference))+' '+unit+(difference>0?' remaining':' above target')
}

export function NutritionMetrics({consumed,target,plan,metric,setMetric}:{consumed:Nutrients;target:Nutrients|null;plan:Meal[];metric:keyof Nutrients;setMetric:(key:keyof Nutrients)=>void}){
  const value=target?percentage(consumed.kcal,target.kcal):0
  const planned=totals(plan.flatMap(meal=>meal.foods))[metric]
  const comparison=target?balance(consumed.kcal,target.kcal,'kcal'):'Target unavailable'
  return <section className="panel nutrition-metrics">
    <h2>Daily nutrition</h2>
    <div className="nutrition-progress-layout">
      <div className="nutrition-calories">
        <button type="button" className="nutrition-ring" aria-label={'Calories: '+round(consumed.kcal)+' kcal logged, '+comparison}
          aria-pressed={metric==='kcal'} onClick={()=>setMetric('kcal')}>
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle className="nutrition-ring-track" cx="60" cy="60" r="51"/>
            {value>0&&<circle className="nutrition-ring-fill" cx="60" cy="60" r="51" pathLength="100" strokeDasharray="100" strokeDashoffset={100-value} transform="rotate(-90 60 60)"/>}
          </svg>
          <span><strong>{round(consumed.kcal)}</strong><small>kcal consumed</small>
            {target&&<small>of {round(target.kcal)} kcal</small>}</span>
        </button>
        <small>{comparison}</small>
      </div>
      <div className="nutrition-macro-rows">{macroRows.map(({key,Icon})=><div key={key} className={'nutrition-macro '+key}>
        <button type="button" aria-pressed={metric===key} onClick={()=>setMetric(key)}>
          <span><Icon size={17} aria-hidden="true"/>{metrics[key]}</span>
          <strong>{round(consumed[key])} {target?' / '+round(target[key]):''} g</strong>
        </button>
        {target&&<><progress aria-label={metrics[key]+' progress'} max={target[key]} value={Math.min(consumed[key],target[key])}/>
          <small className="nutrition-macro-balance">{balance(consumed[key],target[key],'g')}</small></>}
      </div>)}</div>
    </div>
    {plan.length>0&&<details className="nutrition-distribution"><summary>View {metrics[metric].toLowerCase()} by meal</summary>
      <div className="nutrition-bars">{plan.map((meal,index)=>{
        const amount=totals(meal.foods)[metric]
        return <div key={index}><span>{meal.label}</span><div aria-hidden="true"><i style={{width:(planned?percentage(amount,planned):0)+'%'}}/></div><strong>{round(amount)} {unit(metric)}</strong></div>
      })}</div></details>}
  </section>
}

// Approximate edible weights for the preparation shown in the USDA food catalog.
// Roti uses a kitchen estimate of 30 g dry atta per medium roti.
const measure={
  oats:[81,'cup'],rice:[158,'cup'],atta:[30,'roti'],dal:[198,'cup'],chana:[164,'cup'],rajma:[177,'cup'],
  tofu:[126,'half-cup'],curd:[245,'cup'],eggs:[50,'large egg'],chicken:[140,'cup, diced'],
  banana:[118,'medium banana'],apple:[182,'medium apple'],spinach:[180,'cup'],cauliflower:[124,'cup'],
  potato:[156,'medium potato'],peanuts:[9,'tbsp'],sesame:[9,'tbsp'],oil:[13.6,'tbsp'],
} as const

export function householdServing(food:FoodLog){
  if(!isFoodKey(food.id))return null
  const [portion,unit]=measure[food.id]
  const amount=food.grams/portion
  const rounded=Math.round(amount*10)/10
  const plural=unit==='cup, diced'?'cups, diced':unit==='half-cup'?'half-cups':unit==='tbsp'?unit:unit+'s'
  return rounded===0?'Less than 0.1 '+unit:'≈ '+rounded.toLocaleString()+' '+(rounded===1?unit:plural)
}
