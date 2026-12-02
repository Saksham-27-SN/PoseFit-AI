import { ArrowLeft, ArrowRight, Clock3, Flame, Repeat2, Target, Trophy } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { Activity, WorkoutPage } from '../api'
import { Distribution, Trend } from '../components/Charts'
import { dayLabel, duration, Empty, ErrorBox, exercises, PageHeading } from '../components/common'
import WorkoutList from '../components/WorkoutList'
import { useData } from '../hooks'
import { currentRange, pointRange, type DateRange, type Interval, type Period } from '../progress'

const labels={workouts:'Workouts',reps:'Repetitions',duration:'Active minutes'}
const periods=[{key:'week',label:'This week'},{key:'month',label:'This month'},{key:'custom',label:'Custom dates'}] as const
const exerciseIds=Object.keys(exercises) as (keyof typeof exercises)[]
const earliestDate='1970-01-01'
const maxDateDistance=365*86_400_000

function WorkoutHistory({query,selection,onClear}:{query:string;selection:DateRange|null;onClear:()=>void}) {
  const [offset,setOffset]=useState(0)
  const limit=8
  const {data,error,reload}=useData<WorkoutPage>(`/workouts?${query}&offset=${offset}&limit=${limit}`)
  const selectedLabel=selection ? (selection.since===selection.until?dayLabel(selection.since):`${dayLabel(selection.since)}–${dayLabel(selection.until)}`) : null
  return <section className="panel progress-history" aria-label="Workout history in this period">
    <div className="section-heading"><div><h2>Workout history</h2>
      <p aria-live="polite">{selectedLabel?`Chart selection · ${selectedLabel} (UTC)`:'Sessions that match your current filters'}</p></div>
      {selection ? <button type="button" className="button secondary small" onClick={onClear}>Clear chart selection</button>
        : <Link className="text-link accent" to="/history">Full history <ArrowRight size={16}/></Link>}
    </div>
    {error&&<><ErrorBox message={error}/><button className="button secondary" onClick={reload}>Retry workout history</button></>}
    {!data&&!error&&<p role="status">Loading matching workouts…</p>}
    {data?.total===0&&<Empty title="No saved workouts match these filters"><Link className="accent" to="/workout">Start a workout</Link> or change the date or exercise filter.</Empty>}
    {data&&data.items.length>0&&<WorkoutList items={data.items}/>}
    {data&&data.total>limit&&<div className="pagination">
      <button className="icon-button" aria-label="Previous workouts" disabled={offset===0} onClick={()=>setOffset(offset-limit)}><ArrowLeft size={17}/></button>
      <span>Page {offset/limit+1} of {Math.ceil(data.total/limit)}</span>
      <button className="icon-button" aria-label="More workouts" disabled={offset+limit>=data.total} onClick={()=>setOffset(offset+limit)}><ArrowRight size={17}/></button>
    </div>}
  </section>
}

