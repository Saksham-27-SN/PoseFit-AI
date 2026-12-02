import type { TrainingProfile } from './api'
import type { Exercise } from './vision/movement'

const cdc='https://www.cdc.gov/physical-activity-basics/guidelines/chronic-health-conditions-and-disabilities.html'
const aaos='https://www.orthoinfo.org/bodypart/'

export const defaultTrainingProfile:TrainingProfile={
  injury:'none',note:'',reviewed:false,experience:'regular',focus:'balanced',
}

export const injuries:Record<TrainingProfile['injury'],string>={
  none:'No injury selected',knee:'Knee injury',shoulder:'Shoulder injury',back:'Lower back pain',
  wrist:'Wrist injury',ankle:'Ankle injury',other:'Other injury or medical condition',
}

type ReviewGuide={flagged:readonly Exercise[];reason:string;precaution:string;source:string}
const guides:Record<Exclude<TrainingProfile['injury'],'none'>,ReviewGuide>={
  knee:{flagged:['squat','reverse-lunge','wall-sit','romanian-deadlift','calf-raise','bird-dog','glute-bridge'],
    reason:'These movements bend, load, or place pressure on the knee.',
    precaution:'Ask which knee angles, weight-bearing activities and ranges are appropriate.',
    source:aaos+'kneelower-leg/knee-conditioning-program/'},
  shoulder:{flagged:['overhead-press','push-up','plank','bird-dog','bent-over-dumbbell-row','curl','romanian-deadlift'],
    reason:'These movements load the arm or require it to support body weight.',
    precaution:'Ask about reaching overhead, resistance and body-weight support through the arm.',
    source:aaos+'shoulder/rotator-cuff-and-shoulder-conditioning-program/'},
  back:{flagged:['romanian-deadlift','bent-over-dumbbell-row','squat','glute-bridge','bird-dog','overhead-press','plank','reverse-lunge','push-up','wall-sit'],
    reason:'These movements involve trunk bracing, bending or load through the back.',
    precaution:'Ask which bending ranges and loading levels fit your rehabilitation plan.',
    source:aaos+'back/spine-conditioning-program/'},
  wrist:{flagged:['push-up','bird-dog','curl','overhead-press','bent-over-dumbbell-row','romanian-deadlift'],
    reason:'These movements load the hand or require gripping a weight.',
    precaution:'Ask about gripping and bearing weight through the hand before resuming.',
    source:cdc},
  ankle:{flagged:['calf-raise','squat','reverse-lunge','wall-sit','romanian-deadlift','push-up','plank','overhead-press','bent-over-dumbbell-row','curl'],
    reason:'These movements involve standing load, ankle movement or support through the toes.',
    precaution:'Ask which levels of weight-bearing, balance and ankle movement are appropriate.',
    source:aaos+'foot-ankle/foot-and-ankle-conditioning-program/'},
  other:{flagged:[],reason:'The catalog cannot match this condition to movement demands.',
    precaution:'Ask your healthcare professional for an exercise plan tailored to your condition.',source:cdc},
}

export function injuryReview(profile?:TrainingProfile|null) {
  return profile&&profile.injury!=='none'?guides[profile.injury]:null
}

export function needsInjuryReview(profile?:TrainingProfile|null) {
  return Boolean(profile&&profile.injury!=='none'&&(!profile.reviewed||profile.injury==='other'))
}
