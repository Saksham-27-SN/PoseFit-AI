import type { LibraryExercise } from '../exercises'
import { crossFitExercises, crossFitFrames } from '../exerciseMedia'
import { jointAngle } from '../vision/movement'

// Head, shoulder, elbow, wrist, hip, knee, ankle, rear knee, rear ankle.
type Figure = readonly number[]
type PosePair = readonly [Figure, Figure?]
const upright = [110,36, 109,56, 110,83, 111,109, 108,104, 107,141, 110,174, 123,140, 126,174]
const hinge = [155,74, 143,88, 147,112, 151,139, 97,107, 110,139, 116,174, 99,141, 101,174]
const poses: Record<LibraryExercise, PosePair> = {
  squat:[upright,[143,70, 134,90, 152,105, 171,91, 92,122, 134,130, 119,174, 119,135, 108,174]],
  curl:[upright,[110,36, 109,56, 110,83, 127,60, 108,104, 107,141, 110,174, 123,140, 126,174]],
  'push-up':[[161,98, 143,109, 144,140, 149,173, 97,134, 64,153, 32,174, 69,155, 40,174],[164,143, 146,150, 124,143, 147,174, 99,157, 64,165, 32,174, 69,167, 40,174]],
  plank:[[163,112, 144,128, 144,174, 172,174, 96,146, 67,159, 32,174, 73,160, 42,174]],
  'reverse-lunge':[upright,[111,55, 112,76, 107,103, 120,106, 110,121, 150,128, 149,174, 83,162, 51,174]],
  'glute-bridge':[[47,153, 61,165, 90,171, 111,172, 107,167, 145,134, 169,173, 134,138, 158,173],[47,154, 61,163, 90,172, 111,172, 102,136, 146,130, 169,173, 134,135, 158,173]],
  'overhead-press':[[110,36, 109,56, 133,76, 138,49, 108,104, 107,141, 110,174, 123,140, 126,174],[110,36, 109,56, 119,31, 122,10, 108,104, 107,141, 110,174, 123,140, 126,174]],
  'bent-over-dumbbell-row':[hinge,[155,74, 143,88, 111,83, 121,108, 97,107, 110,139, 116,174, 99,141, 101,174]],
  'calf-raise':[[110,36, 109,56, 110,83, 111,109, 108,104, 107,141, 110,174, 127,175],[110,27, 109,47, 110,74, 111,100, 108,95, 109,132, 113,160, 127,175]],
  'bird-dog':[[159,104, 141,118, 141,145, 141,173, 90,120, 91,171, 61,174],[159,104, 141,118, 167,117, 190,115, 90,120, 63,120, 33,122]],
  'romanian-deadlift':[upright,hinge],
  'wall-sit':[[80,64, 82,86, 97,111, 122,128, 84,130, 132,130, 132,174, 144,130, 144,174]],
}

const focusJoint: Record<LibraryExercise, readonly [number,number,number]> = {
  squat:[4,5,6],curl:[1,2,3],'push-up':[1,2,3],plank:[1,4,6],
  'reverse-lunge':[4,5,6],'glute-bridge':[1,4,5],'overhead-press':[1,2,3],
  'bent-over-dumbbell-row':[1,2,3],'calf-raise':[5,6,7],'bird-dog':[4,1,2],'romanian-deadlift':[1,4,5],'wall-sit':[4,5,6],
}

function figureAt(exercise:LibraryExercise, amount:number) {
  const [start,end]=poses[exercise]
  return end ? start.map((value,index)=>value+(end[index]-value)*amount) : start
}

export function exerciseAngle(exercise:LibraryExercise, amount:number) {
  const figure=figureAt(exercise,amount)
  const [a,b,c]=focusJoint[exercise].map(index=>({x:figure[index*2],y:figure[index*2+1]}))
  return jointAngle(a,b,c)
}

export function hasMovement(exercise:LibraryExercise) {
  return Boolean(poses[exercise][1])
}

type ArtProps={exercise:LibraryExercise;amount?:number;className?:string;label?:string}

export default function ExerciseArt(props:ArtProps) {
  const {exercise,amount,className='',label}=props
  const source=crossFitExercises[exercise]

  const frames=!hasMovement(exercise)?['left']:amount===undefined?['start','peak']:
    [crossFitFrames[Math.round(amount*(crossFitFrames.length-1))]]
  return <div className={`exercise-media anatomy-art ${className}`} role={label?'img':undefined}
    aria-label={label} aria-hidden={label?undefined:true}>
    {frames.map(frame=><img key={frame} src={`/exercise-media/crossfitos/${source}-${frame}.webp`} alt="" draggable={false}/>)}
  </div>
}
