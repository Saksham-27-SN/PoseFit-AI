import { Link } from 'react-router-dom'
import WorkoutRecovery from './WorkoutRecovery'
import { useWorkoutRecovery } from '../workoutRecovery'
import { exercises } from '../exercises'
import { isHold } from '../vision/movement'
import { exerciseChoices, planWorkoutLink, weeklyPlan, workoutForEffort } from '../workoutPlan'
import { injuries, injuryReview, needsInjuryReview } from '../injuryGuide'
import { useData } from '../hooks'
import { type Preferences, type WorkoutPage } from '../api'

export default function WeeklyPlan({settings}:{settings:Preferences}) {
  const week=weeklyPlan(settings.exercise,settings.goal,new Date(),settings)
  const today=week.find(day=>day.today)!
  const recovery=useWorkoutRecovery(today.day)
  const {effort}=recovery
  const review=injuryReview(settings.training_profile)
  const pendingReview=needsInjuryReview(settings.training_profile)
  const paused=Boolean(settings.pause_for_review)||pendingReview
  const alternatives=review&&settings.training_profile?.injury!=='other'?exerciseChoices(settings.exercise,settings):[]
  const plan=paused?null:workoutForEffort(today.workout,effort)
  const noMatches=!week.some(day=>day.workout)
  const history=useData<WorkoutPage>(plan?`/workouts?since=${today.day}&until=${today.day}&exercise=${plan.exercise}&limit=100`:null)
  const completed=plan&&history.data?.items.some(item=>item.sets.filter(set=>
    (isHold(item.exercise)?set.duration:set.reps)>=plan.target).length>=plan.sets)
  return <section className="panel weekly-plan" aria-labelledby="today-workout">
    <div className="weekly-plan-today">
      <div>
        <h2 id="today-workout">Today’s workout</h2>
        {plan?<><h3>{exercises[plan.exercise].name}</h3><p>{plan.sets} {plan.sets===1?'set':'sets'} of {plan.target}{isHold(plan.exercise)?' sec hold':' reps'}, with {plan.rest} sec rest</p></>:
          paused?<><h3>Workouts paused for review</h3><p>{pendingReview?'Review your injury restrictions before training.':'Review your restrictions before resuming your plan.'}</p></>:
          effort==='rest'?<><h3>Rest selected</h3><p>Your other training days stay on the weekly schedule.</p></>:
          noMatches?<><h3>No matching exercises</h3><p>Update your equipment or excluded exercises to make a plan.</p></>:
          <><h3>Recovery day</h3><p>View your training days in the weekly schedule.</p></>}
        {completed&&<p className="accent">Completed today</p>}
        {history.error&&<p>Couldn’t check today’s saved workouts. <button className="button secondary small" onClick={history.reload}>Retry</button></p>}
      </div>
      {plan?<Link className="button primary" to={planWorkoutLink(plan)}>{completed?'Repeat planned workout':'Start planned workout'}</Link>:
        <Link className="button secondary" to={noMatches||paused?'/workout-planner':'/library'}>{noMatches||paused?'Edit workout preferences':'Browse exercise guides'}</Link>}
    </div>
    {review&&!paused&&<p className="workout-injury-note">Follow the exercise restrictions reviewed for your injury.</p>}
    {review&&<details className="workout-injury-details"><summary>View injury guidance</summary>
      <section className="injury-guidance" aria-label="Injury-aware recommendations">
      <h3>{settings.training_profile&&injuries[settings.training_profile.injury]} guidance</h3>
      <dl>
        <div><dt>Review before doing or modifying</dt><dd>{review.flagged.length?review.flagged.map(id=>exercises[id].name).join(', '):'Review the complete plan with your healthcare professional.'}</dd></div>
        <div><dt>Why these are flagged</dt><dd>{review.reason}</dd></div>
        <div><dt>{paused?'Alternatives to discuss':'Suggested alternatives within your preferences'}</dt>
          <dd>{alternatives.length?alternatives.map(id=>exercises[id].name).join(', '):'No suitable catalog alternatives identified.'}</dd></div>
        <div><dt>Precautions</dt><dd>{review.precaution} Follow the restrictions given for your own injury.</dd></div>
      </dl>
      <p className="muted">Exercise screening is based on movement demands. It cannot establish that a movement is medically safe for you.</p>
      <a className="text-link accent" href={review.source}>Source for rehabilitation guidance</a>
    </section></details>}
    {!paused&&<WorkoutRecovery state={recovery}/>}
    <div className="heading-actions weekly-planner-links">
      <Link className="text-link accent" to="/workout-planner#weekly-schedule">View weekly schedule</Link>
      {!(noMatches||paused)&&<Link className="text-link" to="/workout-planner">Edit workout preferences</Link>}
    </div>
  </section>
}
