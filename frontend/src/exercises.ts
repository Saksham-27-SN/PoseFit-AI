import type { Exercise } from './vision/movement'

export type Equipment = 'No equipment' | 'Dumbbells' | 'Wall'
export type MuscleGroup = 'Lower body' | 'Upper body' | 'Core'
type Guide = {
  name: string
  group: MuscleGroup
  focus: string
  equipment: Equipment
  steps: string[]
  tip: string
}
type TrackedGuide = Guide & {angle: string; guide: string; tracking: string}

const tracked: Record<'squat'|'curl', TrackedGuide> = {
  squat:{
    name:'Bodyweight Squat', group:'Lower body', focus:'Quads · Glutes', equipment:'No equipment',
    angle:'Knee angle', guide:'Set the camera at hip height and turn sideways. Keep your shoulder, hip, knee, and ankle in frame.',
    steps:['Stand with feet about shoulder-width apart.','Sit your hips back and bend your knees as far as you can comfortably control.','Press through your feet and stand tall before starting the next rep.'],
    tip:'Keep your whole foot planted as you lower.', tracking:'Counts each complete squat and checks for a large forward lean from the side.',
  },
  curl:{
    name:'Dumbbell Biceps Curl', group:'Upper body', focus:'Biceps · Forearms', equipment:'Dumbbells',
    angle:'Elbow angle', guide:'Place the camera at chest height. Keep the working shoulder, elbow, wrist, and hip in frame.',
    steps:['Stand tall with your arms long and elbows near your sides.','Bend your elbow to lift the weight without swinging your upper arm.','Lower the weight slowly until your arm is long again.'],
    tip:'Keep your elbow close to your ribs throughout the rep.', tracking:'Checks upper-arm drift and counts each arm. Both-arms mode records one session rep after one rep on each arm.',
  },
}

const guided = {
  'push-up':{
    name:'Push-Up',group:'Upper body',focus:'Chest · Triceps · Shoulders',equipment:'No equipment',
    steps:['Start with hands just wider than your shoulders and your body in a straight line.','Bend your elbows and lower your chest toward the floor.','Press back up while keeping shoulders and hips moving together.'],
    tip:'Start with your hands on a sturdy raised surface to make the movement easier.',
  },
  plank:{
    name:'Forearm Plank',group:'Core',focus:'Abdominals · Obliques',equipment:'No equipment',
    steps:['Put your elbows under your shoulders and extend your legs behind you.','Brace your abdomen and keep your head, hips, and heels in line.','Breathe steadily and lower your knees when you can’t hold the position.'],
    tip:'Start with a short hold you can finish without your hips sagging.',
  },
  'reverse-lunge':{
    name:'Reverse Lunge',group:'Lower body',focus:'Quads · Glutes',equipment:'No equipment',
    steps:['Stand tall with your feet hip-width apart.','Step back and bend both knees, keeping the front foot planted.','Push through the front foot to return to standing, then switch sides.'],
    tip:'Use a wall or sturdy support for balance as you learn the movement.',
  },
  'glute-bridge':{
    name:'Glute Bridge',group:'Lower body',focus:'Glutes · Hamstrings',equipment:'No equipment',
    steps:['Lie on your back with knees bent and feet flat.','Press through your feet and lift your hips until shoulders, hips, and knees line up.','Pause briefly, then lower your hips slowly.'],
    tip:'Finish by squeezing your glutes and keeping your ribs relaxed.',
  },
  'overhead-press':{
    name:'Dumbbell Overhead Press',group:'Upper body',focus:'Shoulders · Triceps',equipment:'Dumbbells',
    steps:['Stand with feet hip-width apart and light dumbbells at shoulder height.','Brace your abdomen and press both weights overhead.','Lower smoothly to shoulder height with your wrists above your elbows.'],
    tip:'Choose a weight you can press without leaning back.',
  },
  'bent-over-dumbbell-row':{
    name:'Bent-Over Dumbbell Row',group:'Upper body',focus:'Lats, upper back and biceps',equipment:'Dumbbells',
    steps:['Hold a dumbbell in each hand. Soften your knees, hinge at your hips, and let the weights hang below your shoulders.','Pull both elbows back beside your ribs while keeping your torso steady.','Lower the weights slowly until your arms are long again.'],
    tip:'Use a weight that lets you keep the same torso position throughout the set.',
  },
  'calf-raise':{
    name:'Bodyweight Calf Raise',group:'Lower body',focus:'Calves',equipment:'No equipment',
    steps:['Stand with your feet about hip-width apart and your toes pointing forward.','Press through the balls of both feet to raise your heels.','Lower your heels slowly until they touch the floor.'],
    tip:'Use a wall for light support if you need help balancing.',
  },
  'bird-dog':{
    name:'Bird-Dog',group:'Core',focus:'Core, lower back and glutes',equipment:'No equipment',
    steps:['Start on hands and knees with your hands under your shoulders and knees under your hips.','Reach one arm forward and the opposite leg back, keeping your hips level.','Return slowly to hands and knees, then repeat on the other side.'],
    tip:'Reach for length and stop before your back starts to arch.',
  },
  'romanian-deadlift':{
    name:'Dumbbell Romanian Deadlift',group:'Lower body',focus:'Hamstrings · Glutes',equipment:'Dumbbells',
    steps:['Hold light dumbbells at the front of your thighs with soft knees.','Push your hips back and let the weights slide close to your legs.','Stop where you can keep your back steady, then push your hips forward to stand.'],
    tip:'A comfortable hamstring stretch is enough. Keep the weights close to your body.',
  },
  'wall-sit':{
    name:'Wall Sit',group:'Lower body',focus:'Quads · Glutes',equipment:'Wall',
    steps:['Stand with your back against a wall and step both feet forward.','Slide down to a comfortable depth while keeping your heels down.','Breathe steadily, then slide up and stand to finish.'],
    tip:'Start higher on the wall for an easier hold.',
  },
} satisfies Record<string, Guide>

