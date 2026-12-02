import type { Exercise, Rule } from './vision/movement'
export type VoicePreferences={
  language:'en'|'hi'|'hinglish';mode:'basic'|'detailed';rate:number;volume:number
  steps:boolean;corrections:boolean;repetitions:boolean;motivation:boolean;rest:boolean
}
export const defaultVoice:VoicePreferences={language:'en',mode:'basic',rate:.95,volume:.85,steps:true,corrections:true,repetitions:true,motivation:false,rest:true}
export type Cue=readonly [english:string,hindi:string,hinglish:string]
export const speechAvailable=()=>typeof window!=='undefined'&&'speechSynthesis' in window&&'SpeechSynthesisUtterance' in window
export const voiceText={
  camera:['Camera starting. Follow the positioning guide.','कैमरा शुरू हो रहा है। निर्देश देखकर सही जगह खड़े हों।','Camera start ho raha hai. Positioning guide follow karein.'],
  ready:['You’re in view. Ready when you are.','आप कैमरे में दिख रहे हैं। तैयार हों तो शुरू करें।','Aap frame mein hain. Ready hon toh start karein.'],
  visibility:['Step back until your working joints are visible.','थोड़ा पीछे जाएँ, ताकि ज़रूरी जोड़ कैमरे में दिखें।','Thoda peeche jaayein taaki joints frame mein dikhein.'],
  paused:['Tracking paused. Get back in view before resuming.','ट्रैकिंग रुकी है। फिर शुरू करने से पहले कैमरे के सामने आएँ।','Tracking pause hai. Resume se pehle frame mein aayein.'],
  go:['Go. Move with control.','शुरू करें। धीरे और नियंत्रण से चलें।','Start karein. Control ke saath move karein.'],
  correction:['Good correction. Keep going at your own pace.','सुधार अच्छा है। अपनी गति से जारी रखें।','Good correction. Apni pace par continue karein.'],
  halfway:['Halfway there.','आधा सेट पूरा हुआ।','Aadha set complete.'],
  last:['Last repetition.','आखिरी रेप।','Last rep.'],
  set:['Set complete.','सेट पूरा हुआ।','Set complete.'],
  hold:['Hold steady and breathe.','स्थिर रहें और साँस लेते रहें।','Steady hold karein aur saans lete rahein.'],
  next:['Rest is over. Get back into position.','आराम पूरा हुआ। शुरुआत की स्थिति में आएँ।','Rest complete. Starting position mein aayein.'],
} satisfies Record<string,Cue>
export const exerciseStart:Record<Exercise,Cue>={
  squat:['Stand tall with both feet planted.','दोनों पैर ज़मीन पर रखें और सीधे खड़े हों।','Dono pair zameen par rakhein aur seedhe khade hon.'],
  curl:['Start with your working arm long and elbow by your side.','काम करने वाला हाथ सीधा रखें और कोहनी शरीर के पास रखें।','Working arm seedhi aur elbow side mein rakhein.'],
  'push-up':['Start with straight arms and a steady body.','हाथ सीधे और शरीर स्थिर रखें।','Arms seedhi aur body steady rakhein.'],
  plank:['Set your forearms down and line up your hips.','बाँहों को ज़मीन पर रखें और कूल्हे सीध में रखें।','Forearms neeche rakhein aur hips line mein rakhein.'],
  'reverse-lunge':['Start tall, then step one foot back.','सीधे खड़े हों, फिर एक पैर पीछे ले जाएँ।','Seedhe khade hon, phir ek pair peeche le jaayein.'],
  'glute-bridge':['Lie down with knees bent and feet planted.','घुटने मोड़कर लेटें और पैर ज़मीन पर रखें।','Knees bend karke letein aur pair zameen par rakhein.'],
  'overhead-press':['Start with the weights at shoulder height.','वज़न कंधों की ऊँचाई पर रखें।','Weights shoulder height par rakhein.'],
  'bent-over-dumbbell-row':['Hinge at your hips and let your arms hang.','कूल्हों से झुकें और हाथ नीचे रखें।','Hips se hinge karein aur arms neeche rakhein.'],
  'calf-raise':['Start tall with your heels down.','सीधे खड़े हों और एड़ियाँ नीचे रखें।','Seedhe khade hon, heels neeche rakhein.'],
  'bird-dog':['Start on your hands and knees.','हाथों और घुटनों के बल शुरुआत करें।','Hands aur knees par start karein.'],
  'romanian-deadlift':['Stand with soft knees and hold the weights close.','घुटने हल्के मोड़ें और वज़न पास रखें।','Knees soft rakhein aur weights paas rakhein.'],
  'wall-sit':['Place your back against the wall and set your feet.','पीठ दीवार से लगाएँ और पैर जमा लें।','Back wall par rakhein aur pair set karein.'],
}
export function correctionCue(exercise:Exercise,rule:Rule):Cue{
  if(rule==='upper_arm_drift')return ['Keep your elbow close to your side.','कोहनी शरीर के पास रखें।','Elbow side ke paas rakhein.']
  if(rule==='torso_lean')return ['Keep your chest a little more upright.','छाती थोड़ी ऊपर रखें।','Chest thodi upright rakhein.']
  if(rule==='fast_movement')return ['Slow this movement and return with control.','गति कम करें और नियंत्रण से वापस आएँ।','Speed kam karein aur control se wapas aayein.']
  const direction:Partial<Record<Exercise,Cue>>={
    squat:['Stand tall between reps.','हर रेप के बाद सीधे खड़े हों।','Har rep ke baad seedhe khade hon.'],
    curl:['Return to a long arm between reps.','हर रेप के बाद हाथ सीधा करें।','Har rep ke baad arm seedhi karein.'],
    'push-up':['Return to straight arms between reps.','हर रेप के बाद हाथ सीधे करें।','Har rep ke baad arms seedhi karein.'],
    'glute-bridge':['Lower your hips with control before lifting again.','फिर उठाने से पहले कूल्हे नियंत्रण से नीचे लाएँ।','Phir lift se pehle hips control se neeche laayein.'],
    'reverse-lunge':['Return to standing before the next lunge.','अगले लंज से पहले सीधे खड़े हों।','Agli lunge se pehle seedhe khade hon.'],
    'overhead-press':['Return the weights to shoulder height with control.','वज़न नियंत्रण से कंधों तक वापस लाएँ।','Weights control se shoulder height tak laayein.'],
    'bent-over-dumbbell-row':['Lower your arms fully before the next row.','अगली रो से पहले हाथ नीचे सीधे करें।','Agli row se pehle arms neeche seedhi karein.'],
    'calf-raise':['Lower your heels before the next raise.','अगले रेप से पहले एड़ियाँ नीचे लाएँ।','Agli raise se pehle heels neeche laayein.'],
    'bird-dog':['Bring your hand and knee back under you.','हाथ और घुटना शरीर के नीचे वापस लाएँ।','Hand aur knee body ke neeche wapas laayein.'],
    'romanian-deadlift':['Return to standing with control.','नियंत्रण से वापस सीधे खड़े हों।','Control se wapas seedhe khade hon.'],
  }
  return direction[exercise]??['Finish the movement and return to your starting position.','मूवमेंट पूरा करें और शुरुआत की स्थिति में लौटें।','Movement complete karke starting position mein aayein.']
}
export function voiceSelection(language:VoicePreferences['language'],voices:SpeechSynthesisVoice[],voiceId=''){
  const hindi=language!=='en'?voices.find(voice=>/^hi(?:-|$)/i.test(voice.lang)):undefined
  const english=voices.filter(voice=>/^en(?:-|$)/i.test(voice.lang))
  return {index:hindi?(language==='hi'?1:2):0,voice:hindi??english.find(voice=>voice.voiceURI===voiceId)??english.find(voice=>voice.default)??english[0]??null}
}
export class VoiceCoach {
  private current:{item:SpeechSynthesisUtterance;priority:number;key:string}|null=null
  private last=new Map<string,number>()
  private lastSpoken=-Infinity
  constructor(private caption:(text:string)=>void){}
  stop(key?:string){
    if(key&&this.current?.key!==key)return
    if(this.current&&speechAvailable())window.speechSynthesis.cancel()
    this.current=null
    this.caption('')
  }
  stopCorrection(){
    if(this.current?.priority===3&&this.current.key.startsWith('correction-'))this.stop()
  }
  say(cue:Cue,key:string,priority:number,preferences:VoicePreferences,options:{now?:number;cooldown?:number;voiceId?:string}={}){
    const now=options.now??performance.now()
    if(!speechAvailable()||preferences.volume===0)return false
    if(now-(this.last.get(key)??-Infinity)<(options.cooldown??5000))return false
    if(this.current&&this.current.priority>=priority)return false
    if(priority<3&&now-this.lastSpoken<420)return false
    if(this.current)this.stop()
    const choice=voiceSelection(preferences.language,window.speechSynthesis.getVoices(),options.voiceId)
    const text=cue[choice.index]
    const item=new SpeechSynthesisUtterance(text)
    item.voice=choice.voice
    item.lang=choice.voice?.lang??'en-US'
    item.rate=preferences.rate
    item.volume=preferences.volume
    item.onend=item.onerror=()=>{if(this.current?.item===item)this.current=null}
    this.current={item,priority,key}
    this.last.set(key,now)
    this.lastSpoken=now
    this.caption(text)
    window.speechSynthesis.speak(item)
    return true
  }
}
