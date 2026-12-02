import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { CalendarDays, Check, Lightbulb, RefreshCw, Save, Settings2, Utensils } from 'lucide-react'
import { api } from '../api'
import { useAuth } from '../auth'
import { useData } from '../hooks'
import { ErrorBox, PageHeading } from '../components/common'
import { adjustedWater, allergens, allowedFood, buildMealPlan, defaultNutrition, foods, isFoodKey, item, localDay, nutritionInsight, nutritionTargets, restrictions, totals,
  type FoodLog, type Nutrients, type NutritionDay, type NutritionPreferences } from '../nutrition'
import { FitnessStrip, householdServing, metrics, NutritionMetrics, round, unit } from '../components/NutritionDashboard'
import HydrationTracker from '../components/HydrationTracker'
import './nutrition.css'

const foodKeys=Object.keys(foods).filter(isFoodKey)
const diets={'vegetarian':'Vegetarian','non-vegetarian':'Non-vegetarian',vegan:'Vegan'}
const slots=['Breakfast','Lunch','Evening snack','Dinner','Pre-workout','Post-workout']

function Choices<T extends string>({label,options,selected,onChange,limit=Infinity}:{label:string;options:[T,string][];selected:T[];onChange:(values:T[])=>void;limit?:number}){
  return <fieldset className="nutrition-choices"><legend>{label}</legend><div>{options.map(([key,name])=><label className="check-row" key={key}>
    <input type="checkbox" checked={selected.includes(key)} disabled={selected.length>=limit&&!selected.includes(key)}
      onChange={event=>onChange(event.target.checked?[...selected,key]:selected.filter(value=>value!==key))}/>{name}
  </label>)}</div></fieldset>
}

function DietPreferences({saved,onSave}:{saved:NutritionPreferences|null;onSave:(preferences:NutritionPreferences)=>void}){
  const [prefs,setPrefs]=useState(saved??defaultNutrition)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  async function submit(event:FormEvent){
    event.preventDefault()
    setBusy(true);setError('')
    try{onSave(await api<NutritionPreferences>('/nutrition/preferences','PUT',prefs))}
    catch(error){setError((error as Error).message)}
    finally{setBusy(false)}
  }
  return <details id="nutrition-preferences" className="panel nutrition-preferences" open>
    <summary>{saved?'Edit Dietary Preferences':'Set your dietary preferences'}</summary>
    <form className="form-stack" onSubmit={submit}>
      <label>Eating style<select value={prefs.diet} onChange={e=>setPrefs({...prefs,diet:e.target.value as NutritionPreferences['diet']})}>
        {Object.entries(diets).map(([key,name])=><option key={key} value={key}>{name}</option>)}
      </select></label>
      <Choices label="Food allergies" options={Object.entries(allergens) as [keyof typeof allergens,string][]} selected={prefs.allergies} onChange={allergies=>setPrefs({...prefs,allergies})}/>
      <Choices label="Dietary restrictions" options={Object.entries(restrictions) as [keyof typeof restrictions,string][]} selected={prefs.restrictions} onChange={restrictions=>setPrefs({...prefs,restrictions})}/>
      <Choices label="Preferred foods (up to 16)" options={foodKeys.filter(key=>allowedFood(key,prefs)).map(key=>[key,foods[key].label])}
        selected={prefs.preferred.filter(key=>isFoodKey(key)&&allowedFood(key,prefs))} limit={16} onChange={preferred=>setPrefs({...prefs,preferred})}/>
      <label>Other allergy or dietary restriction<textarea value={prefs.other} maxLength={200} rows={2} onChange={e=>setPrefs({...prefs,other:e.target.value})}/><small>Automatic menus pause when you enter a restriction the catalog cannot screen.</small></label>
      <label className="check-row"><input type="checkbox" checked={prefs.medical} onChange={e=>setPrefs({...prefs,medical:e.target.checked})}/>I follow a medically prescribed diet or fluid limit</label>
      <label className="check-row"><input type="checkbox" checked={prefs.workout_meals} onChange={e=>setPrefs({...prefs,workout_meals:e.target.checked})}/>Include optional pre- and post-workout meals</label>
      {error&&<ErrorBox message={error}/>}
      <button className="button primary" disabled={busy}>{busy?'Saving…':'Save dietary preferences'}</button>
    </form>
  </details>
}

