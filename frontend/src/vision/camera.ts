import { useCallback, useEffect, useRef, useState } from 'react'
import type { PoseLandmarker } from '@mediapipe/tasks-vision'
import { reliable, type Point } from './movement'

const links = [[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],
  [23,25],[25,27],[24,26],[26,28],[27,29],[29,31],[28,30],[30,32],[0,2],[2,7],[0,5],[5,8]]
const officialModel='https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task'

export async function initializeModel() {
  const {FilesetResolver,PoseLandmarker}=await import('@mediapipe/tasks-vision')
  const files=await FilesetResolver.forVisionTasks('/wasm')
  const local = await fetch('/models/pose_landmarker_lite.task').catch(()=>null)
  // Vite's SPA fallback can return HTML with status 200 for a missing file.
  const modelAssetBuffer = local?.ok && !local.headers.get('content-type')?.includes('text/html')
    ? new Uint8Array(await local.arrayBuffer()) : undefined
  return PoseLandmarker.createFromOptions(files,{
    baseOptions:modelAssetBuffer ? {modelAssetBuffer,delegate:'CPU'} : {modelAssetPath:officialModel,delegate:'CPU'},
    runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.55,minPosePresenceConfidence:.55,minTrackingConfidence:.55,
  })
}

export function drawSkeleton(canvas:HTMLCanvasElement,points:Point[],width:number,height:number) {
  if(canvas.width!==width) canvas.width=width
  if(canvas.height!==height) canvas.height=height
  const ctx=canvas.getContext('2d')
  if(!ctx) return
  ctx.clearRect(0,0,width,height)
  ctx.lineWidth=Math.max(2,width/320)
  ctx.strokeStyle='#c7fa52'
  ctx.fillStyle='#d9ff92'
  for(const [a,b] of links) {
    if(!reliable(points[a]) || !reliable(points[b])) continue
    ctx.beginPath();ctx.moveTo(points[a].x*width,points[a].y*height);ctx.lineTo(points[b].x*width,points[b].y*height);ctx.stroke()
  }
  for(const p of points.filter(reliable)) {
    ctx.beginPath();ctx.arc(p.x*width,p.y*height,Math.max(2,width/210),0,Math.PI*2);ctx.fill()
  }
}

function describeCameraError(error:unknown) {
  const name=(error as Error).name
  if(name==='NotAllowedError'||name==='SecurityError') return 'Camera permission was denied. Allow camera access in your browser and try again.'
  if(name==='NotFoundError'||name==='OverconstrainedError') return 'No matching camera was found. Connect a camera or choose a different device.'
  if(name==='NotReadableError'||name==='AbortError') return 'The camera could not be opened. Close other apps using it and try again.'
  return 'The camera could not start. Check your browser and device settings.'
}

export function useCamera(onFrame:(points:Point[],aspect:number,now:number)=>void) {
  const video=useRef<HTMLVideoElement>(null), canvas=useRef<HTMLCanvasElement>(null)
  const stream=useRef<MediaStream|null>(null), model=useRef<PoseLandmarker|null>(null)
  const modelPromise=useRef<Promise<PoseLandmarker>|null>(null)
  const raf=useRef(0), epoch=useRef(0), mounted=useRef(false)
  const callback=useRef(onFrame)
  useEffect(()=>{callback.current=onFrame},[onFrame])
  const [state,setState]=useState<'off'|'opening'|'loading'|'ready'|'error'>('off')
  const [error,setError]=useState(''),[devices,setDevices]=useState<MediaDeviceInfo[]>([])
  const [stats,setStats]=useState({width:4,height:3,visible:0,fps:0,latency:0})

  const list=useCallback(()=>{
    navigator.mediaDevices?.enumerateDevices().then(all=>{
      if(mounted.current) setDevices(all.filter(item=>item.kind==='videoinput'))
    }).catch(()=>{})
  },[])
  const release=useCallback(()=>{
    epoch.current++
    cancelAnimationFrame(raf.current)
    stream.current?.getTracks().forEach(track=>track.stop())
    stream.current=null
    if(video.current) video.current.srcObject=null
    if(canvas.current) drawSkeleton(canvas.current,[],canvas.current.width,canvas.current.height)
  },[])
  useEffect(()=>{
    mounted.current=true
    list()
    navigator.mediaDevices?.addEventListener('devicechange',list)
    return ()=>{
      mounted.current=false
      navigator.mediaDevices?.removeEventListener('devicechange',list)
      release()
      model.current?.close()
      model.current=null
      modelPromise.current=null
    }
  },[list,release])

  const stop=useCallback(()=>{
    release();setState('off');setError('');setStats({width:4,height:3,visible:0,fps:0,latency:0})
  },[release])

  async function start(device:string) {
    release()
    const id=epoch.current, active=()=>mounted.current && id===epoch.current
    setError('');setState('opening');setStats({width:4,height:3,visible:0,fps:0,latency:0})
    if(!navigator.mediaDevices?.getUserMedia) {
      setState('error');setError('Camera access requires a supported browser and HTTPS or localhost.');return
    }
    let loadingModel=false
    try {
      const media=await navigator.mediaDevices.getUserMedia({audio:false,video:{width:{ideal:960},height:{ideal:720},...(device?{deviceId:{exact:device}}:{})}})
      if(!active()||!video.current){media.getTracks().forEach(track=>track.stop());return}
      const player=video.current
      stream.current=media
      player.srcObject=media
      media.getVideoTracks().forEach(track=>track.addEventListener('ended',()=>{
        if(active()){release();setState('error');setError('Camera disconnected. Reconnect it and try again.')}
      },{once:true}))
      await player.play()
      if(!active()) return
      list()
      loadingModel=true
      setState('loading')
      if(!model.current && !modelPromise.current) {
        const pending=initializeModel()
        modelPromise.current=pending
        void pending.then(instance=>{
          if(mounted.current && modelPromise.current===pending) model.current=instance
          else instance.close()
        },()=>{if(modelPromise.current===pending) modelPromise.current=null})
      }
      const instance=model.current ?? await modelPromise.current
      if(!instance||!active()) return
      setState('ready')
      let last=-Infinity, videoTime=-1, bucket=performance.now(), frames=0, latency=0
      const tick=(now:number)=>{
        if(!active()||!canvas.current) return
        const {videoWidth:width,videoHeight:height,currentTime}=player
        if(width && height && currentTime!==videoTime && now-last>=39) {
          last=now;videoTime=currentTime
          try {
            const before=performance.now()
            const points=instance.detectForVideo(player,now).landmarks[0] ?? []
            latency+=performance.now()-before;frames++
            drawSkeleton(canvas.current,points,width,height)
            callback.current(points,width/height,now)
            if(now-bucket>=650) {
              setStats({width,height,visible:points.filter(reliable).length,fps:Math.round(frames*1000/(now-bucket)),latency:Math.round(latency/frames)})
              bucket=now;frames=0;latency=0
            }
          } catch {
            release();model.current?.close();model.current=null;modelPromise.current=null
            setState('error');setError('Pose processing stopped unexpectedly. Restart the camera to try again.')
            return
          }
        }
        raf.current=requestAnimationFrame(tick)
      }
      raf.current=requestAnimationFrame(tick)
    } catch(error) {
      if(!active()) return
      release();setState('error')
      setError(loadingModel?'The pose model could not load. Check your connection or run npm run model to install it locally, then retry.':describeCameraError(error))
    }
  }

  return {video,canvas,state,error,devices,stats,start,stop}
}
