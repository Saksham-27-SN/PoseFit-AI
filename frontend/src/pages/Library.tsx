import { ArrowRight, Camera, Dumbbell, Lightbulb, Search } from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Empty, ExerciseCard, PageHeading } from '../components/common'
import { exerciseIds, exerciseLibrary, isLibraryExercise } from '../exercises'
import ExerciseArt from '../components/ExerciseArt'
import MovementDemo from '../components/MovementDemo'

const equipment=[...new Set(exerciseIds.map(id=>exerciseLibrary[id].equipment))]
const groups=[...new Set(exerciseIds.map(id=>exerciseLibrary[id].group))]

function LibraryIndex() {
  const [params,setParams]=useSearchParams()
  const gear=params.get('equipment')??'',group=params.get('muscle')??'',query=params.get('search')??''
  const search=query.trim().toLowerCase()
  const matches=exerciseIds.filter(id=>{
    const info=exerciseLibrary[id]
    return (!gear||info.equipment===gear)&&(!group||info.group===group)
      && (!search||`${info.name} ${info.focus}`.toLowerCase().includes(search))
  })
  function filter(key:string,value:string) {
    const updated=new URLSearchParams(params)
    if(value) updated.set(key,value)
    else updated.delete(key)
    setParams(updated,{replace:true})
  }
  return <>
    <PageHeading title="Exercise library" description="Find a movement that fits your equipment and read the form guide before your first rep."/>
    <section className="panel library-filters" aria-label="Exercise filters">
      <div className="filters">
        <label className="search-field">Find an exercise<div><Search size={16}/><input value={query} onChange={e=>filter('search',e.target.value)} placeholder="Try plank or glutes" maxLength={80}/></div></label>
        <label>Equipment<select value={gear} onChange={e=>filter('equipment',e.target.value)}><option value="">All equipment</option>{equipment.map(item=><option key={item}>{item}</option>)}</select></label>
        <label>Muscle group<select value={group} onChange={e=>filter('muscle',e.target.value)}><option value="">All muscle groups</option>{groups.map(item=><option key={item}>{item}</option>)}</select></label>
        {(gear||group||query)&&<button className="button secondary" onClick={()=>setParams({}, {replace:true})}>Clear filters</button>}
      </div>
      <p role="status">{matches.length} {matches.length===1?'exercise':'exercises'}</p>
    </section>
    {matches.length ? <div className="exercise-grid library-cards">{matches.map(id=><ExerciseCard key={id} exercise={id}/>)}</div>
      : <div className="panel"><Empty title="No exercises match these filters">Clear a filter or try a different muscle group.</Empty></div>}
  </>
}

export default function Library() {
  const {exercise}=useParams()
  if(exercise===undefined) return <LibraryIndex/>
  if(!isLibraryExercise(exercise)) return <><PageHeading title="Exercise not found"/><Link className="button secondary" to="/library">Back to library</Link></>
  const info=exerciseLibrary[exercise]
  return <>
    <Link to="/library" className="text-link breadcrumb">← Exercise library</Link>
    <PageHeading title={info.name} description={info.focus}>
      {<Link to={`/workout?exercise=${exercise}`} className="button primary">Start workout <ArrowRight size={17}/></Link>}
    </PageHeading>
    <div className="library-grid">
      <div className="library-photo instructional-art"><ExerciseArt exercise={exercise} label={`Movement positions for ${info.name}`}/></div>
      <article className="panel">
        <div className="section-heading"><h2>Movement guide</h2><span className="tag">Camera coaching</span></div>
        <p className="icon-text"><Dumbbell size={17}/>{info.equipment} · {info.group}</p>
        <ol className="instruction-list">{info.steps.map(step=><li key={step}>{step}</li>)}</ol>
        <h3 className="icon-text"><Lightbulb size={17}/>Trainer tip</h3><p>{info.tip}</p>
        <h3 className="icon-text"><Camera size={17}/>Camera setup</h3><p>{info.guide} {info.tracking}</p>
      </article>
    </div>
    <MovementDemo key={exercise} exercise={exercise}/>
  </>
}
