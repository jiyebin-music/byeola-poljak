'use strict';
const el=id=>document.getElementById(id);
const board=el('board');
const nick=el('nickname');
const num=n=>n.toLocaleString('ko-KR');
const scoreText=v=>num(v)+'점';
const node=(kind,text,cls='')=>{const x=document.createElement(kind);x.textContent=text;x.className=cls;return x};
const pending=new Map(),inFlight=new Map();let prefix,peerNames=[];
let rows=[], loaded=false, offline=false, boardMode='rank', scope=-1, lastRequest=0;
let student='', round=null, wrong=0, runningTotal=0, startedAt=0, consumed=0;
const breaks=new Set();
function pauseTimer(tag){
  if(!breaks.size&&startedAt)consumed+=performance.now()-startedAt;
  startedAt=0;breaks.add(tag);
}
function continueTimer(tag){
  if(breaks.delete(tag)&&!breaks.size&&playing&&!locked)startedAt=performance.now();
}
let clockFrame=0,combo=0,bestCombo=0,finishedMs=0,monthView=false;
const timeText=ms=>(ms/1000).toFixed(3)+'초';
const elapsedTime=()=>consumed+(startedAt?Math.max(0,performance.now()-startedAt):0);
function outOfTime(){
  if(!playing||locked||stage>=20)return;
  locked=true;startedAt=0;clearTimeout(feedbackTimer);cancelAnimationFrame(clockFrame);
  stopMic();
  el('seconds').textContent='0.0초';el('remainingBar').style.transform='scaleX(0)';
  el('resultTitle').textContent='시간이 다 됐어!';
  el('wonPoints').textContent=stage+' / 20문제 성공';
  el('wonStats').textContent='이번 판 '+scoreText(runningTotal)+' · 최고 '+bestCombo+'콤보';
  el('saved').textContent='20문제를 완주하면 랭킹에 올라요.';
  el('saved').disabled=true;el('again').textContent='다시 도전';
  el('game').classList.add('finished');el('win').classList.add('late');el('win').hidden=false;
  if(sound)tone(55);
}
function refreshClock(){
  if(!playing||locked||stage>=20)return;
  const ms=elapsedTime(),limit=limitMs(active,stage),remaining=limit-ms;
  if(remaining<=0){outOfTime();return}
  el('seconds').textContent=(Math.ceil(remaining/100)/10).toFixed(1)+'초';
  el('timer').classList.toggle('urgent',remaining<=Math.min(3000,limit*.4));
  el('remainingBar').style.transform='scaleX('+remaining/limit+')';
  el('pace').textContent=((finishedMs+ms)/1000).toFixed(1)+'초';
  clockFrame=requestAnimationFrame(refreshClock);
}
function nextTimer(){
  consumed=wrong=0;
  startedAt=breaks.size?0:performance.now();
  cancelAnimationFrame(clockFrame);refreshClock();
}
function beginRound(){
  runningTotal=combo=bestCombo=finishedMs=0;
  round={player:student,id:crypto.randomUUID(),level:active,notes:[],timed:1};
  el('who').textContent=student||'연습';
  el('points').textContent=el('combo').textContent='0';
  nextTimer();
}
function scored(ms){
  cancelAnimationFrame(clockFrame);
  finishedMs+=ms;
  el('pace').textContent=(finishedMs/1000).toFixed(1)+'초';
  combo=wrong?0:combo+1;bestCombo=Math.max(combo,bestCombo);
  el('combo').textContent=String(combo);
  startedAt=0;
  round.notes.push({ms,wrong});
  const gain=earn(ms,wrong);
  runningTotal+=gain;el('points').textContent=num(runningTotal);
  if(round.notes.length===20){
    if(round.player){
      pending.set(round.id,round);
      try{localStorage.setItem(prefix+round.id,JSON.stringify(round))}catch{}
      sendRound(round);
    }
    showResult();
  }
  return gain;
}
function ranking(level=-1,month=false,includePast=false){
  const players=new Map();
  for(const item of rows){
    if(level!==-1&&item.level!==level)continue;
    const best=month?item.monthly:item.fastest;
    const r=players.get(item.player)||{player:item.player,total:0,plays:0,fastest:null,level:item.level};
    r.plays+=Number(item.plays);
    r.total+=Number(month?item.monthTotal:item.total);
    if(best!=null&&(r.fastest===null||best<r.fastest)){r.fastest=best;r.level=item.level}
    players.set(item.player,r);
  }
  const data=Array.from(players.values()).filter(r=>includePast||r.fastest!==null)
    .sort((a,b)=>(a.fastest??Infinity)-(b.fastest??Infinity)||a.player.localeCompare(b.player,'ko'));
  data.forEach((r,i)=>{r.rank=i&&r.fastest===data[i-1].fastest?data[i-1].rank:i+1});
  return data;
}
function nameTip(){
  const key=playerKey(nick.value);
  const studentRow=ranking(-1,false,true).find(r=>r.player===key);
  el('playerTip').textContent=key&&!validPlayer(key)?'글자와 숫자, - 또는 _로 12자까지 써 주세요.':studentRow?(studentRow.fastest!==null?'최단 '+timeText(studentRow.fastest)+' · ':'')+'누적 '+scoreText(studentRow.total):key?'같은 별명은 합산돼요. 동명이인은 별명을 써요.':'20문제를 모두 맞히면 빠른 순서로 랭킹에 올라요.';
}
function showResult(){
  if(!round||round.notes.length!==20)return;
  const record=ranking(round.level).find(p=>p.player===round.player);
  const errors=round.notes.reduce((v,n)=>v+n.wrong,0);
  const millis=round.notes.reduce((v,n)=>v+n.ms,0);
  el('wonPoints').textContent=timeText(millis)+' · '+scoreText(runningTotal);
  el('wonStats').textContent='정확도 '+Math.round(2000/(20+errors))+'% · 최고 '+bestCombo+'콤보 · 오답 '+errors+'회';
  const queued=pending.has(round.id);
  el('saved').textContent=!round.player?'연습 모드 · 랭킹에 저장되지 않아요.':queued?(inFlight.has(round.id)?'점수를 저장하고 있어요…':'저장 대기 중 · 다시 저장하기'):record?record.player+' · '+levels[round.level].name+' '+record.rank+'위 · 단계 누적 '+scoreText(record.total):'랭킹을 확인해 주세요.';
  el('saved').disabled=!queued||inFlight.has(round.id);
}
function updateViews(){
  nameTip();showResult();if(board.open)paint();
}
async function request(options={}){
  const order=++lastRequest;
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
  try{
    const response=await fetch('/api/scores',{cache:'no-store',...options,headers:{...options.headers,'X-School':academy.school.id},signal:controller.signal});
    if(!response.ok)throw Error('score request');
    const body=await response.json();peerNames=body.students||[];
    if(!Array.isArray(body.rows))throw Error('invalid score response');
    if(order===lastRequest||!loaded||options.method==='POST'){
      // Points are append-only. A response from an earlier read must not
      // replace a newer total while several devices are submitting.
      const count=list=>list.reduce((v,r)=>v+Number(r.plays),0);
      if(count(body.rows)>=count(rows))rows=body.rows;
      loaded=true;offline=false;
    }
    return true;
  }catch{if(order===lastRequest)offline=true;return false}
  finally{clearTimeout(timer)}
}
function sendRound(r){
  if(inFlight.has(r.id))return inFlight.get(r.id);
  const task=request({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(r),keepalive:true}).then(ok=>{
    if(ok){
      pending.delete(r.id);
      try{localStorage.removeItem(prefix+r.id)}catch{}
    }
    inFlight.delete(r.id);updateViews();
    return ok;
  });
  inFlight.set(r.id,task);
  return task;
}
let refreshing=null;
function sync(){
  if(refreshing)return refreshing;
  refreshing=(async()=>{
    for(const r of pending.values())if(!await sendRound(r))break;
    await request();
    updateViews();refreshing=null;
  })();
  return refreshing;
}
function startSync(){
  try{
    for(const key of Object.keys(localStorage))if(key.startsWith(prefix)){
      const r=JSON.parse(localStorage.getItem(key));
      if(r?.id&&key===prefix+r.id)pending.set(r.id,r);
    }
  }catch{}
  sync();
}
function paint(){
  const pick=boardMode==='pick';
  el('boardTitle').textContent=pick?'내 별명 찾기':'우리 학원 · 폴짝 랭킹';
  el('boardInfo').textContent=pick?'전에 완주한 별명을 골라 주세요.':'시간제한 20문제의 최단 연주 시간 순이에요. 점프 시간은 빼고, 같은 시간은 공동 순위예요.';
  el('period').hidden=pick;
  [...el('period').children].forEach((b,i)=>b.setAttribute('aria-pressed',i===Number(monthView)));
  el('filters').hidden=pick;
  Array.from(el('filters').children).forEach((b,i)=>b.setAttribute('aria-pressed',i===scope+1));
  const body=el('rankBody');body.replaceChildren();
  const items=ranking(scope,monthView,pick);
  if(pick)for(const name of peerNames)if(!items.some(i=>i.player===name))items.push({player:name,plays:0,total:0,best:0});
  if(pick)items.sort((a,b)=>a.player.localeCompare(b.player,'ko'));
  if(offline||pending.size)body.append(node('p',pending.size?'아직 저장 중인 기록이 '+pending.size+'개 있어요.':'연결이 끊겼어요. 새로고침을 눌러 주세요.','syncAlert'));
  if(!items.length){
    const text=!loaded?(offline?'기록을 불러오지 못했어요.':'기록을 불러오는 중…'):pick?'아직 별명이 없어요. 첫 화면에 새 별명을 입력해 주세요.':'아직 기록이 없어요. 첫 번째 별이 되어 봐!';
    body.append(node('p',text,'noRecords'));return;
  }
  const mark=playing?student:playerKey(nick.value);
  for(const p of items){
    const row=node(pick?'button':'div','','rankRow'+(p.player===mark?' mine':''));
    if(!pick)row.append(node('span',p.rank+'위','pos pos'+p.rank));
    const details=node('div','','person');
    details.append(node('span',p.player),node('small',pick?'폴짝 '+num(p.plays)+'판':levels[p.level].name+' · '+(monthView?'이번 달 ':'누적 ')+scoreText(p.total)));
    row.append(details,node('span',pick?scoreText(p.total):timeText(p.fastest),'total'));
    if(pick)row.onclick=()=>{nick.value=p.player;nameTip();board.close()};
    body.append(row);
  }
}
function openBoard(kind='rank'){
  monthView=false;scope=kind==='pick'?-1:playing?active:chosen;boardMode=kind;pauseTimer('board');paint();board.showModal();sync();
}
function initRanks(){
  prefix="jump:round:"+academy.school.id+":";
  [...el('period').children].forEach((b,i)=>b.onclick=()=>{monthView=!!i;paint()});
  nick.oninput=nameTip;
  nick.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)nick.blur()};
  el('pickName').onclick=()=>openBoard('pick');
  el('ranking').onclick=el('running').onclick=el('winRank').onclick=()=>openBoard();
  el('closeBoard').onclick=()=>board.close();
  board.onclose=()=>{continueTimer('board');listener.clear();gate=performance.now()+300};
  el('retryBoard').onclick=async()=>{
    el('retryBoard').textContent='불러오는 중…';await sync();el('retryBoard').textContent='새로고침';
  };
  el('rules').onclick=()=>modal('점수 계산법','<p>정답은 100점! 10초 안에 치면 0.1초 빠를 때마다 1점씩 최대 100점이 더해져요.</p><p>틀릴 때마다 그 문제에서 40점씩 줄어들어요. 끝까지 맞히면 최소 10점은 받아요.</p><p>처음에 맞히면 콤보가 쌓이고, 틀리면 콤보가 끊겨요. 20문제를 완주하면 최대 4,000점이 누적돼요.</p><p>랭킹은 20문제에 쓴 시간을 합쳐 가장 짧은 기록으로 정해요. 예전 기록은 누적 점수에만 들어가요. 이번 달 기록은 한국 시간 매월 1일부터 집계해요.</p>');
  el('saved').onclick=()=>{sync();showResult()};
  ['전체',...levels.map(l=>l.name)].forEach((name,i)=>{
    const b=node('button',name);b.onclick=()=>{scope=i-1;paint()};el('filters').append(b);
  });
  window.addEventListener('online',sync);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
  startSync();
}
