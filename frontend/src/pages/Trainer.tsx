import { Camera, ChartNoAxesCombined, Dumbbell, Maximize, Pause, Play, RotateCcw, ScanLine, Square, Volume2, VolumeX } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../auth'
import { clock, ErrorBox, exercises, PageHeading, ruleNames } from '../components/common'
import { useCamera } from '../vision/camera'
import { createEngine, isHold, Recognizer, type Exercise, type Phase, type Point, type Side } from '../vision/movement'
import { Session, type Workout, type WorkoutData } from '../vision/session'
import { exerciseIds, isLibraryExercise } from '../exercises'
import { plannedTarget } from '../workoutPlan'
import { injuryReview, needsInjuryReview } from '../injuryGuide'
import WorkoutDetails from './WorkoutDetails'
import MovementDemo from '../components/MovementDemo'
import { correctionCue, defaultVoice, exerciseStart, speechAvailable, VoiceCoach, voiceText, type Cue } from '../voiceCoach'

const stages:Record<'squat'|'curl',Record<Phase,string>>={
  squat:{ready:'Standing',extending:'Stand upright',flexing:'Descending',bottom:'Bottom position',returning:'Ascending',completed:'Cycle completed'},
  curl:{ready:'Extended',extending:'Extend your arm',flexing:'Curling',bottom:'Contracted',returning:'Lowering',completed:'Cycle completed'},
}
const cues:Record<'squat'|'curl',Record<Phase,string>>={
  squat:{ready:'Push your hips back and keep both feet planted.',extending:'Stand tall before starting the next rep.',flexing:'Lower slowly with your feet planted.',bottom:'Drive through your feet to stand up.',returning:'Stand tall to finish the rep.',completed:'Pause briefly before your next rep.'},
  curl:{ready:'Keep your elbow close to your ribs as you lift.',extending:'Lower the weight until your arm is long.',flexing:'Curl without swinging your upper arm.',bottom:'Lower the weight slowly.',returning:'Keep your elbow by your side as you lower.',completed:'Start the next rep with your arm long.'},
}
const initialFeedback='Start the camera and follow the positioning guide.'
const emptyReading={angle:null as number|null,stage:'—',feedback:initialFeedback,warning:false}
const draftKey='posefit.pending-workout'

function readDraft():WorkoutData|null {
  try {
    const value=JSON.parse(sessionStorage.getItem(draftKey)??'null') as WorkoutData|null
    return value&&isLibraryExercise(value.exercise)&&value.client_id?value:null
  } catch {
    return null
  }
}

function storeDraft(data:WorkoutData|null) {
  try {
    if(data) sessionStorage.setItem(draftKey,JSON.stringify(data))
    else sessionStorage.removeItem(draftKey)
  } catch {
    // Keep the current summary available if browser storage is blocked.
  }
}

export default function Trainer() {
  const {user,loading}=useAuth()
  const [params]=useSearchParams()
  if(loading) return <div className="panel loading" role="status">Loading trainer preferences…</div>
  return <TrainerSession key={`${user?.id ?? 'guest'}:${params}`}/>
}