const cameraGuides:Record<keyof typeof guided,readonly [string,string]>={
  'push-up':['Elbow angle','Place the camera low and to your side. Keep your hands, shoulders and feet in view.'],
  plank:['Body alignment angle','Place the camera low and sideways so your forearm, hip and ankle stay in view.'],
  'reverse-lunge':['Knee angle','Stand sideways and step back into the frame. Keep both legs in view.'],
  'glute-bridge':['Hip angle','Set the camera near floor height and face sideways. Keep your shoulder, hips and knees visible.'],
  'overhead-press':['Elbow angle','Set the camera at chest height, angled slightly to the side. Leave room above your hands.'],
  'bent-over-dumbbell-row':['Elbow angle','Place the camera at waist height and turn sideways. Keep your working shoulder, elbow and wrist visible.'],
  'calf-raise':['Ankle angle','Set the camera low and sideways so your knee, ankle and toes stay in view.'],
  'bird-dog':['Reach angle','Set the camera near floor height at a slight side angle. Keep both arms and both legs in frame.'],
  'romanian-deadlift':['Hip angle','Place the camera at hip height and turn sideways. Keep your shoulders, hips and knees visible.'],
  'wall-sit':['Knee angle','Position the camera sideways to the wall, with your torso, knees and feet visible.'],
}

export const exerciseIds:Exercise[]=['squat','curl',...Object.keys(guided) as (keyof typeof guided)[]]
export const exercises:Record<Exercise,TrackedGuide>={...tracked,...Object.fromEntries(
  Object.entries(guided).map(([id,guide])=>{
    const [angle,position]=cameraGuides[id as keyof typeof guided]
    const tracking=id==='plank'||id==='wall-sit'?'Counts time while the hold position is visible.':'Counts complete movement cycles.'
    return [id,{...guide,angle,guide:position,tracking}]
  }),
)} as Record<Exercise,TrackedGuide>
export const exerciseLibrary=exercises
export type LibraryExercise=Exercise

export function isLibraryExercise(id:string):id is Exercise {
  return Object.hasOwn(exercises,id)
}
