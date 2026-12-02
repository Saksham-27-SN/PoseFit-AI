export type Interval = 'days' | 'weeks' | 'months'
export type Period = 'week' | 'month' | 'custom'
export type DateRange = {since:string;until:string}

const parse=(day:string)=>new Date(day+'T00:00:00Z')
const iso=(day:Date)=>day.toISOString().slice(0,10)

export function currentRange(period:Exclude<Period,'custom'>, now=new Date()):DateRange {
  const start=new Date(now)
  if(period==='week') start.setUTCDate(start.getUTCDate()-(start.getUTCDay()+6)%7)
  else start.setUTCDate(1)
  return {since:iso(start),until:iso(now)}
}

export function pointRange(point:string, interval:Interval, range:DateRange):DateRange {
  const end=parse(point)
  if(interval==='weeks') end.setUTCDate(end.getUTCDate()+6)
  if(interval==='months') end.setUTCMonth(end.getUTCMonth()+1,0)
  return {since:point>range.since?point:range.since,until:iso(end)<range.until?iso(end):range.until}
}