function FoodEditor({entry,disabled,onSave,onRemove}:{entry:FoodLog;disabled:boolean;onSave:(grams:number)=>void;onRemove:()=>void}){
  return <form className="nutrition-log-row" onSubmit={e=>{e.preventDefault();onSave(Number(new FormData(e.currentTarget).get('grams')))} }>
    <span>{entry.label}<small>{round(totals([entry]).kcal)} kcal</small></span>
    <label>Grams<input name="grams" type="number" min="1" max="2000" required defaultValue={entry.grams} key={entry.grams}/></label>
    <button disabled={disabled} className="button secondary small">Update</button>
    <button disabled={disabled} type="button" className="button secondary small" aria-label={'Remove '+entry.label} onClick={onRemove}>Remove</button>
  </form>
}

function DayPanel({day,today,initial,prefs,reload}:{day:string;today:boolean;initial:NutritionDay;prefs:NutritionPreferences|null;reload:()=>void}){
  const assessment=useAuth().user?.settings.fitness_assessment
  const profile=assessment&&'age' in assessment?assessment:null
  const [record,setRecord]=useState(initial)
  const savedRecord=useRef(initial)
  const pendingSave=useRef(Promise.resolve())
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [message,setMessage]=useState('')
  useEffect(()=>{
    if(!message)return
    const timeout=window.setTimeout(()=>setMessage(''),5000)
    return ()=>window.clearTimeout(timeout)
  },[message])
  const [replacing,setReplacing]=useState<number|null>(null)
  const [metric,setMetric]=useState<keyof Nutrients>('kcal')
  const automatic=prefs&&!prefs.medical&&!prefs.other.trim()
  const targets=useMemo(()=>profile&&automatic?nutritionTargets(profile):null,[profile,automatic])
  const options=useMemo(()=>today&&prefs&&targets?buildMealPlan(targets,prefs,record.overrides):null,[today,prefs,targets,record.overrides])
  const plan=today?(options?.map(option=>option.meal)??[]):record.plan
  const target=today?targets:record.targets
  const waterTarget=today?targets?.water:record.water_target
  const consumed=totals(record.foods)
  const insight=today&&profile&&target&&prefs?nutritionInsight(profile.goal,consumed,target,prefs,plan):null
  const snapshot=today?{...record,plan,targets:targets?{kcal:targets.kcal,protein:targets.protein,carbs:targets.carbs,fat:targets.fat}:null,water_target:waterTarget??null}:record
  // Water and food share the same versioned record, but only food saves update page state.
  function persist(change:(current:NutritionDay)=>NutritionDay){
    const request=pendingSave.current.then(async()=>{
      const current=savedRecord.current
      savedRecord.current=await api<NutritionDay>('/nutrition/days/'+day,'PUT',change(current))
      return savedRecord.current
    })
    pendingSave.current=request.then(()=>undefined,()=>undefined)
    return request
  }
  async function saveWater(change:number){
    const next=await persist(current=>({...current,water:adjustedWater(current.water,change)}))
    return next.water
  }
  async function save(data:NutritionDay,success='Nutrition log saved.'){
    setBusy(true);setError('');setMessage('')
    try{setRecord(await persist(current=>({...data,water:current.water,version:current.version})));setMessage(success);return true}
    catch(error){setError((error as Error).message);return false}
    finally{setBusy(false)}
  }
  async function regenerate(){
    if(!prefs||!targets)return
    const pinned:Record<number,string>={}
    plan.forEach((meal,index)=>{
      if(record.foods.some(food=>food.id.startsWith('meal-'+index+'-')))pinned[index]=meal.label
    })
    const next=buildMealPlan(targets,prefs,pinned,plan)
    if(!next||next.every((slot,index)=>slot.meal.label===plan[index]?.label)){
      setMessage('No different complete plan fits your preferences and logged meals.')
      return
    }
    const overrides=Object.fromEntries(next.map(({meal},index)=>[index,meal.label]))
    if(await save({...snapshot,overrides,plan:next.map(slot=>slot.meal)},'Diet plan regenerated. Your food and water logs were kept.'))setReplacing(null)
  }
  function logFood(event:FormEvent<HTMLFormElement>){
    event.preventDefault()
    const input=new FormData(event.currentTarget),id=String(input.get('food'))
    if(isFoodKey(id))void save({...snapshot,foods:[...record.foods,item(id,Number(input.get('grams')),crypto.randomUUID())]})
  }
  async function logCustomFood(event:FormEvent<HTMLFormElement>){
    event.preventDefault()
    const form=event.currentTarget
    const input=new FormData(form)
    const per100={kcal:Number(input.get('kcal')),protein:Number(input.get('protein')),carbs:Number(input.get('carbs')),fat:Number(input.get('fat'))}
    const label=String(input.get('label')).trim()
    if(!label)return
    const entry={id:crypto.randomUUID(),label,grams:Number(input.get('grams')),per100}
    if(await save({...snapshot,foods:[...record.foods,entry]}))form.reset()
  }
  const loggedMeals=slots.flatMap((slot,index)=>{
    const entries=record.foods.filter(food=>food.id.startsWith('meal-'+index+'-'))
    return entries.length?[{name:slot,count:entries.length,kcal:totals(entries).kcal}]:[]
  })
  const extras=record.foods.filter(food=>!/^meal-[0-5]-/.test(food.id))
  return <>
    {today&&profile&&<FitnessStrip profile={profile} diet={prefs?diets[prefs.diet]:'Choose a diet'} target={targets?.kcal??null}/>}
    {today&&!profile&&<section className="panel"><h2>Start with your Fitness Assessment</h2><p>Use your saved measurements, activity and goal to calculate your nutrition targets.</p><Link className="button primary" to="/assessment">Complete Fitness Assessment</Link></section>}
    {today&&profile&&!prefs&&<p className="notice">Save your dietary preferences to generate your plan.</p>}
    {today&&prefs&&!automatic&&<p className="notice">Automatic meal and hydration targets are paused. Ask a registered dietitian how to adapt meals and fluids to your restrictions. You can still track your intake.</p>}
    {today&&profile&&automatic&&!targets&&<p className="notice">A daily calorie estimate is unavailable for your assessment. <Link className="accent" to="/assessment?edit=1">Review your assessment</Link></p>}
    {today&&targets&&!options&&<p className="notice">The food catalog has too few matching recipes to build a complete menu. Your dietary exclusions still apply.</p>}
    {error&&<div className="nutrition-feedback nutrition-feedback-error"><ErrorBox message={error}/><button type="button" className="button secondary small" onClick={reload}>Reload saved log</button></div>}
    {message&&<p className="nutrition-feedback notice success" role="status">{message}</p>}
    <div className="nutrition-overview">
      <NutritionMetrics consumed={consumed} target={target??null} plan={plan} metric={metric} setMetric={setMetric}/>
      <HydrationTracker initialWater={initial.water} target={waterTarget} saveChange={saveWater}/>
    </div>
    {insight&&<aside className="nutrition-insight" aria-labelledby="nutrition-insight-title">
      <Lightbulb size={18} aria-hidden="true"/>
      <div><h2 id="nutrition-insight-title">Nutrition Insight</h2><p>{insight}</p></div>
    </aside>}
    {plan.length>0&&<section className="panel nutrition-plan">
      <div className="section-heading"><div><h2>{today?'Daily meal chart':'Saved meal plan'}</h2>
        <p>About {round(totals(plan.flatMap(meal=>meal.foods)).kcal)} kcal planned · ingredient photos</p></div>
        {today&&<div className="heading-actions">
          <button type="button" className="button secondary small" disabled={busy} onClick={()=>void regenerate()}><RefreshCw size={16}/>Regenerate diet plan</button>
          <button type="button" className="button secondary small" disabled={busy} onClick={()=>void save(snapshot,'Meal plan saved.')}><Save size={16}/>Save meal plan</button>
        </div>}</div>
      <div className="nutrition-meals">{plan.map((meal,index)=>{
        const values=totals(meal.foods),prefix='meal-'+index+'-'
        const logged=record.foods.some(food=>food.id.startsWith(prefix))
        const alternatives=options?.[index].alternatives??[]
        const photoFoods=meal.foods.filter(food=>isFoodKey(food.id))
        return <article key={index}>
          {photoFoods.length>0&&<div className="nutrition-photo" aria-label="Recipe ingredient photos" role="group">
            {photoFoods.map(food=><img key={food.id} src={'/nutrition-ingredients/'+food.id+'.jpg'} alt={food.label} loading="lazy" width={288} height={288}/>)}
          </div>}
          <div className="nutrition-meal-content">
          <header><span><Utensils size={15}/>{options?.[index].slot??slots[index]}</span><strong>{round(values.kcal)} kcal</strong></header>
          <h3>{meal.label}</h3>
          <dl className="nutrition-meal-macros">{(['protein','carbs','fat'] as const).map(key=><div key={key}><dt>{metrics[key]}</dt><dd>{round(values[key])} g</dd></div>)}</dl>
          <details className="nutrition-ingredients"><summary>View ingredients <small>{meal.foods.length} items · {round(meal.foods.reduce((sum,food)=>sum+food.grams,0))} g total</small></summary>
            <ul>{meal.foods.map(food=><li key={food.id}><span>{food.label}</span><strong>{food.grams} g <small>{householdServing(food)}</small></strong></li>)}</ul>
          </details>
          {today&&<div className="heading-actions"><button className="button primary small" type="button" disabled={busy||logged||record.foods.length+meal.foods.length>60}
            onClick={()=>void save({...snapshot,foods:[...record.foods,...meal.foods.map(food=>({...food,id:prefix+food.id}))]})}><Check size={15}/>{logged?'Meal logged':'Mark as consumed'}</button>
            {alternatives.length>0&&<button className="button secondary small" type="button" disabled={busy} aria-expanded={replacing===index}
              onClick={()=>setReplacing(replacing===index?null:index)}>Replace meal</button>}</div>}
          {replacing===index&&<ul className="nutrition-alternatives">{alternatives.map(alternative=><li key={alternative.label}><button type="button"
            className="button secondary small" disabled={busy} onClick={async()=>{
              if(!prefs||!targets)return
              const overrides=Object.fromEntries(plan.map((meal,i)=>[i,i===index?alternative.label:meal.label]))
              const updated=buildMealPlan(targets,prefs,overrides)
              if(updated&&await save({...snapshot,overrides,plan:updated.map(value=>value.meal)}))setReplacing(null)
            }}>
            {alternative.label} · {round(totals(alternative.foods).kcal)} kcal</button></li>)}</ul>}
          </div>
        </article>
      })}</div>
    </section>}
    <details className="panel nutrition-food-log"><summary><strong>Food log</strong><span>{record.foods.length} {record.foods.length===1?'item':'items'} · {round(consumed.kcal)} kcal logged</span></summary>
      {record.foods.length>0&&<ul className="nutrition-logged-meals">{loggedMeals.map(meal=><li key={meal.name}>{meal.name} · {meal.count} items <strong>{round(meal.kcal)} kcal</strong></li>)}
        {extras.length>0&&<li>Additional foods · {extras.length} items <strong>{round(totals(extras).kcal)} kcal</strong></li>}</ul>}
      {record.foods.length===0?<p>No food logged for this date.</p>:record.foods.map((entry,index)=><FoodEditor key={entry.id} entry={entry} disabled={busy}
        onSave={grams=>void save({...snapshot,foods:record.foods.map((value,i)=>i===index?{...value,grams}:value)})}
        onRemove={()=>void save({...snapshot,foods:record.foods.filter((_,i)=>i!==index)})}/>)}
      <form className="nutrition-log-row" onSubmit={logFood}><label>Food<select name="food" required defaultValue="">
        <option value="" disabled>Choose food you ate</option>{foodKeys.map(key=><option key={key} value={key}>{foods[key].label}</option>)}</select></label>
        <label>Grams<input name="grams" type="number" min="1" max="2000" required/></label>
        <button className="button primary" disabled={busy||record.foods.length>=60}>Add food</button>
      </form>
      <details><summary>Log a food from its nutrition label</summary>
        <p>Enter the package’s nutrition values per 100 g and the amount you ate.</p>
        <form className="nutrition-custom" onSubmit={logCustomFood}>
          <label>Food name<input name="label" required maxLength={80} pattern=".*\S.*"/></label>
          <label>Amount eaten (g)<input name="grams" type="number" min="1" max="2000" required/></label>
          {(Object.keys(metrics) as (keyof Nutrients)[]).map(key=><label key={key}>{metrics[key]} ({unit(key)}) per 100 g
            <input name={key} type="number" min="0" max={key==='kcal'?900:100} step=".01" required/></label>)}
          <button className="button secondary" disabled={busy||record.foods.length>=60}>Add label entry</button>
        </form>
      </details>
    </details>
  </>
}

