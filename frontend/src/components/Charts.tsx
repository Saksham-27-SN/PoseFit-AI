import { exerciseIds } from '../exercises'
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Point } from '../api'
import { dayLabel, duration, Empty, exercises } from './common'

const colors=['#b8f43d','#87a2ff']
type TrendProps = {
  data:Point[]
  metric:'workouts'|'reps'|'duration'
  label:string
  selected?:string|null
  onPoint?:(date:string)=>void
  dateLabel?:(date:string)=>string
}

export function Trend({data,metric,label,selected,onPoint,dateLabel=dayLabel}:TrendProps) {
  if(!data.some(day=>day.workouts)) return <Empty title="No activity in this period">Save a workout or change the filters to see your activity.</Empty>
  const rows=data.map(d=>({...d,minutes:d.duration/60}))
  const chartMetric=metric==='duration'?'minutes':metric
  function drawPoint({cx,cy,payload}:{cx?:number;cy?:number;payload?:Point}) {
    if(!payload?.workouts||cx===undefined||cy===undefined) return <g/>
    const active=selected===payload.date
    return <g key={payload.date} className="chart-dot" onClick={()=>onPoint?.(payload.date)} data-date={payload.date}>
      <circle cx={cx} cy={cy} r={13} fill="transparent"/>
      <circle cx={cx} cy={cy} r={active?6:4} fill={active?colors[0]:'var(--panel)'} stroke={colors[0]} strokeWidth={2}/>
    </g>
  }
  return <>
    <div className="chart" aria-label={label} role="img"><ResponsiveContainer width="100%" height="100%" minWidth={0}>
      <AreaChart data={rows} margin={{top:12,right:18,bottom:0,left:-11}}>
        <CartesianGrid stroke="var(--border)" strokeDasharray="3 5" vertical={false}/>
        <XAxis dataKey="date" tickFormatter={dayLabel} tick={{fill:'var(--muted)',fontSize:11}} tickLine={false} axisLine={false} minTickGap={16}/>
        <YAxis allowDecimals={metric==='duration'} tick={{fill:'var(--muted)',fontSize:11}} tickLine={false} axisLine={false}/>
        <Tooltip labelFormatter={value=>dateLabel(String(value))}
          formatter={(value,_name,item)=>metric==='duration'?duration(item.payload.duration):value}
          contentStyle={{background:'var(--panel)',borderColor:'var(--border)',borderRadius:9}}/>
        <Area dataKey={chartMetric} name={label} type="linear" stroke={colors[0]} fill={colors[0]} fillOpacity={.15} strokeWidth={2.5}
          dot={onPoint?drawPoint:rows.length===1} activeDot={!onPoint} isAnimationActive={false}/>
      </AreaChart>
    </ResponsiveContainer></div>
    {onPoint&&<details className="chart-dates">
      <summary>Browse chart dates</summary>
      <div className="chart-date-list">{rows.filter(row=>row.workouts>0).map(row=><button type="button"
        className="button secondary small" key={row.date} onClick={()=>onPoint(row.date)} aria-pressed={selected===row.date}>
        {dateLabel(row.date)} · {metric==='duration'?duration(row.duration):row[metric]} {metric==='duration'?'active':metric==='reps'?'reps':row.workouts===1?'workout':'workouts'}
      </button>)}</div>
    </details>}
  </>
}

export function Distribution({values}:{values:Partial<Record<keyof typeof exercises,number>>}) {
  const data=exerciseIds.map((id,index)=>({name:exercises[id].name,value:values[id]??0,color:colors[index%colors.length]})).filter(item=>item.value>0)
  if(!data.some(point=>point.value)) return <Empty title="No exercise data">Save a session to see your exercise mix.</Empty>
  return <div className="distribution">
    <div className="donut" role="img" aria-label="Workout distribution">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}><PieChart><Pie data={data.filter(p=>p.value)} dataKey="value" innerRadius="57%" outerRadius="81%" paddingAngle={3} stroke="none" isAnimationActive={false}>{data.filter(p=>p.value).map(p=><Cell key={p.name} fill={p.color}/>)}</Pie></PieChart></ResponsiveContainer>
    </div>
    <ul>{data.map(p=><li key={p.name}><i style={{background:p.color}}/><span>{p.name}</span><strong>{p.value}</strong></li>)}</ul>
  </div>
}
