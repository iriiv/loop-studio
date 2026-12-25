// Local timing analysis for a selected, decoded mono clip. All public times
// are seconds relative to its first sample, independent of the video frame rate.
const HZ=200
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
const wrap=(x,p)=>((x%p)+p)%p
const percentile=(a,q)=>a.slice().sort()[Math.floor((a.length-1)*q)]||0

function measure(samples,rate){
  const hop=rate/HZ,n=Math.ceil(samples.length/hop)
  const bands=Array.from({length:4},()=>new Float32Array(n))
  const peaks=new Float32Array(208)
  const [a,b,c]=[135,550,3400].map(f=>1-Math.exp(-2*Math.PI*f/rate))
  let low=0,mid=0,high=0,max=0
  for(let i=0;i<n;i++){
    const first=Math.floor(i*hop),last=Math.min(samples.length,Math.floor((i+1)*hop))
    let bass=0,body=0,edge=0,air=0,peak=0
    for(let j=first;j<last;j++){
      const s=samples[j]
      low+=a*(s-low);mid+=b*(s-mid);high+=c*(s-high)
      bass+=low*low
      body+=(mid-low)**2
      edge+=(high-mid)**2
      air+=(s-high)**2
      peak=Math.max(peak,Math.abs(s))
    }
    const count=last-first||1
    bands[0][i]=Math.sqrt(bass/count)
    bands[1][i]=Math.sqrt(body/count)
    bands[2][i]=Math.sqrt(edge/count)
    bands[3][i]=Math.sqrt(air/count)
    const bin=Math.floor(i*peaks.length/n)
    peaks[bin]=Math.max(peaks[bin],peak)
    max=Math.max(max,peak)
  }
  if(max>0)for(let i=0;i<peaks.length;i++)peaks[i]/=max
  return {bands,peaks,max}
}

function sums(signal){
  const s=new Float64Array(signal.length+1)
  for(let i=0;i<signal.length;i++)s[i+1]=s[i]+signal[i]
  return s
}

// Compare short windows before and after each instant. Log compression
// lets soft percussion compete with louder sustained sounds.
function attacks(bands,refs){
  const n=bands[0].length
  const rise=new Float32Array(n)
  const floor=.025*Math.max(...refs)
  bands.forEach((signal,k)=>{
    const width=[6,4,3,2][k],weight=[1.4,.9,.72,.84][k]
    const energy=sums(signal.map(v=>Math.log1p(v/(.15*refs[k]+floor+1e-6))))
    for(let i=width;i<n-width;i++){
      rise[i]+=weight*Math.max(0,energy[i+width]+energy[i-width]-2*energy[i])/width
    }
  })
  const local=sums(rise)
  const raw=rise.map((v,i)=>{
    const l=Math.max(i-22,0),r=Math.min(i+23,n)
    return Math.max(0,v-1.2*(local[r]-local[l])/(r-l))
  })
  const scale=Math.max(.12,percentile(raw,.985))
  const pulses=[]
  for(let i=1;i<n-1;i++){
    if(raw[i]<.16*scale||raw[i]<=raw[i-1]||raw[i]<raw[i+1])continue
    const prev=pulses.at(-1)
    if(prev&&i-prev.frame<9){
      if(prev.raw>=raw[i])continue
      pulses.pop()
    }
    pulses.push({frame:i,raw:raw[i],power:clamp(raw[i]/(1.25*scale))})
  }
  return pulses
}

// A narrow tolerance around each attack makes scoring insensitive to
// a few milliseconds of timing variation, even at non-integer tempos.
function envelope(pulses,n){
  const env=new Float32Array(n)
  for(const {frame,power} of pulses){
    for(let i=Math.max(0,frame-11);i<=Math.min(n-1,frame+11);i++){
      env[i]=Math.max(env[i],power*Math.exp(-((i-frame)**2)/26))
    }
  }
  return env
}

function tempo(env){
  const mean=sums(env).at(-1)/env.length
  const centered=env.map(x=>x-mean)
  const corr=new Float32Array(4*HZ+2)
  for(let lag=63;lag<corr.length;lag++){
    let cross=0,l=0,r=0
    for(let i=lag;i<centered.length;i++){
      const x=centered[i],y=centered[i-lag]
      cross+=x*y;l+=x*x;r+=y*y
    }
    corr[lag]=Math.max(0,cross/Math.sqrt(l*r+1e-12))
  }
  const at=lag=>{
    const i=Math.floor(lag)
    return corr[i]+(lag-i)*(corr[i+1]-corr[i])
  }
  let best=0,bpm=120
  for(let b=60;b<=190;b+=.25){
    const p=HZ*60/b
    // Several repetitions reject isolated coincidences. A weak tempo
    // preference breaks ties between half-time and double-time candidates.
    const support=.44*at(p)+.29*at(2*p)+.12*at(3*p)+.15*at(4*p)
    const score=support*(1-.15*Math.log2(b/114)**2)-.10*at(p/2)
    if(score>best){best=score;bpm=b}
  }
  return {bpm,score:best}
}