export default function Analytics() {
  const [period,setPeriod]=useState<Period>('week')
  const [custom,setCustom]=useState<DateRange>(()=>currentRange('week'))
  const [exercise,setExercise]=useState('')
  const [bucket,setBucket]=useState<Interval>('days')
  const [metric,setMetric]=useState<keyof typeof labels>('workouts')
  const [selected,setSelected]=useState<string|null>(null)
  const range=period==='custom'?custom:currentRange(period)
  const today=currentRange('week').until
  const validDates=!!range.since&&!!range.until&&range.since>=earliestDate&&range.since<=range.until&&range.until<=today
  const canQuery=validDates&&Date.parse(range.until)-Date.parse(range.since)<=maxDateDistance
  const options=new URLSearchParams({...range,...exercise&&{exercise}})
  const {data,error,reload}=useData<Activity>(canQuery?'/analytics?'+options:null)
  const selection=selected?pointRange(selected,bucket,range):null
  const historyQuery=new URLSearchParams({...(selection??range),...exercise&&{exercise}}).toString()
  const periodName={week:'this week',month:'this month',custom:'in this date range'}[period]

  function changePeriod(next:Period) {
    if(next==='custom') setCustom(range)
    setPeriod(next);setSelected(null);setBucket('days')
  }
  return <>
    <PageHeading title="Progress analytics" description="See how often you train and find the sessions behind your totals."/>
    <section className="panel progress-filters" aria-label="Progress filters">
      <div className="progress-filter-row">
        <div className="period-switch" role="group" aria-label="Date period">
          {periods.map(({key,label})=><button type="button" key={key} className="button secondary" aria-pressed={period===key} onClick={()=>changePeriod(key)}>{label}</button>)}
        </div>
        <label>Exercise<select value={exercise} onChange={e=>{setExercise(e.target.value);setSelected(null)}}><option value="">All exercises</option>{exerciseIds.map(id=><option value={id} key={id}>{exercises[id].name}</option>)}</select></label>
      </div>
      {period==='custom'?<div className="filters period">
        <label>From (UTC)<input type="date" value={range.since} min={earliestDate} max={range.until||today} onChange={e=>{setCustom({...range,since:e.target.value});setSelected(null)}}/></label>
        <label>To (UTC)<input type="date" value={range.until} min={range.since||undefined} max={today} onChange={e=>{setCustom({...range,until:e.target.value});setSelected(null)}}/></label>
      </div>:<p className="progress-range">{dayLabel(range.since)}–{dayLabel(range.until)} · UTC</p>}
    </section>
    {!canQuery&&<ErrorBox message={validDates?'Choose a range of up to 366 days.':'Choose dates from 1970 to today, with the start date first.'}/>}
    {error&&<><ErrorBox message={error}/><button className="button secondary" onClick={reload}>Retry analytics</button></>}
    {canQuery&&!data&&!error&&<div className="panel loading" role="status">Loading analytics…</div>}
    {data&&<>
      <div className="stat-grid">{[
        {label:'Saved workouts',value:data.workouts,icon:Target},{label:'Total repetitions',value:data.reps,icon:Repeat2},
        {label:'Active workout time',value:duration(data.duration),icon:Clock3},{label:'Active days',value:data.active_days,icon:Flame}
      ].map(({label,value,icon:Icon})=><div className="stat-card" key={label}><Icon size={19}/><span>{label}</span><strong>{value}</strong></div>)}</div>
      <section className="panel"><div className="section-heading chart-heading">
        <div><h2>Training trends</h2><p>{data.workouts
          ? `You saved ${data.workouts} ${data.workouts===1?'workout':'workouts'} ${periodName}, with ${data.reps} ${data.reps===1?'rep':'reps'} in total.`
          : `You haven’t saved any matching workouts ${periodName}. Your first saved session will add a point to this chart.`}</p>
          <p role="status">{labels[metric]} from {dayLabel(range.since)} to {dayLabel(range.until)} (UTC): {metric==='duration'?duration(data.duration):data[metric]}.</p></div>
        <div className="chart-controls">
          <select aria-label="Chart metric" value={metric} onChange={e=>setMetric(e.target.value as keyof typeof labels)}>{Object.entries(labels).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select>
          <select aria-label="Chart interval" value={bucket} onChange={e=>{setBucket(e.target.value as Interval);setSelected(null)}}><option value="days">Daily</option><option value="weeks">Weekly</option><option value="months">Monthly</option></select>
        </div>
      </div>
      {data.workouts>0&&<p className="chart-help">Select a chart point to see the sessions below.</p>}
      <Trend data={data[bucket]} metric={metric} label={labels[metric]} selected={selected} onPoint={setSelected}
        dateLabel={date=>{const span=pointRange(date,bucket,range);return span.since===span.until?dayLabel(span.since):`${dayLabel(span.since)} to ${dayLabel(span.until)}`}}/>
      </section>
      <WorkoutHistory key={historyQuery} query={historyQuery} selection={selection} onClear={()=>setSelected(null)}/>
      <div className="two-col">
        <section className="panel"><h2>Exercise mix</h2><p>Sessions that match your current filters</p><Distribution values={data.distribution}/></section>
        <section className="panel"><h2 className="icon-text"><Trophy size={19}/>Personal records</h2><p>Most reps in one session within this date range.</p>
          {Object.keys(data.records).length ? <dl className="stat-list">{exerciseIds.map(id=>{
            const reps=data.records[id]
            return reps===undefined?null:<div key={id}><dt>{exercises[id].name}</dt><dd>{reps} reps</dd></div>
          })}</dl> : <Empty title="No records yet">Your best sessions will appear here.</Empty>}
        </section>
      </div>
    </>}
  </>
}
