import { Activity, Clock3, Layers3, Repeat2 } from 'lucide-react'
import { exercises, duration, workoutDate, ruleNames } from '../components/common'
import { isHold } from '../vision/movement'
import type { WorkoutData } from '../vision/session'

export default function WorkoutDetails({data}:{data:WorkoutData}) {
  const timed=isHold(data.exercise)
  return <>
    <div className="stat-grid details-stats">
      <div className="stat-card"><Clock3 size={19}/><span>Active time</span><strong>{duration(data.duration)}</strong></div>
      <div className="stat-card"><Repeat2 size={19}/><span>{timed?'Hold time':'Completed reps'}</span><strong>{timed?duration(data.sets.reduce((sum,set)=>sum+set.duration,0)):data.reps}</strong><small>of {timed?duration(data.target_reps*data.target_sets):data.target_reps*data.target_sets} targeted</small></div>
      <div className="stat-card"><Layers3 size={19}/><span>Completed sets</span><strong>{data.completed_sets}</strong><small>of {data.target_sets} targeted</small></div>
      {!timed&&<div className="stat-card"><Activity size={19}/><span>Partial reps</span><strong>{data.partials}</strong></div>}
    </div>
    <div className="two-col">
      <section className="panel"><h2>Session breakdown</h2><p>{exercises[data.exercise].name} · {workoutDate(data.started_at)} UTC</p>
        {data.sets.length>0 && <table><thead><tr><th>Set</th>{!timed&&<th>Reps</th>}<th>{timed?'Hold time':'Active time'}</th></tr></thead><tbody>{data.sets.map(set=><tr key={set.number}><td>{set.number}</td>{!timed&&<td>{set.reps}</td>}<td>{duration(set.duration)}</td></tr>)}</tbody></table>}
        {data.arm_reps && <p>Left arm {data.arm_reps.left} · Right arm {data.arm_reps.right}</p>}
        {data.angles && <p>{exercises[data.exercise].angle} · {Math.round(data.angles.min)}°–{Math.round(data.angles.max)}° · mean {Math.round(data.angles.mean)}°</p>}
      </section>
      <section className="panel"><h2>Movement feedback</h2>{data.events.length
        ? <ul className="event-list">{data.events.map((e,i)=><li key={i}><span>{ruleNames[e.rule]}{e.angle!==null?' · '+Math.round(e.angle)+'°':''}</span><small>{duration(e.offset)}</small></li>)}</ul>
        : <p>No movement events were retained for this session.</p>}</section>
    </div>
  </>
}
