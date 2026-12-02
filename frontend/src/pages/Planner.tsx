import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { CalendarDays, Save, Sparkles } from 'lucide-react'
import { api, type Preferences, type TrainingProfile } from '../api'
import { useAuth } from '../auth'
import { assessFitness, exerciseEnergy } from '../fitnessAssessment'
import { exerciseIds, exercises as exerciseCatalog } from '../exercises'
import { defaultTrainingProfile, injuries, injuryReview, needsInjuryReview } from '../injuryGuide'
import { exerciseChoices, planWorkoutLink, reviewedInjurySessionLimit, weeklyPlan, workoutForEffort } from '../workoutPlan'
import { isHold } from '../vision/movement'
import { ErrorBox, PageHeading } from '../components/common'
import WorkoutRecovery from '../components/WorkoutRecovery'
import { useWorkoutRecovery } from '../workoutRecovery'
import { currentRange } from '../progress'

const goals={gain:'Muscle gain',lose:'Weight loss','weight-gain':'Healthy weight gain',maintain:'Weight maintenance',general:'General fitness'}
const activity={low:'Mostly sedentary',light:'Lightly active',moderate:'Moderately active',high:'Very active'}
function trainingFields(settings:Preferences){
  return {goal:Math.min(7,settings.goal), exercise:settings.exercise, plan_equipment:settings.plan_equipment,
    avoid_exercises:settings.avoid_exercises, pause_for_review:settings.pause_for_review, training_profile:settings.training_profile}
}