function TrainerSession() {
  const {user}=useAuth()
  const [params]=useSearchParams()
  const requested=params.get('exercise'),first=params.get('first')==='1'||!user
  const [exercise,setExercise]=useState<Exercise|'auto'>(requested&&isLibraryExercise(requested) ? requested : user?.settings.exercise ?? 'squat')
  const [arm,setArm]=useState<Side|'both'>('right')
  const [target,setTarget]=useState(()=>plannedTarget(params,'target',first?5:10,1,200))
  const [sets,setSets]=useState(()=>plannedTarget(params,'sets',first?1:3,1,20))
  const [rest,setRest]=useState(()=>plannedTarget(params,'rest',30,0,300))
  const [mirror,setMirror]=useState(user?.settings.mirror ?? true),[voice,setVoice]=useState(user?.settings.voice ?? false)
  const voiceOn=useRef(voice)
  const [device,setDevice]=useState(user?.settings.camera ?? ''),[skeleton,setSkeleton]=useState(true)
  const [reading,setReading]=useState(emptyReading)
  const [framed,setFramed]=useState(false)
  const setupEngine=useMemo(()=>createEngine(exercise==='auto'?'squat':exercise,arm),[exercise,arm])
  const [frameTime,setFrameTime]=useState(()=>performance.now())
  const [saving,setSaving]=useState(false),[saved,setSaved]=useState<number|null>(null),[error,setError]=useState('')
  const [saveFailed,setSaveFailed]=useState(false)
  const [draft,setDraft]=useState(()=>params.get('resume')==='1'?readDraft():null)
  const [voices,setVoices]=useState<SpeechSynthesisVoice[]>([])
  const [voiceId,setVoiceId]=useState('')
  const [caption,setCaption]=useState('')
  const [countdown,setCountdown]=useState<number|null>(null)
  const countdownTimer=useRef<number|undefined>(undefined)
  const framedRef=useRef(false)
  const holdOffAt=useRef<number|null>(null)
  const announcedRest=useRef(-1)
  const corrected=useRef(false)
  const coachRef=useRef<VoiceCoach|null>(null)
  const coach=coachRef.current??(coachRef.current=new VoiceCoach(setCaption))
  const preferences=user?.settings.voice_coach??defaultVoice
  const session=useRef(new Session()), engine=useRef<ReturnType<typeof createEngine>|null>(null)
  const recognizer=useRef(new Recognizer()), preview=useRef<HTMLDivElement>(null)
  const lastReading=useRef(0), feedback=useRef({text:initialFeedback,until:0})
  const trackingLostAt=useRef<number|null>(null)
  const [pauseMessage,setPauseMessage]=useState('')
  const saveLock=useRef(false)

  const pause=useCallback((message='',now=performance.now())=>{
    session.current.pause(now);setFrameTime(now)
    trackingLostAt.current=null
    setPauseMessage(message)
    coach.stop()
  },[coach])

  useEffect(()=>{
    if(!('speechSynthesis' in window)) return
    const engine=window.speechSynthesis
    const list=()=>setVoices(engine.getVoices().filter(item=>/^en\b/i.test(item.lang)))
    list()
    engine.addEventListener('voiceschanged',list)
    return()=>engine.removeEventListener('voiceschanged',list)
  },[])

  const speak=useCallback((cue:Cue,key:string,priority=2,cooldown=5000,preview=false)=>
    (voiceOn.current||preview)&&coach.say(cue,key,priority,preferences,{cooldown,voiceId}),[coach,preferences,voiceId])
  function announceRep(count:number,goal:number){
    if(!preferences.repetitions)return
    const remaining=goal-count
    const number=String(count)
    const cue:Cue=remaining===1?voiceText.last:
      preferences.motivation&&count===Math.floor(goal/2)?voiceText.halfway:
      remaining===2&&preferences.mode==='detailed'?['Two repetitions remaining.','दो रेप बाकी हैं।','Do reps baaki hain.']:[number,number,number]
    speak(cue,'rep',1,0)
  }
  function onFrame(points:Point[],aspect:number,now:number) {
    const current=session.current
    if((current.status==='idle'||current.status==='rest'||current.status==='paused')&&now-lastReading.current>=200) {
      lastReading.current=now
      const readings=setupEngine.sample(points,aspect,now)
      const previous=framedRef.current
      const visible=readings.length>0&&readings.every(result=>result.angle!==null)
      framedRef.current=visible
      setFramed(visible)
      if(current.status==='idle'&&preferences.steps&&countdown===null&&!reviewPaused&&!flagged&&!exerciseExcluded){
        if(visible&&!previous){coach.stop('visibility');speak(voiceText.ready,'ready',2,6000)}
        else if(!visible)speak(voiceText.visibility,'visibility',4)
      }
    }
    if(current.status!=='active') return
    if(!current.exercise) {
      const recognized=recognizer.current.sample(points,aspect,now)
      if(recognized) {
        current.exercise=recognized
        engine.current=createEngine(recognized,current.arm)
        if(preferences.steps)speak(exerciseStart[recognized],'recognized',2,0)
      }
    }
    const results=engine.current?.sample(points,aspect,now) ?? []
    const visible=results.filter(result=>result.angle!==null)
    let immediate=false
    const selected=visible[0]
    let warning=!points.length||visible.length<results.length
    if(current.exercise)framedRef.current=!warning&&visible.length>0
    let message='Get into the starting position.'
    if(!points.length) message='Move into the camera frame.'
    else if(!current.exercise) message='Show one full squat or curl to identify the movement.'
    else if(warning) message=current.exercise!=='squat'&&current.exercise!=='curl' ? exercises[current.exercise].guide : current.exercise==='curl'
      ? 'Turn toward the camera or step back until your working shoulder, elbow, and wrist are visible.'
      : 'Turn sideways and step back until your hip, knee, and ankle are visible.'
    else if(selected) {
      const exercise=current.exercise
      if(exercise==='squat'||exercise==='curl') message=cues[exercise][selected.phase]
      else if(isHold(exercise)) message=selected.holding?'Hold steady and breathe.':exercises[exercise].steps[1]
      else message=exercises[exercise].steps[selected.phase==='returning'||selected.phase==='completed'?2:selected.phase==='extending'?0:1]
    }
    if(isHold(current.exercise) && current.trackHold(!warning&&Boolean(selected?.holding),now,Date.now())) {
      message='Hold complete.'
      immediate=true
    }
    if(isHold(current.exercise)&&selected?.holding&&preferences.repetitions&&current.status==='active'){
      const elapsed=current.holdSeconds
      if(elapsed>0&&elapsed%5===0){
        const left=current.targetReps-elapsed
        speak([`${left} seconds left.`,`${left} सेकंड बाकी।`,`${left} seconds baaki.`],'hold-'+current.sets.length+'-'+elapsed,1,60000)
      }
    }
    if(isHold(current.exercise)&&current.status==='active'){
      if(warning||selected?.holding){
        holdOffAt.current=null
        if(!warning&&selected?.holding&&corrected.current){
          coach.stop('hold-form');corrected.current=false
          if(preferences.corrections)speak(voiceText.correction,'improved',2)
        }
      }else if(preferences.corrections){
        holdOffAt.current??=now
        if(now-holdOffAt.current>=600){
          const cue:Cue=current.exercise==='wall-sit'?
            ['Return to the seated wall position.','दीवार के सहारे बैठने की स्थिति में लौटें।','Wall-sit ki seated position mein aayein.']:
            ['Return to a straight forearm plank.','बाँहों पर सीधे प्लैंक की स्थिति में लौटें।','Seedhi forearm plank position mein aayein.']
          corrected.current=speak(cue,'hold-form',3)||corrected.current
        }
      }
    }
    if(warning) {
      trackingLostAt.current??=now
      if(now-trackingLostAt.current>600)speak(voiceText.visibility,'visibility',4)
      if(now-trackingLostAt.current>=5000) {
        pause(message+' Resume when you’re in position.',now)
        speak(voiceText.paused,'tracking-paused',5,0)
        return
      }
    } else {
      if(trackingLostAt.current!==null)coach.stop('visibility')
      trackingLostAt.current=null
    }
    for(const r of visible) {
      if(current.status!=='active') break
      current.observe(r.angle!)
      if(r.rule||r.posture) {
        const rule=(r.rule??r.posture)!
        current.event(rule,r.rule?r.angle:r.postureAngle,now,r.side)
        if(feedback.current.text!==ruleNames[rule] || now>=feedback.current.until) {
          feedback.current={text:ruleNames[rule],until:now+1400}
          if(current.exercise&&preferences.corrections&&!warning){
            corrected.current=speak(correctionCue(current.exercise,rule),'correction-'+rule,3)||corrected.current
          }
        }
      }
      const before=current.reps
      if(!warning&&r.rep && current.rep(r.side,now,Date.now())) {
        message=current.exercise==='curl'&&current.arm==='both'&&current.reps<Math.max(current.setArms.left,current.setArms.right)
          ? 'Arm rep counted. Complete a rep with the other arm.' : 'Good movement. Rep counted.'
        feedback.current={text:message,until:now+1100}
        if(current.status==='active'&&current.reps>before){
          if(corrected.current&&!r.rule&&!r.posture){corrected.current=false;coach.stopCorrection();speak(voiceText.correction,'improved',2)}
          else announceRep(current.reps,current.targetReps)
        }
        immediate=true
      }
    }
    if(now<feedback.current.until && points.length && !warning) {
      message=feedback.current.text;warning=!message.includes('counted.')
    }
    if(immediate||now-lastReading.current>=150) {
      lastReading.current=now
      setReading({angle:selected?.angle??null,stage:selected&&current.exercise?(current.exercise==='squat'||current.exercise==='curl'?stages[current.exercise][selected.phase]:selected.holding?'Holding position':({ready:'Ready',extending:'Find the starting position',flexing:'Moving',bottom:'Peak position',returning:'Return to start',completed:'Cycle completed'})[selected.phase]):'—',feedback:message,warning})
      setFrameTime(now)
    }
  }
  const camera=useCamera(onFrame)
  const {state:cameraState,stop:stopCamera}=camera
  const status=session.current.status, activeExercise=session.current.exercise ?? (exercise==='auto'?null:exercise)
  const ready=cameraState==='ready'
  const injury=injuryReview(user?.settings.training_profile)
  const reviewPaused=Boolean(user?.settings.pause_for_review)||needsInjuryReview(user?.settings.training_profile)
  const flagged=Boolean(injury&&(activeExercise===null||injury.flagged.includes(activeExercise)))
  const exerciseExcluded=activeExercise!==null&&user?.settings.avoid_exercises?.includes(activeExercise)

  useEffect(()=>{
    if(status!=='active'&&status!=='rest') return
    const interval=window.setInterval(()=>{
      const now=performance.now()
      const current=session.current
      if(ready&&current.status==='rest') {
        const left=current.restRemaining(now)
        if(preferences.rest&&[10,5,3,2,1].includes(left)){
          if(left>3)speak([`${left} seconds of rest left.`,`आराम के ${left} सेकंड बाकी।`,`${left} seconds rest baaki.`],'rest-'+current.sets.length+'-'+left,3,60000)
          else if(framedRef.current)speak([String(left),String(left),String(left)],'rest-'+current.sets.length+'-'+left,3,60000)
        }
        if(left===0&&framedRef.current&&!reviewPaused&&!flagged&&!exerciseExcluded) {
          coach.stop();current.resume(now)
          engine.current=current.exercise?createEngine(current.exercise,current.arm):null
          if(preferences.steps)speak(voiceText.go,'next-set',4,0)
        }else if(left===0&&preferences.rest)speak(voiceText.next,'rest-ready',2)
      }
      setFrameTime(now)
    },200)
    return()=>window.clearInterval(interval)
  },[status,ready,preferences,reviewPaused,flagged,exerciseExcluded,speak,coach])
  useEffect(()=>{
    if(cameraState==='error' && (session.current.status==='active'||session.current.status==='rest')) {
      pause('The camera stopped. Restart it, then resume your workout.')
    }
    if(cameraState==='error'){window.clearTimeout(countdownTimer.current);setCountdown(null);coach.stop()}
  },[cameraState,pause,coach])
  useEffect(()=>{
    if(status==='rest'&&announcedRest.current!==session.current.sets.length){
      const current=session.current
      announcedRest.current=current.sets.length
      const seconds=current.restSeconds
      const name=current.exercise?exercises[current.exercise].name:''
      coach.stop()
      if(preferences.rest&&seconds>0)speak([
        `Set complete. Rest for ${seconds} seconds. Next set: ${name}.`,
        `सेट पूरा हुआ। ${seconds} सेकंड आराम करें। अगला सेट: ${name}।`,
        `Set complete. ${seconds} seconds rest. Next set: ${name}.`,
      ],'rest-start',4,0)
      else speak(voiceText.set,'set-complete',4,0)
    }
  },[status,coach,preferences.rest,speak])
  useEffect(()=>{
    if(status!=='summary')return
    stopCamera();coach.stop()
    const current=session.current
    const count=current.sets.length
    const reps=current.sets.reduce((total,set)=>total+set.reps,0)
    const amount=isHold(current.exercise)?current.sets.reduce((total,set)=>total+set.duration,0):reps
    const unit=isHold(current.exercise)?['seconds recorded','सेकंड दर्ज','seconds recorded']:['reps','रेप','reps']
    if(preferences.steps)speak([
      `Workout ended. ${count} sets logged, ${amount} ${unit[0]}.`,
      `वर्कआउट खत्म। ${count} सेट दर्ज, ${amount} ${unit[1]}।`,
      `Workout complete. ${count} sets logged, ${amount} ${unit[2]}.`,
    ],'summary',5,0)
  },[status,stopCamera,coach,preferences.steps,speak])
  useEffect(()=>{if(!voice)coach.stop()},[voice,coach])
  useEffect(()=>()=>{window.clearTimeout(countdownTimer.current);coach.stop()},[coach])

  useEffect(()=>{
    function onVisibility() {
      if(document.hidden&&(session.current.status==='active'||session.current.status==='rest')) {
        session.current.pause(performance.now())
        setFrameTime(performance.now())
        coach.stop()
      }
      if(document.hidden){window.clearTimeout(countdownTimer.current);setCountdown(null);coach.stop()}
    }
    document.addEventListener('visibilitychange',onVisibility)
    return()=>document.removeEventListener('visibilitychange',onVisibility)
  },[coach])

  async function fullscreen() {
    setError('')
    try {
      if(document.fullscreenElement) await document.exitFullscreen()
      else if(preview.current?.requestFullscreen) await preview.current.requestFullscreen()
      else setError('Fullscreen is unavailable in this browser.')
    } catch {
      setError('Fullscreen is unavailable in this browser.')
    }
  }

  function start() {
    if(reviewPaused || flagged || exerciseExcluded || !ready || target<1 || target>200 || sets<1 || sets>20 || rest<0 || rest>300) return
    if(!voice||!preferences.steps){begin();return}
    if(!framedRef.current){speak(voiceText.visibility,'visibility',4);return}
    coach.stop()
    if(activeExercise)speak(exerciseStart[activeExercise],'start-position',3,0)
    const count=(value:number)=>{
      if(!framedRef.current){setCountdown(null);coach.stop();speak(voiceText.visibility,'visibility',4,0);return}
      if(value===0){setCountdown(null);coach.stop();begin();return}
      setCountdown(value)
      coach.stop('countdown')
      const numeral=String(value)
      speak([numeral,numeral,numeral],'countdown',4,0)
      countdownTimer.current=window.setTimeout(()=>count(value-1),1000)
    }
    if(activeExercise){
      setCountdown(3);countdownTimer.current=window.setTimeout(()=>count(3),preferences.mode==='detailed'?2800:2300)
    }else count(3)
  }
  function begin() {
    const now=performance.now()
    session.current.start(exercise==='auto'?null:exercise,arm,target,sets,rest,now,Date.now())
    recognizer.current=new Recognizer()
    announcedRest.current=-1;holdOffAt.current=null;corrected.current=false
    engine.current=exercise==='auto'?null:createEngine(exercise,arm)
    feedback.current={text:'',until:0}
    setReading({...emptyReading,feedback:'Get into the starting position.'})
    setFrameTime(now)
    if(preferences.steps)speak(voiceText.go,'start',4,0)
  }
  function resume() {
    if(!ready||reviewPaused||flagged||exerciseExcluded)return
    if(voice&&!framedRef.current){speak(voiceText.visibility,'visibility',4);return}
    if(session.current.exercise) engine.current=createEngine(session.current.exercise,session.current.arm)
    else recognizer.current=new Recognizer()
    feedback.current={text:'',until:0}
    trackingLostAt.current=null
    setPauseMessage('')
    session.current.resume(performance.now());setFrameTime(performance.now())
    coach.stop()
    if(preferences.steps)speak(voiceText.go,'resume',4,0)
  }
  function end() {
    session.current.end(performance.now(),Date.now())
    coach.stop()
    setFrameTime(performance.now())
  }
  function reset(confirm:boolean) {
    if(saving|| (confirm&&!window.confirm('Reset this session and discard unsaved progress?'))) return
    session.current=new Session();engine.current=null
    setDraft(null);setSaveFailed(false);storeDraft(null)
    recognizer.current=new Recognizer();setSaved(null);setError('');setReading(emptyReading)
    feedback.current={text:'',until:0}
    coach.stop();corrected.current=false
    setFrameTime(performance.now())
  }
  async function save() {
    const pending=draft??session.current.payload(false)
    const data=pending?{...pending,events:user?.settings.store_events&&!draft?(session.current.payload(true)?.events??[]):[]}:null
    if(!data||!user||saveLock.current||saved!==null)return
    saveLock.current=true;setSaving(true);setError('')
    try {setSaved((await api<Workout>('/workouts','POST',data)).id);setSaveFailed(false);storeDraft(null)}
    catch(err){setSaveFailed(true);setError(`${(err as Error).message} Your workout is still here. Try saving again.`)}
    finally{saveLock.current=false;setSaving(false)}
  }

  if(status==='summary'||draft) {
    const data=draft??session.current.payload(true)
    return <>
      <PageHeading title="Workout summary" description={data?`${exercises[data.exercise].name} · ${data.status==='finished'?'Target reached':'Session ended'}`:'Experimental recognition did not identify an exercise.'}/>
      {caption&&<p className="muted voice-coach-caption">{caption}</p>}
      {data && <WorkoutDetails data={data}/>}
      {!data && <div className="panel"><p>Choose an exercise manually and complete a movement cycle to record your next session.</p></div>}
      {error && <ErrorBox message={error}/>}
      {saved!==null&&<p className="notice success" role="status">Session saved. View Progress to see how it counts toward your totals.</p>}
      <div className="summary-actions">
        {data && user && <button className="button primary" onClick={save} disabled={saving||saved!==null}>{saved!==null?'Workout saved':saving?'Saving…':saveFailed?'Retry save':'Save workout'}</button>}
        {data && !user && <p className="notice">Keep this tab open to save your workout. <Link className="accent" to="/login" state={{from:'/workout?resume=1'}} onClick={()=>storeDraft({...data,events:[]})}>Sign in</Link> or <Link className="accent" to="/register" state={{from:'/workout?resume=1'}} onClick={()=>storeDraft({...data,events:[]})}>create an account</Link> to return to this summary.</p>}
        <button className="button secondary" disabled={saving} onClick={()=>reset(!!data&&saved===null)}>Start another workout</button>
        <Link className="button secondary" to={user?'/dashboard':'/'}>Return to dashboard</Link>
        {saved!==null&&<Link className="button primary" to="/analytics"><ChartNoAxesCombined size={17}/>View Progress</Link>}
        {user && <Link className="text-link accent" to={saved!==null?'/history/'+saved:'/history'}>View workout history</Link>}
      </div>
    </>
  }

  const current=session.current
  const inputsLocked=status!=='idle'||countdown!==null
  const showFrame=cameraState==='loading'||ready
  const cameraLabels={off:'Camera off',opening:'Opening camera…',loading:'Loading pose model…',ready:'Camera running',error:'Camera unavailable'}
  return <>
    <PageHeading title="AI workout" description="Track reps and see movement feedback as you train.">
      <div className="heading-actions">
        {status==='idle'&&<a className="button secondary" href="#camera-feed"><Camera size={17}/>Go to camera</a>}
        <button className="button secondary" onClick={()=>{voiceOn.current=!voice;setVoice(!voice);if(voice)coach.stop()}} aria-pressed={voice} disabled={!speechAvailable()}>{voice?<Volume2 size={17}/>:<VolumeX size={17}/>}Voice {voice?'on':'off'}</button>
      </div>
    </PageHeading>
    {status==='idle'&&<section className="panel first-session" aria-labelledby="workout-steps">
      <h2 id="workout-steps">{first?'Your first workout':'Prepare to train'}</h2>
      <ol className="workout-steps"><li>Choose an exercise and watch its demo.</li><li>Frame yourself using the camera guide.</li><li>Start when the camera is ready.</li><li>Review your reps and save the workout.</li></ol>
      <div className="workout-preferences">
        <label>Exercise<select aria-describedby="coached-exercises" disabled={inputsLocked} value={exercise} onChange={e=>{framedRef.current=false;setFramed(false);coach.stop();setExercise(e.target.value as Exercise|'auto')}}>{exerciseIds.map(id=><option key={id} value={id}>{exercises[id].name}</option>)}<option value="auto">Automatic (experimental)</option></select></label>
        <Link className="text-link accent" to="/library">Browse all exercise guides</Link>
      </div>
      <p className="muted" id="coached-exercises">Choose any exercise for camera coaching. Automatic recognition supports squats and curls.</p>
      {'speechSynthesis' in window&&<details className="voice-preferences"><summary>Voice settings</summary><div className="workout-preferences">
        {voices.length>0&&<label>Coaching voice<select value={voiceId} onChange={e=>setVoiceId(e.target.value)}><option value="">Default English voice</option>{voices.map(option=><option key={option.voiceURI} value={option.voiceURI}>{option.name}</option>)}</select></label>}
        <button type="button" className="button secondary" onClick={()=>{coach.stop();speak(voiceText.go,'preview',6,0,true)}}>Preview voice</button>
      </div></details>}
    </section>}
    {status==='idle'&&activeExercise&&<MovementDemo key={activeExercise} exercise={activeExercise}/>}
    {reviewPaused&&<p className="notice warning">Workouts are paused for review. Manage your pause in <Link className="accent" to="/workout-planner">Workout Planner</Link>.</p>}
    {!reviewPaused&&flagged&&<p className="notice warning">This selection needs review for your injury profile. {injury?.precaution} Choose another exercise or review your <Link className="accent" to="/workout-planner">Workout Planner</Link>.</p>}
    {!reviewPaused&&exerciseExcluded&&<p className="notice warning">You excluded this exercise from your plan. Review your restrictions before starting.</p>}
    <div className="panel voice-coach-caption"><strong>{!speechAvailable()?'Voice unavailable':!voice||preferences.volume===0?'Voice muted':
      status==='rest'?'Resting':status==='paused'?'Coaching paused':status==='active'?'Coaching':
        ready?(framed?'Ready to start':'Waiting for body detection'):'Voice coach active'}</strong>
      {voice&&caption&&<p>{caption}</p>}</div>
    {status!=='idle'&&<p className={'notice live-coaching '+(reading.warning&&status==='active'?'warning':'')} role="status">
      {status==='active'?reading.feedback:status==='paused'?(pauseMessage||'Workout paused.'):'Take a break before the next set.'}
    </p>}
    <div className="trainer-grid">
      <div className="trainer-camera">
        <section className="panel camera-panel" id="camera-feed">
          <div className="section-heading"><h2>Camera feed</h2><span className={'live-indicator '+(ready?'on':'')}><i/>{cameraLabels[cameraState]}</span></div>
          <p className="muted">{activeExercise?exercises[activeExercise].guide:'Keep shoulders, elbows, wrists, hips, knees and ankles visible for experimental recognition.'} Use good lighting and keep other people out of view.</p>
          <div className="camera-preview" ref={preview}>
            <div className={'video-stage '+(mirror?'mirrored':'')} style={{aspectRatio:`${camera.stats.width}/${camera.stats.height}`}} hidden={!showFrame}>
              <video ref={camera.video} muted playsInline aria-label="Live webcam feed"/>
              <canvas ref={camera.canvas} hidden={!skeleton} aria-hidden="true"/>
            </div>
            {!showFrame&&<div className="camera-blank"><ScanLine size={45}/><strong>{cameraState==='opening'?'Waiting for camera permission':'Camera preview'}</strong><span>Position your camera before starting a workout.</span></div>}
            {cameraState==='loading'&&<div className="camera-loading" role="status">Loading pose model…</div>}
            <button className="icon-button fullscreen" aria-label="Toggle fullscreen" onClick={fullscreen}><Maximize size={18}/></button>
          </div>
          {camera.error && <><ErrorBox message={camera.error}/><p className="camera-recovery">You can retry below or <Link className="accent" to="/library">practice with a camera-free exercise guide</Link>.</p></>}
          {error && <ErrorBox message={error}/>}
          {status==='idle'&&<p className="notice" role="status">{ready?(framed?'You are in frame. Start your workout.':'Follow the camera setup above until your joints are visible.'):initialFeedback}</p>}
          <div className="camera-actions">
            {cameraState==='off'||cameraState==='error' ? <button className="button primary" onClick={()=>{setError('');framedRef.current=false;setFramed(false);if(preferences.steps)speak(voiceText.camera,'camera',3,0);void camera.start(device)}}><Camera size={17}/>Start camera</button>
              : <button className="button secondary" onClick={()=>{if(status==='active'||status==='rest')pause();window.clearTimeout(countdownTimer.current);setCountdown(null);coach.stop();camera.stop()}}><Square size={15}/>Stop camera</button>}
            <label className="inline-check"><input type="checkbox" checked={mirror} onChange={e=>setMirror(e.target.checked)}/>Mirror</label>
            <label className="inline-check"><input type="checkbox" checked={skeleton} onChange={e=>setSkeleton(e.target.checked)}/>Skeleton</label>
            <label className="sr-only" htmlFor="camera-select">Camera</label><select id="camera-select" value={device} onChange={e=>setDevice(e.target.value)} disabled={cameraState!=='off'&&cameraState!=='error'}>
              <option value="">Default camera</option>
              {device&&!camera.devices.some(d=>d.deviceId===device)&&<option value={device}>Saved camera</option>}
              {camera.devices.filter(d=>d.deviceId).map((d,i)=><option key={d.deviceId} value={d.deviceId}>{d.label||`Camera ${i+1}`}</option>)}
            </select>
          </div>
          {ready&&<p className="muted camera-metrics">{camera.stats.visible}/33 visible landmarks · {camera.stats.fps} FPS · {camera.stats.latency} ms inference</p>}
        </section>
      </div>
      <div className="trainer-tools">
        <section className="panel workout-config"><div className="section-heading"><h2 className="icon-text"><Dumbbell size={19}/>Workout setup</h2></div>
          <fieldset disabled={inputsLocked}>
            {(exercise==='curl'||exercise==='auto')&&<label>Active arm<select value={arm} onChange={e=>setArm(e.target.value as Side|'both')}><option value="right">Right</option><option value="left">Left</option><option value="both">Both arms</option></select><small>{arm==='both'?'One session rep requires one complete rep per arm in the same set.':null}</small></label>}
            <div className="three-col"><label>{isHold(activeExercise)?'Hold (s)':'Reps'}<input type="number" min="1" max="200" value={target} onChange={e=>setTarget(Math.trunc(e.target.valueAsNumber)||0)}/></label>
              <label>Sets<input type="number" min="1" max="20" value={sets} onChange={e=>setSets(Math.trunc(e.target.valueAsNumber)||0)}/></label>
              <label>Rest (s)<input type="number" min="0" max="300" value={rest} onChange={e=>setRest(Math.trunc(e.target.valueAsNumber)||0)}/></label></div></fieldset>
          {status==='idle'?<button className="button primary full" onClick={start} disabled={countdown!==null||reviewPaused||flagged||exerciseExcluded||!ready||target<1||target>200||sets<1||sets>20||rest<0||rest>300}><Play size={16}/>{countdown===null?'Start workout':'Starting in '+countdown}</button>
            : <div className="session-buttons">
              {status==='active'?<button className="button primary" onClick={()=>pause()}><Pause size={16}/>Pause</button>:<button className="button primary" onClick={resume} disabled={!ready}><Play size={16}/>{status==='rest'?'Skip rest':'Resume'}</button>}
              <button className="button secondary" onClick={end}><Square size={15}/>End workout</button>
              <button className="icon-button" aria-label="Reset workout" onClick={()=>reset(true)}><RotateCcw size={17}/></button></div>}
        </section>
        <section className="panel live-stats">
          <div className="section-heading"><h2>Live statistics</h2>{status==='rest'&&<span className="tag">Rest {clock(current.restRemaining(frameTime))}</span>}</div>
          {status==='rest'&&activeExercise&&<p className="notice">Next up: set {current.sets.length+1} of {exercises[activeExercise].name}. Aim for {target} {isHold(activeExercise)?'seconds':'reps'}.</p>}
          <div className="live-values"><div><strong>{isHold(activeExercise)?current.holdSeconds:current.reps}<small> / {target}</small></strong><span>{isHold(activeExercise)?'Hold time (s)':'Reps this set'}</span></div><div><strong>{clock(current.duration(frameTime))}</strong><span>Active time</span></div></div>
          <dl className="stat-list"><div><dt>Exercise</dt><dd>{activeExercise?exercises[activeExercise].name:'Unknown'}</dd></div><div><dt>Current set</dt><dd>{Math.min(sets||1,current.sets.length+1)} / {sets||'—'}</dd></div>
            <div><dt>Movement</dt><dd>{status==='paused'?'Paused':status==='rest'?'Resting':reading.stage}</dd></div>
            <div><dt>{activeExercise?exercises[activeExercise].angle:'Joint angle'}</dt><dd>{reading.angle===null||status!=='active'?'—':`${Math.round(reading.angle)}°`}</dd></div>
            <div><dt>Movement rules</dt><dd>{status!=='active'||reading.angle===null?'Waiting':reading.warning?'Feedback available':'Tracking'}</dd></div>
            {activeExercise==='curl'&&<div><dt>Arm reps in session</dt><dd>Left {current.arms.left} · Right {current.arms.right}</dd></div>}</dl>
        </section>
      </div>
    </div>
  </>
}
