import { Activity as ActivityIcon, ArrowRight, ChartNoAxesCombined, CircleCheck, Clock3, Flame, Repeat2, Target, Zap } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Activity, WorkoutPage } from '../api'
import { useAuth } from '../auth'
import { Trend } from '../components/Charts'
import { duration, Empty, ErrorBox, PageHeading } from '../components/common'
import { useData } from '../hooks'
import WorkoutList from '../components/WorkoutList'
import NutritionSummary from '../components/NutritionSummary'
import WeeklyPlan from '../components/WeeklyPlan'
import Achievements from '../components/Achievements'
import { needsInjuryReview } from '../injuryGuide'

function WeeklyGoal({completed,target}:{completed:number;target:number}) {
  const remaining=Math.max(0,target-completed)
  const percent=Math.floor(Math.min(completed,target)/target*100)
  const message=remaining===0?'Great job! You reached your weekly goal.':
    completed===0?'Save your first workout this week to get started.':
      remaining===1?'One more training day to reach your goal.':`Keep it up! ${remaining} training days to go.`
  const Icon=remaining===0?CircleCheck:Zap
  return <section className="panel goal-panel" aria-labelledby="weekly-goal-heading">
    <div className="section-heading">
      <h2 className="icon-text" id="weekly-goal-heading"><Target size={20} aria-hidden="true"/>Weekly workout goal</h2>
      <Link className="text-link accent" to="/workout-planner">Edit goal <ArrowRight size={16}/></Link>
    </div>
    <div className="goal-totals"><div><strong>{completed} / {target}</strong><span>Training days logged this week (UTC)</span></div>
      <strong className="accent">{percent}%</strong></div>
    <progress aria-label="Weekly workout goal" max={target} value={Math.min(target,completed)}/>
    <p className="icon-text"><Icon size={16} aria-hidden="true"/>{message}</p>
  </section>
}

export default function Dashboard() {
  const {user}=useAuth()
  const {data,error,reload}=useData<Activity>('/dashboard?all_time=true')
  const recent=useData<WorkoutPage>('/workouts?limit=3')
  const firstWorkout=data?.workouts===0
  return <>
    <PageHeading title={`Welcome, ${user?.name.split(' ')[0]}`} description="Plan your next session and see what you’ve saved.">
      <div className="heading-actions">
        {!user?.settings.pause_for_review&&!needsInjuryReview(user?.settings.training_profile)&&<Link className="button primary" to={firstWorkout?'/workout?first=1':'/workout'}><Zap size={17}/>{firstWorkout?'Start Your First Workout':'Start Workout'}</Link>}
        <Link className="button secondary" to="/analytics"><ChartNoAxesCombined size={17}/>View Progress</Link>
      </div>
    </PageHeading>
    <div className="dashboard-today">
      {user&&<WeeklyPlan key={user.id} settings={user.settings}/>}
      <NutritionSummary/>
    </div>
    <div className="dashboard-links"><Link className="text-link accent" to="/library">Browse exercise guides <ArrowRight size={16}/></Link><Link className="text-link accent" to="/history">Workout history <ArrowRight size={16}/></Link></div>
    {firstWorkout&&<details className="panel onboarding">
      <summary>Walk me through my first workout</summary>
      <ol>
        <li><strong>Pick a movement.</strong> Try a bodyweight squat for a session without equipment.</li>
        <li><strong>Watch a demo.</strong> Check the starting position and practice one slow rep.</li>
        <li><strong>Turn on your camera.</strong> Follow the framing tip, then start when you’re ready.</li>
        <li><strong>Save the session.</strong> Open View Progress to see your first workout and rep totals.</li>
      </ol>
      <Link className="text-link accent" to="/library">Explore the exercise library <ArrowRight size={16}/></Link>
    </details>}
    {error&&<><ErrorBox message={error}/><button className="button secondary" onClick={reload}>Retry statistics</button></>}
    {!data&&!error&&<div className="panel loading" role="status">Loading training statistics…</div>}
    {data&&<>
      <WeeklyGoal completed={data.weekly_count} target={Math.min(data.goal,7)}/>
      <h2 className="dashboard-summary">Workout summary</h2>
      <p className="muted">Lifetime totals and your current streak. Activity dates are shown in UTC.</p>
      <div className="stat-grid">{[
        {label:'Total workouts',value:data.workouts,icon:ActivityIcon},
        {label:'Total repetitions',value:data.reps,icon:Repeat2},
        {label:'Active workout time',value:duration(data.duration),icon:Clock3},
        {label:'Current streak',value:`${data.streak} ${data.streak===1?'day':'days'}`,icon:Flame},
      ].map(({label,value,icon:Icon})=><div className="stat-card" key={label}><Icon size={19}/><span>{label}</span><strong>{value}</strong></div>)}</div>
      <section className="panel dashboard-weekly-activity"><h2>Weekly activity</h2><p>Sessions over the last seven days</p><Trend data={data.days.slice(-7)} metric="workouts" label="Workouts"/></section>
      <Achievements activity={data}/>
    </>}
    <section className="panel dashboard-recent" aria-labelledby="dashboard-recent-heading"><div className="section-heading"><h2 id="dashboard-recent-heading">Recent workouts</h2><Link className="text-link accent" to="/history">View history <ArrowRight size={16}/></Link></div>
      {recent.error&&<><ErrorBox message={recent.error}/><button className="button secondary" onClick={recent.reload}>Retry history</button></>}
      {!recent.data&&!recent.error&&<p role="status">Loading recent sessions…</p>}
      {recent.data?.items.length===0&&<Empty title="Your first workout starts here"><Link to="/workout" className="accent">Open the trainer</Link></Empty>}
      {recent.data&&<WorkoutList items={recent.data.items}/>}
    </section>
  </>
}
