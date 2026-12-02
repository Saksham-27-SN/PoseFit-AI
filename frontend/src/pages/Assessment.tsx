import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Activity, CalendarDays, ClipboardList, PersonStanding, Ruler, Scale, Target } from 'lucide-react'
import { api, type FitnessAssessment, type Profile } from '../api'
import { useAuth } from '../auth'
import { ErrorBox, PageHeading } from '../components/common'
import { assessBmi, assessFitness, bmiBands, exerciseEnergy } from '../fitnessAssessment'
import { injuryReview } from '../injuryGuide'

const goals={lose:'Weight Loss',gain:'Muscle Gain','weight-gain':'Healthy Weight Gain',maintain:'Maintain Weight',general:'General Fitness'}
const activity={low:'Mostly sedentary',light:'Lightly active',moderate:'Moderately active',high:'Very active'}
const sampleActivities={walk:{label:'Moderate walk',met:3.8},cycle:{label:'Leisure cycling',met:4}}
const kcal=(value:number|null)=>value===null?'Unavailable':`${Math.round(value).toLocaleString()} kcal`

function readLiveMeasurements(form:HTMLFormElement){
  function validNumber(name:string){
    const field=form.elements.namedItem(name)
    return field instanceof HTMLInputElement&&field.validity.valid&&Number.isFinite(field.valueAsNumber)?field.valueAsNumber:null
  }
  const goal=form.elements.namedItem('goal')
  return {height:validNumber('height'),weight:validNumber('weight'),
    goal:goal instanceof HTMLSelectElement&&Object.hasOwn(goals,goal.value)?goal.value as FitnessAssessment['goal']:null}
}

const bmiMin=bmiBands[0].min
const bmiMax=bmiBands.at(-1)!.max
const markerPosition=(bmi:number)=>(Math.min(bmiMax,Math.max(bmiMin,bmi))-bmiMin)/(bmiMax-bmiMin)*100

function LiveSummary({height,weight,goal}:ReturnType<typeof readLiveMeasurements>){
  const result=height!==null&&weight!==null?assessBmi({height,weight}):null
  return <aside className="panel fitness-live" aria-labelledby="fitness-live-title">
    <h2 className="icon-text" id="fitness-live-title"><Activity size={19} aria-hidden="true"/>Live Fitness Summary</h2>
    <div aria-live="polite" aria-atomic="true" className="fitness-live-bmi">
      <span className="muted">Estimated BMI</span>
      <strong>{result?result.bmi.toFixed(1):'—'}</strong>
      <p>{result?.band.name??'Enter a valid height and weight.'}</p>
    </div>
    <div className="fitness-bmi-scale fitness-live-scale" aria-hidden="true">
      {result&&<span className="fitness-bmi-marker" style={{left:markerPosition(result.bmi)+'%'}}>▼</span>}
      {bmiBands.map(band=><span key={band.name} style={{flexGrow:band.max-band.min,background:band.color}}/>)}
    </div>
    <dl><div><dt>Current weight</dt><dd>{weight===null?'—':weight.toLocaleString()+' kg'}</dd></div>
      <div><dt>Fitness goal</dt><dd>{goal?goals[goal]:'—'}</dd></div></dl>
    <p className="muted">BMI is a screening estimate. Fitness also includes factors such as strength and endurance.</p>
  </aside>
}