function align(env,bpm){
  const period=HZ*60/bpm
  let best=0,offset=0
  for(let start=0;start<period;start++){
    let score=0
    for(let t=start;t<env.length;t+=period)score+=env[Math.round(t)]||0
    if(score>best){best=score;offset=start/HZ}
  }
  return {offset,score:best*period/env.length}
}

export function analyze(samples,rate=44100){
  const {bands,peaks,max}=measure(samples,rate)
  const refs=bands.map(signal=>percentile(signal,.92))
  const pulses=attacks(bands,refs)
  if(max<1e-5||pulses.length<4)return {peaks,bpm:120,offset:0,confidence:0,style:'forest',pulses:[]}
  const env=envelope(pulses,bands[0].length)
  const estimate=tempo(env)
  // Resolve small tempo errors that would accumulate across a long clip.
  let bpm=estimate.bpm,phase=align(env,bpm)
  // At 120 BPM a 0.05 BPM error shifts the last cue of a 20-minute
  // track by half a second. Refine only near the best grid for long songs.
  for(const [scale,radius,minSeconds] of [[10,15,0],[100,10,60],[1000,10,240]]){
    if(env.length<=minSeconds*HZ)break
    const center=Math.round(bpm*scale)
    for(let step=-radius;step<=radius;step++){
      const candidate=(center+step)/scale
      if(candidate<60||candidate>190||candidate===bpm)continue
      const trial=align(env,candidate)
      if(trial.score>phase.score){phase=trial;bpm=candidate}
    }
  }
  const integer=align(env,Math.round(bpm))
  if(integer.score>=phase.score*.985){bpm=Math.round(bpm);phase=integer}
  const period=60/bpm
  const offset=period-phase.offset<.008?0:phase.offset
  const confidence=clamp(Math.sqrt(estimate.score*phase.score)*1.28)*clamp(pulses.length*period*rate/samples.length)
  // This is a palette suggestion from timbre and energy, not a genre label.
  const brightness=(refs[2]+refs[3])/(refs[0]+refs[1]+.00001)
  const style=bpm>=146||bpm>=109&&brightness<.53?'neon':
    bpm<99&&brightness<.73?'forest':brightness>1||bpm<99?'snow':'candy'
  return {peaks,bpm,offset,confidence,style,pulses}
}

// Build only visual instructions. In manual mode use the exact BPM grid;
// in automatic mode, follow nearby accents without jumping to other beats.
export function makeCues({analysis,bpm,offset,seconds,difficulty='normal',seed=0,manual=false}){
  const beat=60/clamp(Number(bpm)||120,30,300)
  const phase=wrap(Number(offset)||0,beat)
  const easy=difficulty==='easy',hard=difficulty==='hard'
  const stride=easy?2:beat<.28&&!hard?2:1
  const window=Math.min(.075,.16*beat)
  const pulses=analysis?.pulses||[]
  const cues=[]
  const variants=['LRLR','RLLR','LLRR','LRLR','LRLL','RRLR']
  let variant=0
  for(const ch of String(seed))variant=(Math.imul(variant,31)+ch.charCodeAt(0))>>>0
  const flip=variant%2===1
  // Cues arrive in order. Only the bounded look-ahead for paired hands
  // revisits a few beats, so long tracks need one pass over their attacks.
  let first=0
  function accentAt(target,lookAhead=false){
    let nearest=target,power=0,i=first
    while(i<pulses.length&&pulses[i].frame/HZ<target-window)i++
    if(!lookAhead)first=i
    for(;i<pulses.length;i++){
      const p=pulses[i],time=p.frame/HZ
      if(time>target+window)break
      const score=p.power*(1-.65*Math.abs(time-target)/window)
      if(score>power){power=score;nearest=time}
    }
    return {nearest,power}
  }
  function add(target,hand,subdivision=false){
    if(target<1.35||target>seconds-.55)return
    const {nearest,power}=accentAt(target)
    if(subdivision&&pulses.length&&power<.34)return
    // A nearby accent cannot push a subdivision into the next main cue.
    const slack=hard?Math.max(0,(beat*(beat>=.46?.5:1)-.185)/2):window
    const time=manual?target:clamp(target+clamp(nearest-target,-slack,slack),1.35,seconds-.55)
    if(cues.length&&time-cues.at(-1).time<(hard?.18:easy?.37:.24))return
    const accent=pulses.length?.22+.78*power:hand==='B'?1:.65
    cues.push({time,hand,power:accent})
  }
  let i=0,paired=7
  for(let k=Math.ceil((1.35-phase)/beat);k*beat+phase<=seconds-.55;k+=stride,i++){
    const t=k*beat+phase
    const group=Math.floor(i/4)
    const pattern=easy?'LRLR':variants[(group+variant)%variants.length]
    let hand=pattern[i%4]
    if(flip)hand=hand==='L'?'R':'L'
    if(!easy&&i%8===0){
      paired=i+7
      let best=.36
      for(let j=7;j>=4;j--){
        const strength=accentAt(t+j*beat*stride,true).power
        if(strength>best){best=strength;paired=i+j}
      }
    }
    if(!easy&&i===paired)hand='B'
    add(t,hand)
    if(hard&&beat>=.46&&hand!=='B'&&i%4!==3){
      add(t+beat/2,hand==='L'?'R':'L',true)
    }
  }
  return cues
}
