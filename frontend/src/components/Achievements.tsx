import { Award, CircleCheck, LockKeyhole, Medal, Target, Trophy } from 'lucide-react'
import type { Activity } from '../api'

export default function Achievements({activity}:{activity:Activity}) {
  const milestones=[
    {label:'First saved workout',value:activity.workouts,target:1,Icon:Trophy},
    {label:'Five saved workouts',value:activity.workouts,target:5,Icon:Medal},
    {label:'100 repetitions',value:activity.reps,target:100,Icon:Target},
    {label:'30 saved workouts',value:activity.workouts,target:30,Icon:Award},
  ]
  return <section className="panel achievements" aria-labelledby="achievements-heading">
    <div className="section-heading">
      <h2 className="icon-text" id="achievements-heading"><Trophy size={19} aria-hidden="true"/>Achievements</h2>
      <strong>{milestones.filter(item=>item.value>=item.target).length} of {milestones.length} earned</strong>
    </div>
    <ul>
      {milestones.map(({label,value,target,Icon})=>{
        const earned=value>=target
        return <li key={label} className={earned?'achievement-earned':undefined}>
          <Icon size={31} aria-hidden="true"/>
          <strong>{label}</strong>
          {earned?<span className="icon-text"><CircleCheck size={15} aria-hidden="true"/>Earned</span>:
            <span className="icon-text"><LockKeyhole size={14} aria-hidden="true"/>Locked · {value} / {target}</span>}
          <progress aria-label={label} max={target} value={Math.min(target,value)}/>
        </li>
      })}
    </ul>
  </section>
}
