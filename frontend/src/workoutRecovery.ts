import { useState } from 'react'
import { api, type WorkoutCheckIn, type WorkoutEffort } from './api'
import { useData } from './hooks'

export function useWorkoutRecovery(day:string){
  const checkIn=useData<WorkoutCheckIn>('/workout-check-in')
  const [saved,setSaved]=useState<WorkoutCheckIn>()
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const stored=saved??checkIn.data
  async function saveEffort(value:WorkoutEffort) {
    setBusy(true);setError('')
    try{setSaved(await api<WorkoutCheckIn>('/workout-check-in','PUT',{effort:value}))}
    catch(error){setError((error as Error).message)}
    finally{setBusy(false)}
  }
  return {effort:stored?.day===day?stored.effort:null,busy,error,saved,checkIn,saveEffort}
}