export default function Assessment() {
  const {user,setUser}=useAuth()
  const location=useLocation()
  const navigate=useNavigate()
  const stored=user?.settings.fitness_assessment
  const initial=stored&&'age' in stored?stored:null
  const [assessment,setAssessment]=useState(initial)
  const [live,setLive]=useState<ReturnType<typeof readLiveMeasurements>>(()=>initial??{height:null,weight:null,goal:null})
  const [editing,setEditing]=useState(!initial||new URLSearchParams(location.search).has('edit'))
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [message,setMessage]=useState('')
  const [bandIndex,setBandIndex]=useState<number|null>(null)
  const [duration,setDuration]=useState(30)
  const [example,setExample]=useState<keyof typeof sampleActivities>('walk')
  const next=location.state?.next
  if(!user)return null
  const returnPath=typeof next==='string'&&/^\/(?!\/)/.test(next)&&!next.startsWith('/assessment')?next:'/dashboard'
  async function save(value:FitnessAssessment|{skipped:true}) {
    setBusy(true);setError('');setMessage('')
    try {
      const profile=await api<Profile>('/fitness-assessment','PUT',value)
      setUser(profile)
      if('skipped' in value){navigate(returnPath,{replace:true});return}
      setAssessment(value);setEditing(false);setBandIndex(null);setMessage('Assessment saved.')
    } catch(err){setError((err as Error).message)}
    finally{setBusy(false)}
  }
  function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values=new FormData(event.currentTarget)
    void save({age:Number(values.get('age')),height:Number(values.get('height')),weight:Number(values.get('weight')),
      sex:(values.get('sex')||null) as FitnessAssessment['sex'],goal:values.get('goal') as FitnessAssessment['goal'],
      activity:values.get('activity') as FitnessAssessment['activity']})
  }
  const result=assessment&&assessFitness(assessment)
  const restricted=Boolean(injuryReview(user.settings.training_profile)||user.settings.pause_for_review)
  return <>
    <PageHeading title="Fitness Assessment" description="Get an adult fitness estimate and use it as a starting point for your workout plan."/>
    {error&&<ErrorBox message={error}/>}
    {message&&<p className="notice success" role="status">{message}</p>}
    {editing?<div className="fitness-edit-layout"><form className="panel form-stack fitness-form" onSubmit={submit} onChange={event=>setLive(readLiveMeasurements(event.currentTarget))}>
      <h2 className="icon-text"><ClipboardList size={20} aria-hidden="true"/>{assessment?'Update your measurements':'Your measurements'}</h2>
      <p>For adults 20 and over. Your measurements are saved to your account when you submit.</p>
      <div className="fitness-fields">
        <label><span className="icon-text"><CalendarDays size={15} aria-hidden="true"/>Age</span><input name="age" type="number" min="20" max="120" required defaultValue={assessment?.age}/></label>
        <label><span className="icon-text"><Ruler size={15} aria-hidden="true"/>Height (cm)</span><input name="height" type="number" min="80" max="260" step="0.1" required defaultValue={assessment?.height}/></label>
        <label><span className="icon-text"><Scale size={15} aria-hidden="true"/>Weight (kg)</span><input name="weight" type="number" min="25" max="400" step="0.1" required defaultValue={assessment?.weight}/></label>
        <label><span>Sex for calorie estimation (optional)</span><select name="sex" defaultValue={assessment?.sex??''}>
          <option value="">Prefer not to say</option><option value="female">Female</option><option value="male">Male</option></select></label>
        <label><span className="icon-text"><Target size={15} aria-hidden="true"/>Fitness goal</span><select name="goal" defaultValue={assessment?.goal??''} required>
          <option value="" disabled>Choose your goal</option>{Object.entries(goals).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
        <label><span className="icon-text"><PersonStanding size={15} aria-hidden="true"/>Physical activity level</span><select name="activity" defaultValue={assessment?.activity??''} required>
          <option value="" disabled>Choose your activity level</option>{Object.entries(activity).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
      </div>
      <div className="heading-actions fitness-edit-actions">
        <button className="button primary" disabled={busy}>Save and view results</button>
        {assessment?<button type="button" className="button secondary" onClick={()=>{setError('');setEditing(false)}} disabled={busy}>Cancel</button>:
          <button type="button" className="button secondary" onClick={()=>void save({skipped:true})} disabled={busy}>Skip assessment</button>}
      </div>
    </form><LiveSummary {...live}/></div>:assessment&&result&&<>
      <div className="fitness-results-layout">
      <section className="panel fitness-bmi" aria-label="BMI chart">
        <div className="section-heading"><div><h2>Your BMI</h2><p>BMI is one screening measure. Fitness also includes factors such as strength and endurance.</p></div>
          <button type="button" className="button secondary" onClick={()=>{setLive(assessment);setMessage('');setEditing(true)}}>Update measurements</button></div>
        <div className="fitness-bmi-value"><strong>{result.bmi.toFixed(1)}</strong><span>{result.band.name}</span></div>
        <div className="fitness-bmi-scale">
          <span aria-hidden="true" className="fitness-bmi-marker" style={{left:markerPosition(result.bmi)+'%'}}>▼</span>
          {bmiBands.map((band,index)=><button type="button" key={band.name} aria-label={band.name} aria-pressed={(bandIndex??bmiBands.indexOf(result.band))===index}
            onClick={()=>setBandIndex(index)} style={{flexGrow:band.max-band.min,background:band.color}}/>)}
        </div>
        <div className="fitness-bmi-labels" aria-hidden="true">{[10,18.5,25,30,45].map(value=>
          <span key={value} style={{left:`${2+(value-10)/35*96}%`}}>{value}</span>)}</div>
        <p role="status">{bmiBands[bandIndex??bmiBands.indexOf(result.band)].name} · {['Below 18.5','18.5 to under 25','25 to under 30','30 and above'][bandIndex??bmiBands.indexOf(result.band)]}</p>
      </section>
      <div className="stat-grid fitness-calories">
        <div className="stat-card"><span>Estimated BMR</span><strong>{kcal(result.bmr)}</strong><small>Resting energy per day</small></div>
        <div className="stat-card"><span>Estimated maintenance</span><strong>{kcal(result.maintenance)}</strong><small>Per day at your activity level</small></div>
        <div className="stat-card"><span>Estimated intake target</span><strong>{kcal(result.target)}</strong><small>{goals[assessment.goal]} · per day</small></div>
      </div>
      </div>
      {assessment.sex===null?<p className="notice">Sex was left blank, so resting and daily calorie estimates are unavailable.</p>:
        result.target===null&&<p className="notice">An intake target is unavailable for these inputs and goal.</p>}
      <section className="panel form-stack fitness-guidance">
        <h2>Physical activity and your goal</h2>
        <p>{restricted?'Use the activity restrictions agreed with your healthcare professional.':
          'For adults, the general guideline is 150 minutes of moderate activity and strength training on two days per week.'}</p>
        <p>{assessment.activity==='low'?'Start with short sessions you can repeat consistently.': 'Use your weekly plan to track activity and leave room for recovery.'}
          {assessment.goal==='gain'?' Track your completed strength sets in Workout History.':
            assessment.goal==='lose'?' Track consistency alongside any changes you choose to make.':' Review your activity over several weeks to see what you can sustain.'}</p>
        <div className="fitness-fields">
          <label>Exercise calorie example<select value={example} onChange={e=>setExample(e.target.value as keyof typeof sampleActivities)}>
            {Object.entries(sampleActivities).map(([id,item])=><option key={id} value={id}>{item.label}</option>)}</select></label>
          <label>Minutes<input type="range" min="5" max="90" step="5" value={duration} onChange={e=>setDuration(Number(e.target.value))}/>{duration} minutes</label>
        </div>
        <p>Estimated exercise calories for this example: <strong>{exerciseEnergy(assessment.weight,duration,sampleActivities[example].met)} kcal</strong>. Actual expenditure varies.</p>
        <p className="muted">Daily estimates use Mifflin–St Jeor and activity multipliers. The app’s weight-change target adjusts estimated maintenance by up to 250 kcal per day.</p>
        <div className="heading-actions"><Link className="button primary" to="/workout-planner">Create My Workout Plan</Link><Link className="button secondary" to="/nutrition">Generate My Diet Plan</Link></div>
        {location.state?.onboarding&&<Link className="text-link accent" to={returnPath}>Continue to PoseFit</Link>}
      </section>
    </>}
    <p className="media-credit"><a href="https://www.cdc.gov/bmi/adult-calculator/bmi-categories.html">Adult BMI categories</a> · <a href="https://pubmed.ncbi.nlm.nih.gov/2305711/">Resting energy equation</a> · <a href="https://www.cdc.gov/physical-activity-basics/guidelines/index.html">Activity guidelines</a> · <a href="https://pacompendium.com/">Exercise energy reference</a></p>
  </>
}
