import type { FitnessAssessment } from './api'

export const activityFactors={low:1.2,light:1.375,moderate:1.55,high:1.725}
export const bmiBands=[
  {name:'Underweight',min:10,max:18.5,color:'#63a8f4'},
  {name:'Healthy weight range',min:18.5,max:25,color:'#78bd89'},
  {name:'Overweight range',min:25,max:30,color:'#e4b55a'},
  {name:'Obesity range',min:30,max:45,color:'#df8986'},
] as const

export function assessBmi(input:Pick<FitnessAssessment,'height'|'weight'>) {
  const bmi=input.weight/(input.height/100)**2
  const band=bmiBands[bmi<18.5?0:bmi<25?1:bmi<30?2:3]
  return {bmi,band}
}

export function assessFitness(input:FitnessAssessment) {
  const {bmi,band}=assessBmi(input)
  const resting=input.sex===null?null:10*input.weight+6.25*input.height-5*input.age+(input.sex==='male'?5:-161)
  const bmr=resting!==null&&resting>0?resting:null
  const maintenance=bmr===null?null:bmr*activityFactors[input.activity]
  const proposed=maintenance===null||bmr===null||(input.goal==='lose'&&bmi<18.5)?null:
    input.goal==='lose'?Math.max(bmr,maintenance-Math.min(250,maintenance*.1)):
    (input.goal==='gain'||input.goal==='weight-gain')?maintenance+Math.min(250,maintenance*.1):maintenance
  const target=proposed!==null&&proposed>=1200?proposed:null
  return {bmi,band,bmr,maintenance,target}
}

export function exerciseEnergy(weight:number,minutes:number,met:number) {
  return Math.round(met*3.5*weight/200*minutes)
}
