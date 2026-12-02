import {describe,expect,it} from 'vitest'
import { currentRange, pointRange } from './progress'

describe('progress dates in UTC',()=>{
  it('starts weeks on Monday across a month boundary',()=>{
    expect(currentRange('week',new Date('2026-12-01T01:00:00Z'))).toEqual({since:'2026-11-30',until:'2026-12-01'})
    expect(currentRange('month',new Date('2026-12-01T01:00:00Z'))).toEqual({since:'2026-12-01',until:'2026-12-01'})
  })
  it('clips weekly and monthly drill-downs to the selected window',()=>{
    const range={since:'2024-02-15',until:'2024-03-10'}
    expect(pointRange('2024-02-01','months',range)).toEqual({since:'2024-02-15',until:'2024-02-29'})
    expect(pointRange('2024-03-01','months',range)).toEqual({since:'2024-03-01',until:'2024-03-10'})
    expect(pointRange('2024-02-12','weeks',range)).toEqual({since:'2024-02-15',until:'2024-02-18'})
  })
})
