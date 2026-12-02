import { ArrowRight } from 'lucide-react'
import ExerciseArt from './ExerciseArt'
import { Link } from 'react-router-dom'
import { duration, workoutDate, exercises } from './common'
import { isHold } from '../vision/movement'
import type { Workout } from '../vision/session'

export default function WorkoutList({items}:{items:Workout[]}) {
  return <ul className="recent-list">{items.map(w=><li key={w.id}>
    <Link to={`/history/${w.id}`}><span className="recent-exercise"><ExerciseArt exercise={w.exercise}/><span><strong>{exercises[w.exercise].name}</strong><small>{workoutDate(w.started_at)} UTC</small></span></span><span>{isHold(w.exercise)?`${duration(w.sets.reduce((sum,set)=>sum+set.duration,0))} held`:`${w.reps} reps`} · {duration(w.duration)}</span><ArrowRight size={16}/></Link>
  </li>)}</ul>
}