export default function Planner(){
  const {user,setUser}=useAuth()
  const {hash}=useLocation()
  const [draft,setDraft]=useState(()=>user?trainingFields(user.settings):null)
  const [edit,setEdit]=useState(hash!=='#weekly-schedule')
  const [preview,setPreview]=useState<typeof draft>(null)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [message,setMessage]=useState('')
  const recovery=useWorkoutRecovery(currentRange('week').until)
  useEffect(()=>{
    if(hash==='#weekly-schedule')document.getElementById('weekly-schedule')?.scrollIntoView()
  },[hash])
  if(!user||!draft)return null
  const settings={...user.settings,...draft}
  const training=settings.training_profile??defaultTrainingProfile
  const assessment=settings.fitness_assessment
  const profile=assessment&&'age' in assessment?assessment:null
  const review=injuryReview(training)
  const choices=exerciseChoices(settings.exercise,settings)
  const displayed={...user.settings,...preview}
  const week=weeklyPlan(displayed.exercise,displayed.goal,new Date(),displayed)
  const safetyPause=Boolean(displayed.pause_for_review||needsInjuryReview(displayed.training_profile))
  const scheduled=week.filter(day=>day.workout).length
  const preferred=displayed.training_profile?.preferred_days??[]
  const usesExtraDays=preferred.length>0&&week.some((day,index)=>day.workout&&!preferred.includes(index))
  const unsavedSafety=Boolean(preview||settings.pause_for_review||needsInjuryReview(training))
  function update<K extends keyof NonNullable<typeof draft>>(key:K,value:NonNullable<typeof draft>[K]){
    setDraft(current=>current?{...current,[key]:value}:current)
    setPreview(null);setMessage('')
  }
  function generate(event:FormEvent){
    event.preventDefault()
    setPreview(draft);setEdit(false);setMessage('Preview generated. Save it to update Overview.')
  }
  async function save(){
    if(!preview||!user||busy)return
    setBusy(true);setError('');setMessage('')
    try{
      const values={...user.settings,...preview}
      delete values.fitness_assessment
      const preferences=await api<Preferences>('/settings','PUT',values)
      setUser({...user,settings:preferences})
      setDraft(trainingFields(preferences));setPreview(null);setMessage('Workout plan saved.')
    }catch(error){setError((error as Error).message)}
    finally{setBusy(false)}
  }
  return <><PageHeading title="Workout Planner" description="Plan your training days, recovery, and next workout."/>
    <section className="panel planner-profile">
      <div><h2>Fitness assessment</h2>{profile?<p>{goals[profile.goal]} · {profile.weight} kg · BMI {assessFitness(profile).bmi.toFixed(1)} · {activity[profile.activity]}</p>:
        <p>Complete your assessment to personalize the plan with your goal and activity level.</p>}</div>
      <Link className="text-link accent" to={profile?'/assessment?edit=1':'/assessment'}>{profile?'Update fitness assessment measurements':'Complete Fitness Assessment'}</Link>
    </section>
    {edit&&<form className="planner-form" onSubmit={generate}>
      <section className="panel"><h2>Training preferences</h2>
      {!profile&&settings.fitness_goal&&<p className="muted">Previously saved goal: {settings.fitness_goal}</p>}
      <div className="form-stack planner-fields">
      <label>Weekly workout target<input type="number" min="1" max="7" required value={settings.goal||''} onChange={e=>update('goal',e.target.valueAsNumber||0)}/></label>
      <label>Available workout time (minutes, optional)<input type="number" min="5" max="90" value={training.duration_minutes??''} onChange={e=>update('training_profile',{...training,duration_minutes:e.target.valueAsNumber||null})}/></label>
      <fieldset className="planner-days"><legend>Preferred workout days</legend><p className="muted">Choose the days to prioritize. The planner fills any remaining sessions around them.</p><div>
        {['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].map((day,index)=>{
          const current=training.preferred_days??[]
          const selected=current.includes(index)
          return <button type="button" className="button secondary small" key={day} aria-label={day} aria-pressed={selected}
            onClick={()=>update('training_profile',{...training,preferred_days:selected?current.filter(item=>item!==index):[...current,index]})}>{day.slice(0,3)}</button>
        })}</div></fieldset>
      <label>Preferred exercise<select value={settings.exercise} onChange={e=>update('exercise',e.target.value as Preferences['exercise'])}>{exerciseIds.map(id=><option key={id} value={id}>{exerciseCatalog[id].name}</option>)}</select></label>
      <label>Available equipment<select value={settings.plan_equipment??'any'} onChange={e=>update('plan_equipment',e.target.value as Preferences['plan_equipment'])}>
        <option value="any">No preference</option><option value="bodyweight">No equipment</option><option value="dumbbells">Dumbbells and bodyweight</option>
      </select></label>
      <label>Training experience<select value={training.experience} onChange={e=>
        update('training_profile',{...training,experience:e.target.value as TrainingProfile['experience']})}>
        <option value="new">New to training</option><option value="regular">Train regularly</option><option value="experienced">Experienced</option>
      </select></label>
      <label>Training focus<select value={training.focus} onChange={e=>
        update('training_profile',{...training,focus:e.target.value as TrainingProfile['focus']})}>
        <option value="balanced">Balanced routine</option><option value="upper">Upper body</option><option value="lower">Lower body</option><option value="core">Core</option>
      </select></label>
      </div></section><section className="panel form-stack" id="recovery"><h2>Injury, medical and recovery preferences</h2>
      <p>Choose an injury to see which movements need review. Injury details are optional and saved to your account only when you save your plan.</p>
      <label>Injury or medical condition<select value={training.injury} onChange={e=>update('training_profile',{
        ...training,injury:e.target.value as TrainingProfile['injury'],note:'',reviewed:false,
      })}>{Object.entries(injuries).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
      {training.injury==='other'&&<label>Other condition or restriction (optional)<textarea rows={2} maxLength={200}
        value={training.note} onChange={e=>update('training_profile',{...training,note:e.target.value})}
        placeholder="Add a brief note for your own review"/></label>}
      {training.injury!=='none'&&training.injury!=='other'&&<label className="check-row">
        <input type="checkbox" checked={training.reviewed} onChange={e=>update('training_profile',{...training,reviewed:e.target.checked})}/>
        I’ve reviewed my exercise restrictions with a healthcare professional
      </label>}
      <label className="check-row"><input type="checkbox" checked={settings.pause_for_review??false}
        onChange={e=>update('pause_for_review',e.target.checked)}/>Pause workouts until I review my restrictions</label>
      <details><summary>Exercises to leave out of my plan</summary>
        <p className="muted">Select exercises you want excluded, including any a healthcare professional has advised you to avoid.</p>
        {exerciseIds.map(id=><label className="check-row" key={id}>
          <input type="checkbox" checked={settings.avoid_exercises?.includes(id)??false} onChange={e=>{
            const current=settings.avoid_exercises??[]
            update('avoid_exercises',e.target.checked?[...current,id]:current.filter(item=>item!==id))
          }}/>{exerciseCatalog[id].name}
        </label>)}
      </details>
      <a className="text-link accent" href="https://www.cdc.gov/physical-activity-basics/guidelines/chronic-health-conditions-and-disabilities.html">Physical activity guidance from the CDC</a>

      {review&&<dl className="planner-guidance">
        <div><dt>Review before doing or modifying</dt><dd>{review.flagged.length?review.flagged.map(id=>exerciseCatalog[id].name).join(', '):'Review the complete plan with your healthcare professional.'}</dd></div>
        <div><dt>Why these movements are flagged</dt><dd>{review.reason}</dd></div>
        <div><dt>Potential alternatives to discuss</dt><dd>{training.injury!=='other'&&choices.length?choices.map(id=>exerciseCatalog[id].name).join(', '):'Ask for alternatives tailored to your condition.'}</dd></div>
        <div><dt>Precautions</dt><dd>{review.precaution} Follow your own exercise restrictions.</dd></div>
      </dl>}
      </section>
      <button className="button primary"><Sparkles size={17}/>Generate My Workout Plan</button>
    </form>}
    <section className="panel planner-schedule" id="weekly-schedule" tabIndex={-1}>
      <div className="section-heading"><div><h2 className="icon-text"><CalendarDays size={19}/>Your weekly workout plan</h2><p>{preview?'Preview':'Saved preferences'} · Monday to Sunday (UTC)</p></div>
      <div className="heading-actions">
        {!edit&&<button type="button" className="button secondary small" disabled={busy} onClick={()=>setEdit(true)}>Edit preferences</button>}
        {preview&&<button type="button" className="button primary small" disabled={busy} onClick={()=>void save()}><Save size={17}/>{busy?'Saving…':'Save workout plan'}</button>}
        {!preview&&!edit&&<button type="button" className="button secondary small" onClick={()=>{setPreview(draft);setMessage('Preview generated. Save it to update Overview.')}}>Regenerate plan</button>}
      </div></div>
      {error&&<ErrorBox message={error}/>}
      {message&&<p role="status" className="notice success">{message}</p>}
      {safetyPause?<p className="notice">No workout days are scheduled while workouts are paused for review. {injuryReview(displayed.training_profile)?.precaution}</p>:
        scheduled===0?<p className="notice">No workout days are scheduled because no exercises match your equipment, exclusions, and injury restrictions.</p>:
        injuryReview(displayed.training_profile)&&displayed.goal>reviewedInjurySessionLimit?
          <p className="notice">{scheduled} of {displayed.goal} requested days scheduled. With a reviewed injury, this planner limits the week to {reviewedInjurySessionLimit} lighter workout days to leave time for recovery. Follow your clinician’s guidance.</p>:
          displayed.goal>7?<p className="notice">7 of {displayed.goal} requested sessions scheduled. This schedule supports one planned session per day.</p>:null}
      {!safetyPause&&usesExtraDays&&<p className="muted">Additional days were scheduled around your preferred days to meet the planned frequency.</p>}
      <ul className="weekly-plan-days">{week.map(({day,label,workout:planned,today})=>{
        const workout=today&&!preview?workoutForEffort(planned,recovery.effort):planned
        return <li key={day} aria-current={today?'date':undefined}>
        <strong className="planner-day-label">{label}{today&&<small>Today</small>}</strong>
        {workout&&!safetyPause?<><div><strong>{exerciseCatalog[workout.exercise].name}</strong><p>{exerciseCatalog[workout.exercise].focus} · {workout.sets} × {workout.target} {isHold(workout.exercise)?'sec hold':'reps'}{workout.sets>1?` · ${workout.rest} sec between sets`:''}</p></div>
          <span className="muted">~{Math.ceil(workout.seconds/60)} min{profile&&<><br/>~{exerciseEnergy(profile.weight,workout.activeSeconds/60,3.5)} kcal during sets</>}</span>
          {!unsavedSafety&&<Link className="button secondary small" to={planWorkoutLink(workout)}>Start Workout</Link>}</>:
          <span>{safetyPause?'Review required':today&&!preview&&recovery.effort==='rest'?'Rest selected today':'Rest & recovery'}</span>}
      </li>})}</ul>
      <p className="muted">Session time includes a brief warm-up and rests. {profile&&<>Calories estimate effort during the sets using the <a className="accent" href="https://pacompendium.com/adult-compendium/">Adult Compendium</a>.</>}</p>
    </section>
    {!safetyPause&&<section className="panel"><WorkoutRecovery state={recovery}/></section>}
  </>
}
