// B1–C8, single piano tone. Use the first deep minimum of the normalized
// difference function so the period isn't doubled by strong partials.
function measure(samples,rate) {
  const n=Math.round(.038*rate), end=Math.ceil(rate/58), start=Math.floor(rate/4300);
  const base=samples.length-n-end-2;
  let power=0,avg=0;
  for(let i=samples.length-n;i<samples.length;i++){
    avg+=samples[i];power+=samples[i]*samples[i];
  }
  const rms=Math.sqrt(Math.max(0,power/n-(avg/n)**2));
  avg/=n;
  if(rms<.0016)return {rms};
  // On the shortest strings, hammer noise may swamp the ringing tone.
  // Check the period of the high-frequency component over a short window.
  let changes=0;
  for(let i=base+1;i<base+n;i++)if(samples[i-1]<avg&&samples[i]>=avg)changes++;
  if(changes>n*1250/rate){
    // Find the most energetic partial above B6, then refine its pitch.
    const count=Math.floor(rate*.028);
    let energy=0,best=0,bin=0;
    for(let i=base;i<base+count;i++)energy+=(samples[i]-avg)**2;
    for(let k=50;k<=119;k++){
      const c=2*Math.cos(2*Math.PI*k/count);
      let a=0,b=0;
      for(let i=base;i<base+count;i++){
        const v=samples[i]+c*a-b;b=a;a=v;
      }
      const power=a*a+b*b-c*a*b;
      if(power>best){best=power;bin=k}
    }
    if(best>.052*energy*count){
      const center=bin*rate/count;
      let maximum=0,freq=center;
      for(let offset=-18;offset<=18;offset+=3){
        const c=2*Math.cos(2*Math.PI*(center+offset)/rate);
        let a=0,b=0;
        for(let i=base;i<base+count;i++){
          const v=samples[i]+c*a-b;b=a;a=v;
        }
        const power=a*a+b*b-c*a*b;
        if(power>maximum){maximum=power;freq=center+offset}
      }
      // A strong second harmonic may outlast the attack. Prefer the
      // longer period when a stronger fundamental is still present.
      const half=2*Math.cos(Math.PI*freq/rate);
      let h1=0,h2=0;
      for(let i=base;i<base+count;i++){
        const v=samples[i]+half*h1-h2;h2=h1;h1=v;
      }
      const fundamental=h1*h1+h2*h2-half*h1*h2;
      const natural=69+12*Math.log2(freq/440);
      const pitch=natural-Math.max(0,natural-92)*.017;
      if(fundamental<maximum*.55&&pitch>=94&&Math.abs(pitch-Math.round(pitch))<.49)return {rms,midi:Math.round(pitch),freq};
    }
  }
  if(rms<.0025)return {rms};
  const d=new Float32Array(end+2);
  let total=0;const stride=Math.max(2,Math.floor(rate/13500));
  for(let lag=1;lag<=end+1;lag++){
    let v=0;
    for(let i=base;i<base+n;i+=stride){
      const diff=samples[i]-samples[i+lag];v+=diff*diff;
    }
    total+=v;d[lag]=total>0?v*lag/total:1;
  }
  for(let lag=start;lag<=end;lag++){
    if(d[lag]>.16||d[lag]>d[lag-1]||d[lag]>=d[lag+1])continue;
    const correction=.5*(d[lag-1]-d[lag+1])/(d[lag-1]+d[lag+1]-2*d[lag]);
    const freq=rate/(lag+correction);
    const raw=69+12*Math.log2(freq/440);
    const pitch=raw-Math.max(0,raw-92)*.014;
    if(Math.abs(pitch-Math.round(pitch))<.43)return {rms,midi:Math.round(pitch),freq};
  }
  return {rms};
}
class Listener {
  clear(){this.last=null;this.prev=null;this.frames=0;this.quiet=0;this.volume=0}
  constructor(){this.clear()}
  listen({rms,midi}){
    if(!midi){
      this.frames=0;
      if(++this.quiet>5)this.last=null;
      return;
    }
    this.quiet=0;
    this.frames=this.prev===midi?this.frames+1:1;
    this.prev=midi;
    if(this.frames===(midi>=95?2:3)&&this.last!==midi){
      this.last=midi;
      return midi;
    }
  }
}
