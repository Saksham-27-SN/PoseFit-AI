import { Link } from 'react-router-dom'
import { Utensils } from 'lucide-react'
import { useAuth } from '../auth'
import { useData } from '../hooks'
import { localDay, nutritionTargets, totals, type NutritionDay, type NutritionPreferences } from '../nutrition'

export default function NutritionSummary(){
  const assessment=useAuth().user?.settings.fitness_assessment
  const profile=assessment&&'age' in assessment?assessment:null
  const preferences=useData<NutritionPreferences|null>(profile?'/nutrition/preferences':null)
  const daily=useData<NutritionDay>(profile?'/nutrition/days/'+localDay():null)
  const prefs=preferences.data
  const target=profile&&prefs&&!prefs.medical&&!prefs.other.trim()?nutritionTargets(profile):null
  const values=daily.data&&totals(daily.data.foods)
  const calories=values?Math.round(values.kcal):0
  const progress=target?Math.min(100,calories/target.kcal*100):0
  return <section className="panel dashboard-nutrition" aria-label="Today's nutrition">
    <h2 className="icon-text"><Utensils size={19} aria-hidden="true"/>Today’s nutrition</h2>
    {!profile?<p>Complete your assessment to generate nutrition targets.</p>:
      daily.error||preferences.error?<p>Nutrition summary is unavailable. <button className="text-link accent" onClick={()=>{daily.reload();preferences.reload()}}>Retry</button></p>:
      !values||!daily.data||preferences.data===undefined?<p role="status">Loading nutrition totals…</p>:
      <div className="dashboard-nutrition-meters">
        <div className="dashboard-calorie-ring">
          <svg viewBox="0 0 96 96" aria-hidden="true">
            <circle cx="48" cy="48" r="42"/>
            {progress>0&&<circle className="dashboard-calorie-fill" cx="48" cy="48" r="42" pathLength="100" strokeDasharray="100" strokeDashoffset={100-progress} transform="rotate(-90 48 48)"/>}
          </svg>
          <div><strong>{calories.toLocaleString()}</strong><small>{target?`/ ${target.kcal.toLocaleString()} kcal`:'kcal logged'}</small></div>
        </div>
        <div className="dashboard-nutrition-bars">
          <div><span>Protein</span><strong>{Math.round(values.protein)}{target?` / ${target.protein}`:''} g</strong>
            {target&&<progress aria-label="Daily protein progress" max={target.protein} value={Math.min(values.protein,target.protein)}/>}</div>
          <div><span>Hydration</span><strong>{daily.data.water} mL</strong>
            {target&&<progress aria-label="Daily hydration progress" max={target.water} value={Math.min(daily.data.water,target.water)}/>}</div>
        </div>
      </div>}
    <Link className="button secondary small" to={profile?'/nutrition':'/assessment'}>{profile?'View Nutrition Plan':'Complete Fitness Assessment'}</Link>
  </section>
}
