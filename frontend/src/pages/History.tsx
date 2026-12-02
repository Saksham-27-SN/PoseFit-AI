import { exerciseIds, exercises as exerciseCatalog } from '../exercises'
import { ArrowLeft, ArrowRight, Download, Search, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, type WorkoutPage } from '../api'
import { duration, Empty, ErrorBox, exercises, workoutDate, PageHeading } from '../components/common'
import { useData } from '../hooks'
import type { Workout } from '../vision/session'
import WorkoutDetails from './WorkoutDetails'

const limit=12
export default function History() {
  const [filters,setFilters]=useState({query:'',exercise:'',sort:'newest',since:'',until:''})
  const [offset,setOffset]=useState(0),[exporting,setExporting]=useState(false),[exportError,setExportError]=useState('')
  const options=new URLSearchParams(Object.entries(filters).filter(([,value])=>value))
  const path='/workouts?'+options
  const {data,error,reload}=useData<WorkoutPage>(path+`&offset=${offset}&limit=${limit}`)
  function change(field:keyof typeof filters,value:string) {
    setFilters({...filters,[field]:value});setOffset(0)
  }
  async function exportCSV() {
    setExporting(true);setExportError('')
    try {
      const lines=['Date (UTC),Exercise,Reps,Active seconds,Completed sets,Partial reps']
      for(let offset=0;;offset+=100) {
        const page=await api<WorkoutPage>(path+`&offset=${offset}&limit=100`)
        for(const w of page.items) lines.push([w.started_at.endsWith('Z')?w.started_at:w.started_at+'Z',exercises[w.exercise].name,w.reps,w.duration,w.completed_sets,w.partials].join(','))
        if(offset+page.items.length>=page.total||page.items.length<100)break
      }
      const url=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/csv;charset=utf-8;'}))
      const link=document.createElement('a');link.href=url;link.download='posefit-workouts.csv';link.click()
      setTimeout(()=>URL.revokeObjectURL(url),1000)
    }catch(err){setExportError((err as Error).message)}
    finally{setExporting(false)}
  }
  return <>
    <PageHeading title="Workout history" description="Browse, filter, or export your saved sessions."><button className="button secondary" onClick={exportCSV} disabled={exporting||!data?.total}><Download size={17}/>{exporting?'Exporting…':'Export CSV'}</button></PageHeading>
    <section className="panel">
      <div className="filters"><label className="search-field">Search<div><Search size={16}/><input placeholder="Search exercises" value={filters.query} maxLength={80} onChange={e=>change('query',e.target.value)}/></div></label>
        <label>Exercise<select value={filters.exercise} onChange={e=>change('exercise',e.target.value)}><option value="">All exercises</option>{exerciseIds.map(id=><option key={id} value={id}>{exerciseCatalog[id].name}</option>)}</select></label>
        <label>From (UTC)<input type="date" value={filters.since} max={filters.until||undefined} onChange={e=>change('since',e.target.value)}/></label>
        <label>To (UTC)<input type="date" value={filters.until} min={filters.since||undefined} onChange={e=>change('until',e.target.value)}/></label>
        <label>Sort by<select value={filters.sort} onChange={e=>change('sort',e.target.value)}><option value="newest">Newest</option><option value="oldest">Oldest</option><option value="reps">Most reps</option><option value="duration">Longest</option></select></label>
      </div>
      {error&&<><ErrorBox message={error}/><button className="button secondary" onClick={reload}>Retry</button></>}
      {exportError&&<ErrorBox message={exportError}/>}
      {!data&&!error&&<p role="status">Loading workout history…</p>}
      {data?.total===0&&<Empty title="No matching workouts"><Link to="/workout" className="accent">Start a workout</Link></Empty>}
      {!!data?.items.length&&<div className="table-scroll"><table className="history-table"><thead><tr><th>Exercise</th><th>Date (UTC)</th><th>Reps</th><th>Sets</th><th>Time</th><th><span className="sr-only">Session details</span></th></tr></thead>
        <tbody>{data.items.map(w=><tr key={w.id}><td><Link to={'/history/'+w.id}>{exercises[w.exercise].name}</Link></td><td>{workoutDate(w.started_at)}</td><td><span>Reps</span>{w.reps}</td><td><span>Sets</span>{w.completed_sets}</td><td><span>Time</span>{duration(w.duration)}</td><td><Link className="icon-button" to={'/history/'+w.id} aria-label={`View ${exercises[w.exercise].name} session from ${workoutDate(w.started_at)}`}><ArrowRight size={17}/></Link></td></tr>)}</tbody>
      </table></div>}
      {!!data&&data.total>limit&&<div className="pagination"><button className="icon-button" aria-label="Previous page" disabled={!offset} onClick={()=>setOffset(Math.max(0,offset-limit))}><ArrowLeft size={18}/></button><span>Page {Math.floor(offset/limit)+1} of {Math.ceil(data.total/limit)}</span><button className="icon-button" aria-label="Next page" disabled={offset+limit>=data.total} onClick={()=>setOffset(offset+limit)}><ArrowRight size={18}/></button></div>}
    </section>
  </>
}

export function HistoryDetail() {
  const {id}=useParams(), navigate=useNavigate()
  const {data,error,reload}=useData<Workout>('/workouts/'+id)
  const [deleteError,setDeleteError]=useState(''),[busy,setBusy]=useState(false)
  async function remove() {
    if(!window.confirm('Permanently delete this workout?'))return
    setBusy(true);setDeleteError('')
    try{await api('/workouts/'+id,'DELETE');navigate('/history',{replace:true})}
    catch(err){setDeleteError((err as Error).message);setBusy(false)}
  }
  return <><Link className="text-link breadcrumb" to="/history">← Workout history</Link><PageHeading title="Session details" description={data?exercises[data.exercise].name:undefined}>{data&&<button className="button danger" onClick={remove} disabled={busy}><Trash2 size={17}/>{busy?'Deleting…':'Delete session'}</button>}</PageHeading>
    {deleteError&&<ErrorBox message={deleteError}/>}
    {error&&<><ErrorBox message={error}/><button className="button secondary" onClick={reload}>Retry</button></>}
    {data?<WorkoutDetails data={data}/>:!error&&<p role="status">Loading workout…</p>}
  </>
}
