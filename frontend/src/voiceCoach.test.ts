import { afterEach, expect, it, vi } from 'vitest'
import { defaultVoice, VoiceCoach, voiceSelection, voiceText } from './voiceCoach'
import { exerciseIds } from './exercises'
import { correctionCue, exerciseStart } from './voiceCoach'

afterEach(()=>vi.unstubAllGlobals())
it('localizes only when there is a matching Hindi voice',()=>{
  const hindi={lang:'hi-IN'} as SpeechSynthesisVoice
  expect(voiceSelection('hi',[]).index).toBe(0)
  expect(voiceSelection('hi',[hindi]).index).toBe(1)
  expect(voiceSelection('hinglish',[hindi]).index).toBe(2)
})

it('covers every supported exercise with a starting cue and localized correction',()=>{
  for(const id of exerciseIds){
    expect(exerciseStart[id].every(Boolean)).toBe(true)
    expect(correctionCue(id,'partial_rep').every(Boolean)).toBe(true)
  }
})

it('interrupts lower priority cues, cancels stale ones, and deduplicates corrections',()=>{
  const speak=vi.fn(),cancel=vi.fn(),caption=vi.fn()
  vi.stubGlobal('window',{speechSynthesis:{getVoices:()=>[],speak,cancel},SpeechSynthesisUtterance:true})
  vi.stubGlobal('SpeechSynthesisUtterance',class {constructor(public text:string){}})
  const coach=new VoiceCoach(caption)
  expect(coach.say(voiceText.last,'rep',1,defaultVoice,{now:1000})).toBe(true)
  expect(coach.say(voiceText.visibility,'visibility',4,defaultVoice,{now:1100})).toBe(true)
  expect(coach.say(voiceText.last,'rep',1,defaultVoice,{now:1200,cooldown:0})).toBe(false)
  expect(cancel).toHaveBeenCalledTimes(1)
  coach.stop('visibility')
  expect(cancel).toHaveBeenCalledTimes(2)
  expect(coach.say(voiceText.visibility,'visibility',4,defaultVoice,{now:2000})).toBe(false)
  expect(coach.say(voiceText.visibility,'visibility',4,defaultVoice,{now:6300})).toBe(true)
  expect(speak).toHaveBeenCalledTimes(3)
})
