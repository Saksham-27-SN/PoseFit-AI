import type { LibraryExercise } from './exercises'

export const crossFitExercises: Record<LibraryExercise,string> = {
  squat:'bodyweight-squat',
  curl:'bicep-curl',
  'push-up':'push-up',
  plank:'plank',
  'reverse-lunge':'bodyweight-reverse-lunge',
  'glute-bridge':'glute-bridge',
  'overhead-press':'dumbbell-shoulder-press',
  'romanian-deadlift':'dumbbell-romanian-deadlift',
  'wall-sit':'wall-sit',
  'bent-over-dumbbell-row':'bent-over-db-row',
  'calf-raise':'bodyweight-calf-raise',
  'bird-dog':'bird-dog',
}

export const crossFitSource='https://crossfitos.com/exercises/'
export const crossFitFrames=['start','f1','f2','peak'] as const
