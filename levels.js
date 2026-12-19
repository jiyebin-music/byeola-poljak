const levels=[
  {name:'유아',ranges:[[48,55],[60,72]],title:['가온도 ~ 높은 도','낮은 도 ~ 낮은 솔']},
  {name:'기초',ranges:[[41,57],[60,81]],title:['가온도 ~ 높은 라','더 낮은 파 ~ 낮은 라']},
  {name:'중급',ranges:[[36,93]],title:['더 낮은 도 ~ 더 높은 라']},
  {name:'고급',ranges:[[35,107]],title:['더더 낮은 시 ~ 더더 높은 시']}
];
const stepsInOctave=[0,2,4,5,7,9,11];
function series(level){
  const pool=[];
  for(const [lo,hi] of levels[level].ranges){
    for(let m=lo;m<=hi;m++)if(stepsInOctave.includes(m%12))pool.push(m);
  }
  return pool;
}
function shuffle(items){
  for(let i=items.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [items[i],items[j]]=[items[j],items[i]];
  }
  return items;
}
function questions(level,first){
  const pool=series(level);
  const lo=pool.filter(m=>m<60),hi=pool.filter(m=>m>=60);
  const take=(list,n)=>{
    const a=[];
    while(a.length<n)a.push(...shuffle(list.slice()));
    return a.slice(0,n);
  };
  const lowCount=level===0?8:10;
  const pool20=take(lo,lowCount).concat(take(hi,20-lowCount));
  const output=[];
  if(first&&level===0)output.push(...pool20.splice(pool20.indexOf(60),1));
  while(pool20.length){
    const allowed=pool20.filter(m=>m!==output.at(-1));
    if(!allowed.length){
      const at=output.findIndex((m,i)=>i>0&&m!==pool20[0]&&output[i-1]!==pool20[0]);
      output.splice(at,0,pool20.pop());continue;
    }
    const n=allowed[Math.floor(Math.random()*allowed.length)];
    output.push(...pool20.splice(pool20.indexOf(n),1));
  }
  return output;
}
function staffInfo(m){
  const bass=m<60,oct=m>=96;
  const written=m-(oct?12:0);
  const index=7*(Math.floor(written/12)-5)+stepsInOctave.indexOf(written%12);
  const y=(bass?14:122)-9*index;
  const ledger=[];
  for(let l=122;l<=y;l+=18)ledger.push(l);
  for(let l=14;l>=y;l-=18)ledger.push(l);
  return {y,ledger,bass,oct};
}
