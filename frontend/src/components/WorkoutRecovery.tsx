import type { useWorkoutRecovery } from '../workoutRecovery'

export default function WorkoutRecovery({state}:{state:ReturnType<typeof useWorkoutRecovery>}){
  const {busy,effort,error,saved,checkIn,saveEffort}=state
  return <fieldset className="workout-check-in" disabled={busy}>
    <legend>Daily workout check-in</legend>
    <p>Choose today’s effort. A lighter workout has one set and about half the reps or hold time.</p>
    <div className="heading-actions">
      {([['normal','Regular plan'],['light','Lighter workout'],['rest','Rest today']] as const).map(([value,label])=>
        <button key={value} type="button" className={`button small ${effort===value?'primary':'secondary'}`}
          aria-pressed={effort===value} onClick={()=>void saveEffort(value)}>{label}</button>
      )}
    </div>
    {(error||checkIn.error&&!saved)&&<p role="alert">Couldn’t {error?'save':'load'} your check-in. {error?'Select an option to retry.':<button type="button" className="text-link" onClick={checkIn.reload}>Retry</button>}</p>}
    {saved&&!error&&<p role="status">Today’s choice saved.</p>}
  </fieldset>
}
