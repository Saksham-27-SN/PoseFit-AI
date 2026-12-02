import { useRef, useState } from 'react'
import { Droplets, Minus, Plus } from 'lucide-react'
import { adjustedWater, waterLimit } from '../nutrition'
import { round } from './NutritionDashboard'

const step=250

export default function HydrationTracker({initialWater,target,saveChange}:{
  initialWater:number;target:number|null|undefined;saveChange:(change:number)=>Promise<number>
}){
  const confirmed=useRef(initialWater)
  const pending=useRef<number[]>([])
  const [water,setWater]=useState(initialWater)
  const [error,setError]=useState('')

  async function adjust(change:number){
    const current=pending.current.reduce(adjustedWater,confirmed.current)
    if(adjustedWater(current,change)===current)return
    pending.current.push(change)
    setWater(adjustedWater(current,change))
    setError('')
    try{confirmed.current=await saveChange(change)}
    catch(error){setError((error as Error).message)}
    finally{
      pending.current.shift()
      setWater(pending.current.reduce(adjustedWater,confirmed.current))
    }
  }

  return <section className="panel nutrition-water">
    <h2><Droplets size={21}/> Hydration</h2><strong>{round(water)} <small>mL logged</small></strong>
    {target&&<><p>of {round(target)} mL · {round(Math.max(0,target-water))} mL remaining</p>
      <progress aria-label="Hydration progress" value={Math.min(water,target)} max={target}/></>}
    <div className="heading-actions">
      <button type="button" className="button secondary small" disabled={water===0} onClick={()=>void adjust(-step)}><Minus size={16}/> Remove 250 mL</button>
      <button type="button" className="button primary small" disabled={water>=waterLimit} onClick={()=>void adjust(step)}><Plus size={16}/> Add 250 mL</button>
    </div>
    <p className="muted">Estimated fluid target includes water and other drinks.</p>
    {error&&<p role="alert">Couldn’t save the water adjustment. {error}</p>}
  </section>
}
