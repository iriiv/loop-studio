// Shared by the renderer and both PCM paths. Smoothstep has zero slope
// at both ends, so the transition meets the unmodified clip smoothly.
export function fadeGain(t,seconds,fadeIn,fadeOut){
  const x=Math.max(0,Math.min(1,fadeIn?t/fadeIn:1,fadeOut?(seconds-t)/fadeOut:1))
  return x*x*(3-2*x)
}

// The source is a view of the decoded file. Only adjust the destination
// samples, using their absolute position within the selected excerpt.
export function copyPlane(dest,source,start,rate,{fadeIn,fadeOut}){
  const end=start+dest.length
  dest.set(source.subarray(start,end))
  if(!fadeIn&&!fadeOut)return
  const seconds=(source.length-1)/rate
  const from=Math.min(end,Math.ceil(fadeIn*rate))
  const to=Math.max(start,from,source.length-1-Math.ceil(fadeOut*rate))
  for(let i=start;i<from;i++)dest[i-start]*=fadeGain(i/rate,seconds,fadeIn,fadeOut)
  for(let i=to;i<end;i++)dest[i-start]*=fadeGain(i/rate,seconds,fadeIn,fadeOut)
}
