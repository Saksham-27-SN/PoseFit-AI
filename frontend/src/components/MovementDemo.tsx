import { Pause, Play, RotateCcw } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { exerciseLibrary, type LibraryExercise } from '../exercises'
import ExerciseArt, { exerciseAngle, hasMovement } from './ExerciseArt'

const sections=['Starting position','Movement','Ending position']
const stops=[0,.5,1]
const playbackTime=3600

export default function MovementDemo({exercise}:{exercise:LibraryExercise}) {
  const id=useId()
  const animationPosition=useRef(0)
  const [progress,setProgress]=useState(0),[running,setRunning]=useState(false)
  const phase=progress<.10?0:progress<.94?1:2
  const guide=exerciseLibrary[exercise]
  const moving=hasMovement(exercise)
  const amount=(1-Math.cos(progress*2*Math.PI))/2
  const angle=exerciseAngle(exercise,amount)
  const angleLabel=exercise==='calf-raise'?'Ankle angle':exercise==='bird-dog'?'Shoulder angle':exercise==='squat'||exercise==='reverse-lunge'||exercise==='wall-sit'?'Knee angle':exercise==='plank'||exercise==='glute-bridge'||exercise==='romanian-deadlift'?'Hip angle':'Elbow angle'
  useEffect(()=>{
    if(!running) return
    let frame=0
    const start=performance.now()-animationPosition.current*playbackTime
    function animate(now:number) {
      const next=Math.min(1,(now-start)/playbackTime)
      animationPosition.current=next
      setProgress(next)
      if(next<1) frame=requestAnimationFrame(animate)
      else setRunning(false)
    }
    frame=requestAnimationFrame(animate)
    return ()=>cancelAnimationFrame(frame)
  },[running])

  function seek(next:number) {
    setRunning(false)
    animationPosition.current=next
    setProgress(next)
  }
  function playback() {
    if(running){setRunning(false);return}
    if(animationPosition.current>=1) seek(0)
    setRunning(true)
  }

  return <section className="panel movement-demo" aria-labelledby={id}>
    <div className="section-heading"><div><h2 id={id}>Movement demo</h2><p>{guide.name} · Camera optional</p></div></div>
    <div className="demo-layout">
      <div className="demo-stage">
        <ExerciseArt exercise={exercise} amount={amount} label={`Illustrated position for ${guide.name}`}/>
        <span className="demo-angle">Approx. {angleLabel.toLowerCase()} <strong>{Math.round(angle??0)}°</strong></span>
      </div>
      <div className="demo-controls">
        <div className="demo-steps" role="group" aria-label="Demo positions">
          {sections.map((section,index)=><button type="button" key={section} className="button secondary" aria-pressed={phase===index} onClick={()=>seek(stops[index])}>{section}</button>)}
        </div>
        <p className="demo-cue" aria-live="polite">{guide.steps[phase]}</p>
        <p className="muted">{guide.tip}</p>
        <button type="button" className="button secondary" onClick={playback}>
          {running?<><Pause size={16}/>Pause demo</>:progress>=1?<><RotateCcw size={16}/>Replay demo</>:<><Play size={16}/>{progress>0?'Continue demo':moving?'Play demo':'Play hold guide'}</>}
        </button>
      </div>
    </div>
  </section>
}
