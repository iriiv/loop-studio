// Position along a clockwise square spiral, from the top left into the centre.
function spiral(n,x,z){
  const lo=Math.min(x,z,n-1-x,n-1-z),hi=n-1-lo,side=hi-lo
  const distance=z===lo?x-lo:x===hi?side+z-lo:z===hi?2*side+hi-x:3*side+hi-z
  return (n*n-(side+1)**2+distance)/(n*n-1)
}

// Fractions of one doubling cycle, shared by the animation and its soundtrack.
export function marbleTiming(n,x,z,strength,pattern){
  let split=.28
  if(n>1){
    let order=x/(n-1)
    if(pattern==='spiral')order=spiral(n,x,z)
    if(pattern==='ripple'){
      const mid=(n-1)/2
      order=n===2?.5:(Math.SQRT2*Math.hypot(x-mid,z-mid)-1)/(n-2)
    }
    split=.1+.46*order
  }
  const flight=n===1?.33+.08*strength:.16+.1/Math.sqrt(n)+.054*strength
  const land=split+flight
  return {split,land,rebound:land+.34*strength*flight}
}
