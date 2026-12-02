import { Activity, ArrowRight, ChartNoAxesCombined, CircuitBoard, ScanLine, ShieldCheck, Timer, Video } from 'lucide-react'
import ExerciseArt from '../components/ExerciseArt'
import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../auth'
import { Brand, ExerciseCard } from '../components/common'

const features=[
  {icon:ScanLine,title:'Real-time pose tracking',text:'See your joints and movement angles overlaid directly on your camera feed.'},
  {icon:CircuitBoard,title:'Automatic rep counting',text:'Complete a full movement cycle and PoseFit logs the rep as you train.'},
  {icon:ChartNoAxesCombined,title:'Progress that adds up',text:'Save sessions and see your reps, activity and weekly goals over time.'},
]
const steps=[
  {icon:Video,title:'Set up your camera',text:'Frame your body using the guide for your chosen exercise.'},
  {icon:Activity,title:'Move through each rep',text:'Follow live angle and movement feedback as you train.'},
  {icon:Timer,title:'Review your session',text:'Save your sets and get a breakdown of your workout.'},
]

export default function Landing() {
  const {user}=useAuth(), {hash}=useLocation()
  useEffect(()=>{if(hash) document.getElementById(hash.slice(1))?.scrollIntoView()},[hash])
  return <div className="landing">
    <section className="hero" aria-label="PoseFit AI introduction">
      <div className="hero-text">
        <span className="hero-label"><span/> AI-POWERED FITNESS COACH</span>
        <h1>Train smarter.<br/><em>Move better.</em></h1>
        <p>Real-time form feedback and automatic rep counting, right from your webcam.</p>
        <div className="hero-actions"><Link className="button primary" to="/workout">Start AI Workout <ArrowRight size={19}/></Link><a className="button secondary" href="#how">How it works</a></div>
      </div>
      <ExerciseArt exercise="squat" className="hero-art" label="Standing and lowered positions of a bodyweight squat"/>
    </section>
    <section className="features-strip" aria-label="Features">{features.map(({icon:Icon,title,text})=><article className="feature" key={title}><span className="feature-icon"><Icon size={20}/></span><div><h2>{title}</h2><p>{text}</p></div></article>)}</section>
    <section className="landing-section" aria-labelledby="exercises-heading">
      <div className="section-heading"><div><h2 id="exercises-heading">Supported exercises</h2><p>Pick a movement and get straight to training.</p></div><Link className="text-link accent" to="/library">Exercise library <ArrowRight size={16}/></Link></div>
      <div className="exercise-grid"><ExerciseCard exercise="squat"/><ExerciseCard exercise="curl"/></div>
    </section>
    <section className="landing-section" id="how"><div className="section-heading"><div><h2>How it works</h2><p>All you need is a webcam and room to move.</p></div></div><div className="features-strip">{steps.map(({icon:Icon,title,text})=><article key={title} className="feature"><span className="feature-icon"><Icon size={20}/></span><div><h3>{title}</h3><p>{text}</p></div></article>)}</div></section>
    <section className="panel privacy-panel" id="privacy"><ShieldCheck size={29}/><div><h2>Your camera stays on your device</h2><p>PoseFit processes video in your browser. Saved workouts contain your session metrics and any movement events you choose to store. Webcam footage is neither recorded nor uploaded.</p></div></section>
    <section className="landing-section faq"><h2>Frequently asked questions</h2>
      <details><summary>Do I need special equipment?</summary><p>A regular webcam works for both exercises. Start with bodyweight squats, or use dumbbells for curls.</p></details>
      <details><summary>What can the coach see?</summary><p>PoseFit tracks visible joints and estimates their angles from a single camera view. Lighting, camera position, and occlusion affect tracking.</p></details>
      <details><summary>Can I use feedback as medical advice?</summary><p>PoseFit AI is a fitness assistance prototype. It is not a medical device or a replacement for professional guidance.</p></details>
    </section>
    <footer className="footer"><Brand/><span>Train smarter. Move better.</span><Link className="text-link" to={user?'/dashboard':'/register'}>{user?'Dashboard':'Create an account'}</Link></footer>
  </div>
}