export default function Nutrition(){
  const today=localDay()
  const [day,setDay]=useState(today)
  const preferences=useData<NutritionPreferences|null>('/nutrition/preferences')
  const daily=useData<NutritionDay>('/nutrition/days/'+day)
  const [saved,setSaved]=useState<NutritionPreferences>()
  const [editingPreferences,setEditingPreferences]=useState(false)
  const dietaryPreferences=saved??preferences.data
  return <div className="nutrition-page">
    <PageHeading title="Nutrition & Diet" description="Your meals, daily targets, and hydration in one place.">
      <div className="nutrition-heading-actions">
        {day===today&&dietaryPreferences&&<button type="button" className="button secondary small" aria-expanded={editingPreferences}
          aria-controls={editingPreferences?'nutrition-preferences':undefined} onClick={()=>setEditingPreferences(open=>!open)}><Settings2 size={16}/>{editingPreferences?'Close Dietary Preferences':'Edit Dietary Preferences'}</button>}
        <label className="nutrition-date"><span><CalendarDays size={15}/> Log date</span><input type="date" max={today} min="2000-01-01" value={day} onChange={e=>{if(e.target.value&&e.target.validity.valid)setDay(e.target.value)}}/></label>
      </div>
    </PageHeading>
    {preferences.error||daily.error?<><ErrorBox message={preferences.error??daily.error??''}/><button className="button secondary" onClick={()=>{preferences.reload();daily.reload()}}>Reload nutrition data</button></>:
      dietaryPreferences===undefined||!daily.data?<p className="panel loading" role="status">Loading your nutrition data…</p>:<>
        {day===today&&(!dietaryPreferences||editingPreferences)&&<DietPreferences saved={dietaryPreferences} onSave={prefs=>{setSaved(prefs);setEditingPreferences(false)}}/>}
        <DayPanel key={day} day={day} today={day===today} initial={daily.data} prefs={dietaryPreferences} reload={daily.reload}/>
      </>}
    <p className="nutrition-sources muted">Food values vary by ingredient and preparation. Check labels and preparation for allergens and cross-contact. <a href="https://www.fda.gov/consumers/consumer-updates/have-food-allergies-read-label">Food allergy guidance</a> · <a href="https://fdc.nal.usda.gov/">USDA food data</a> · <a href="https://www.canada.ca/en/health-canada/services/food-nutrition/healthy-eating/dietary-reference-intakes/tables/reference-values-macronutrients.html">Nutrition reference ranges</a> · <a href="https://www.nationalacademies.org/read/10925/chapter/10">Hydration reference</a></p>
  </div>
}
