import {useEffect,useState} from 'react'
import {api} from './api'

export function useData<T>(path:string|null) {
  const [result,setResult]=useState<{path:string;data?:T;error?:string}>({path:''})
  const [revision,setRevision]=useState(0)
  useEffect(()=>{
    if(path===null) return
    const controller=new AbortController()
    api<T>(path,'GET',undefined,controller.signal)
      .then(data=>{if(!controller.signal.aborted)setResult({path,data})})
      .catch(error=>{if(!controller.signal.aborted)setResult({path,error:error.message})})
    return()=>controller.abort()
  },[path,revision])
  return {data:result.path===path?result.data:undefined,error:result.path===path?result.error:undefined,
    reload:()=>{setResult({path:''});setRevision(n=>n+1)}}
}
