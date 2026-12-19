'use strict';
const runnerNames=['기초','체르니 100','체르니 30'];
const Dash=(()=>{
 const db=$('runDialog'),content=$('runBody'),field=$('dashName'),cards=[],rates=[.75,1,1.3];
 const descriptions=['음표와 쉼표 · 박자 · 오선 · 셈여림','점음표 · 음정 · 조표 · 나타냄말','셋잇단음표 · 음정 · 조성 · 빠르기와 주법'];
 let selected=0,tempo=1,people=[],leaders=[],offline=false,current=null,screenMode='',boardLevel=-1,monthly=false;
 let lane=1,visual=1,score=0,combo=0,topCombo=0,hearts=3,question,deck,mode='idle',duration,elapsed=0,clock=0,prev=0,rafId,lockedLane=0,misses=[],toast='',resumeKind='run',saving=false;
 const total=20, key=()=> 'race:round:'+academy.school.id+':';
 function notice(text){content.append(node('p',text))}
 function action(text,fn,cls='primary'){
   const b=node('button',text,cls);b.onclick=fn;content.append(b);return b;
 }
 function popup(title,id){
   screenMode=id;$('runTitle').textContent=title;content.replaceChildren();
   $('runClose').hidden=['pause','rest','finish'].includes(id);
   if(!db.open)db.showModal();db.scrollTop=0;
 }
 function leave(){screenMode='';if(db.open)db.close()}
 db.oncancel=e=>{e.preventDefault();if(!$('runClose').hidden)$('runClose').click()};
 $('runClose').onclick=()=>{if(screenMode==='leader'&&mode==='end'){results();return}leave()};
 function rankingFor(level,month=false){
   const data=new Map();
   for(const item of leaders){
     if(month&&item.monthBest==null)continue;
     const row=month?{...item,best:item.monthBest,total:item.monthTotal,plays:item.monthPlays,combo:item.monthCombo}:item;
     if(level!==-1&&level!==row.level)continue;
     const existing=data.get(row.player);
     if(!existing)data.set(row.player,{...row});
     else{
       if(row.best>existing.best){existing.best=row.best;existing.level=row.level}
       existing.plays+=row.plays;existing.total+=row.total;existing.combo=Math.max(existing.combo,row.combo);
     }
   }
   const rows=[...data.values()].sort((a,b)=>b.best-a.best||b.total-a.total||a.player.localeCompare(b.player,'ko'));
   rows.forEach((r,i)=>r.rank=i&&rows[i-1].best===r.best?rows[i-1].rank:i+1);
   return rows;
 }
 function accept(r){leaders=r.rows;people=[...new Set([...r.students,...leaders.map(i=>i.player)])].sort((a,b)=>a.localeCompare(b,'ko'));offline=false}
 async function refresh(){
  try{
    for(const k of Object.keys(localStorage).filter(k=>k.startsWith(key()))){
      const saved=JSON.parse(localStorage.getItem(k));await api('runs',saved);localStorage.removeItem(k);
    }
  }catch{}
  try{accept(await api('runs'))}catch{offline=true}
  paintBest();
  if(screenMode==='leader')showRanking();
  if(screenMode==='pick')pick();
 }
 function paintBest(){
  const k=playerKey(field.value);
  [...$('dashLevels').children].forEach((b,i)=>{
    const row=leaders.find(r=>r.player===k&&r.level===i);
    b.querySelector('em').textContent=row?'최고 '+num(row.best):'기록 없음';
  });
 }
 function showRanking(){
   popup('달리기 랭킹 · TOP 10','leader');
   notice('우리 학원 최고점 순이에요. 매월 1일에 이번 달 랭킹이 새로 시작돼요.');
   const periods=node('div','','filters');
   ['전체 기간','이번 달'].forEach((label,i)=>{
    const b=node('button',label,Number(monthly)===i?'on':'');
    b.onclick=()=>{monthly=!!i;showRanking()};periods.append(b);
   });content.append(periods);
   const tabs=node('div','','filters');
   ['전체',...runnerNames].forEach((label,i)=>{
     const b=node('button',label,i-1===boardLevel?'on':'');
     b.onclick=()=>{boardLevel=i-1;showRanking()};tabs.append(b);
   });content.append(tabs);
   const list=rankingFor(boardLevel,monthly).slice(0,10);
   if(offline)notice('연결을 확인하고 다시 열어 주세요.');
   if(!list.length&&!offline)notice('아직 기록이 없어요. 첫 주자가 되어 봐!');
   for(const r of list){
    const row=node('div','','rankRow'+(r.player===playerKey(field.value)?' mine':''));
    const user=node('div','','person');
    user.append(node('span',r.player),node('small',runnerNames[r.level]+' · 최고 '+r.combo+'콤보'),node('small',r.plays+'판 · 누적 '+num(r.total)+'점'));
    row.append(node('span',r.rank+'위','pos pos'+r.rank),user,node('span',scoreText(r.best),'total'));content.append(row);
   }
   action(mode==='end'?'결과로 돌아가기':'닫기',()=>$('runClose').click());
 }
 function leaderboard(){boardLevel=-1;showRanking();refresh()}
 function pick(){
   popup('내 별명 찾기','pick');
   notice('두 게임에서 완주한 별명을 함께 보여 줘요.');
   if(!people.length)notice(offline?'연결을 확인해 주세요.':'별명을 입력하고 첫 기록을 만들어 보세요.');
   for(const p of people)action(p,()=>{field.value=p;paintBest();leave()},'rankRow');
 }
 function setLevel(i){selected=i;[...$('dashLevels').children].forEach((b,j)=>b.setAttribute('aria-pressed',j===i))}
 function setSpeed(i){tempo=i;[...$('speedButtons').children].forEach((b,j)=>b.setAttribute('aria-pressed',i===j))}
 runnerNames.forEach((name,i)=>{
  const b=node('button',''),desc=node('span','');
  desc.append(node('b',name),node('small',descriptions[i]));
  b.append(node('i',['🌱','📘','🔥'][i]),desc,node('em','기록 없음'));
  b.onclick=()=>setLevel(i);$('dashLevels').append(b);
  const speed=node('button',['느림','보통','빠름'][i]);speed.append(node('small',['0.75×','1.0×','1.3×'][i]));speed.onclick=()=>setSpeed(i);$('speedButtons').append(speed);
 });
 field.oninput=paintBest;
 $('dashRank').onclick=leaderboard;$('dashPick').onclick=()=>{pick();refresh()};
 $('dashGuide').onclick=()=>{
  popup('달리는 법','guide');
  notice('아래 문제를 읽고 정답 카드나 길을 톡 눌러요. 화면을 좌우로 밀거나 키보드 방향키와 1·2·3을 써도 돼요.');
  notice('카드가 체크무늬 선에 닿을 때 별이 있는 길로 답이 정해져요. 그전에는 옮겨도 돼요. 이미 정답 길에 있다면 한 번 더 눌러서 속도 점수를 받아요.');
  notice('정답은 100점! 정답 길을 빨리 누르면 최대 40점, 연속 정답은 최대 50점을 더 받아요. 느림은 0.9배, 빠름은 1.15배예요.');
  notice('세 번 틀리면 잠시 쉬고 이어 달려요. 20문제 뒤 틀린 문제를 다시 볼 수 있어요.');
  action('알겠어',leave);
 };
 function setup(){
  mode='idle';leave();showPage('dashMenu');setLevel(selected);setSpeed(tempo);paintBest();refresh();
 }
 function hud(){
   $('hearts').textContent='♥'.repeat(hearts)+'♡'.repeat(3-hearts);
   $('runStats').replaceChildren();
   for(const [n,v] of [['점수',num(score)],['콤보',combo],['속도','×'+Number((rates[tempo]*Math.min(1.35,1+combo*.035)).toFixed(2))],['문제',Math.min(total,current.answers.length+(mode==='answer'?0:1))+'/20']]){
    const span=node('span',n+' ');span.append(node('b',String(v)));$('runStats').append(span);
   }
 }
 function newQuestion(){
   const [q,right,...others]=deck[current.answers.length];
   const options=shuffle([right,...others]);
   question={q,right,options,correct:options.indexOf(right)};
   $('question').textContent=q;
   duration=(selected===0?7200:selected===1?7900:8400)/(rates[tempo]*Math.min(1.35,1+combo*.035));
   mode='run';elapsed=0;lockedLane=null;hud();
   $('verdict').textContent=current.answers.length===0?'정답이 있는 길을 톡 눌러 봐!':'';
   options.forEach((value,i)=>{
    const c=cards[i];c.className='answer';c.replaceChildren();c.setAttribute('aria-label',(i+1)+'번 길 '+(symbolsKo[value]||value));
    if(glyphs[value]){
      const tile=node('span','','musicSign');
      tile.innerHTML=glyphs[value];
      tile.firstElementChild.setAttribute('preserveAspectRatio','xMidYMid meet');
      tile.firstElementChild.setAttribute('aria-hidden','true');
      c.append(tile);
    }else c.textContent=value;
   });
 }
 function move(i){
   if(mode!=='run')return;
   const next=Math.min(2,Math.max(0,i));if(lane===next){
    if(i===lane&&lockedLane===null)lockedLane=elapsed;
    return;
   }
   lane=next;lockedLane=elapsed;hud();
 }
 function draw(){
   const C=$('stadium'),result=trackPaint(C,clock,visual,0,(lane-visual)*.22);
   if(!result||!question)return;
   const {px,py,pw,hit}=result;
   const progress=mode==='answer'?1:Math.min(1,elapsed/duration);
   const top=$('hud').getBoundingClientRect().bottom+17;
   const trackSpace=py(1)-py(0);
   const h0=Math.min(169,pw(hit*.19)*.29,C.clientHeight*.18);
   const startDepth=Math.min(hit*.49,Math.max(hit*.19,(top+h0-C.offsetTop-py(0))/trackSpace));
   const depth=startDepth+(hit-startDepth)*Math.pow(progress,1.28);
   const w=Math.min(176,pw(depth)*.296,C.clientHeight*.30);
   const h=Math.min(w*.96,C.clientHeight*.18);
   for(let i=0;i<3;i++){
     const c=cards[i],text=question.options[i];
     c.classList.toggle('chosen',i===lane);
     c.style.left=px(i,depth)+'px';c.style.top=(C.offsetTop+py(depth))+'px';
     c.style.width=w+'px';c.style.height=h+'px';
     c.style.fontSize=Math.min(h*.5,w*(text.length<=2?.34:text.length<=3?.256:text.length<=5?.181:.155))+'px';
     c.style.opacity=i===lane?String(Math.max(.34,Math.min(1,1-(progress-.8)*3.3))):'1';
   }
 }
 function judge(){
   const ok=lane===question.correct;
   const left=Math.max(0,Math.min(1000,Math.floor(1000*(1-(lockedLane??duration)/duration))));
   current.answers.push({ok,left});mode='answer';elapsed=0;
   cards[question.correct].classList.add('right');
   if(ok){
    combo++;topCombo=Math.max(topCombo,combo);
    const gained=runPoints(true,combo,tempo,left);score+=gained;
    toast=(combo>=2?combo+'콤보! ':'정답! ')+'+'+gained+'점';
    tone(72);tone(76,.09);
   }else{
    combo=0;hearts--;cards[lane].classList.add('bad');
    const correct=symbolsKo[question.right]||question.right;
    misses.push([question.q,correct]);toast='정답은 '+(question.correct+1)+'번 · '+correct;tone(53);
   }
   $('verdict').textContent=toast;hud();
   if(current.answers.length===total&&current.player)saveRun(current);
 }
 async function saveRun(record){
   saving=true;record.saved=false;
   const payload={player:record.player,level:record.level,speed:record.speed,id:record.id,answers:record.answers};
   try{localStorage.setItem(key()+record.id,JSON.stringify(payload))}catch{}
   try{
     accept(await api('runs',payload));record.saved=true;
     try{localStorage.removeItem(key()+record.id)}catch{}
   }catch{offline=true}
   saving=false;if(screenMode==='finish'&&record===current)results();
 }
 function results(){
   mode='end';popup('20문제 완주!','finish');
   content.append(node('strong',scoreText(score)));
   notice((current.player||'연습')+' · 정답 '+(total-misses.length)+'/20 · 최고 '+topCombo+'콤보');
   if(!current.player)notice('연습 모드라 점수를 저장하지 않았어요.');
   else if(saving)notice('저장 중…');
   else if(!current.saved)action('점수 다시 저장',()=>saveRun(current),'soft');
   else{
    const p=rankingFor(-1).find(p=>p.player===current.player);
    if(p)notice('전체 '+p.rank+'위 · 누적 '+num(p.total)+'점');
   }
   if(misses.length){
     const d=node('details','');d.append(node('summary','틀린 문제 다시 보기 · '+misses.length+'개'));
     for(const [q,a] of misses)d.append(node('p',q+' — '+a));
     content.append(d);
   }
   action('한 번 더 달리기',begin);
   const row=node('div','','split');content.append(row);
   for(const [t,fn] of [['랭킹 보기',leaderboard],['별명과 단계 바꾸기',()=>{field.value='';setup()}]]){
     const b=node('button',t,'plainBtn');b.onclick=fn;row.append(b);
   }
 }
 function frameLoop(now){
   if(!['run','answer'].includes(mode))return;
   const delta=Math.min(350,Math.max(0,now-prev));prev=now;
   elapsed+=delta;clock+=delta*.001*rates[tempo]*(1+Math.min(.35,combo*.035))*(mode==='run'?1:.25);
   visual+= (lane-visual)*(1-Math.exp(-delta/51));
   if(mode==='run'&&elapsed>=duration){visual=lane;judge()}
   else if(mode==='answer'&&elapsed>(current.answers.at(-1).ok?790:1680)){
    if(current.answers.length===total){results();return}
    if(!hearts){
     mode='rest';popup('잠깐, 하트 충전!','rest');
     notice('벌써 '+current.answers.length+'문제를 풀었어. 남은 '+(total-current.answers.length)+'문제도 함께 달리자!');
     action('하트 3개 받고 계속',()=>{hearts=3;leave();newQuestion();tick()});
     action('단계 선택으로',setup,'soft');return;
    }
    newQuestion();
   }else if(mode==='run'&&elapsed>1400)$('verdict').textContent='';
   draw();rafId=requestAnimationFrame(frameLoop);
 }
 function tick(){cancelAnimationFrame(rafId);prev=performance.now();rafId=requestAnimationFrame(frameLoop)}
 function begin(){
  if(!Shop.check(2))return;
  audio();leave();showPage('race');
  current={id:crypto.randomUUID(),level:selected,speed:tempo,player:playerKey(field.value),answers:[]};
  deck=shuffle(quizBank[selected].slice()).slice(0,total);
  lane=visual=1;clock=score=topCombo=combo=0;misses=[];hearts=3;
  $('raceWho').textContent=current.player||'연습';
  $('raceSound').querySelector('use').setAttribute('href',sound?'#soundIcon':'#muteIcon');
  newQuestion();draw();tick();
 }
 function pause(){
   if(!['run','answer'].includes(mode))return;
   cancelAnimationFrame(rafId);resumeKind=mode;mode='paused';popup('잠깐 쉬어 가요','pause');notice('지금 나가면 이번 판의 점수는 저장되지 않아요.');
   action('계속 달리기',()=>{leave();mode=resumeKind;tick()});action('단계 선택으로',setup,'plainBtn');
 }
 $('startRace').onclick=()=>{
   field.blur();const name=playerKey(field.value);field.value=name;
   if(name&&validPlayer(name))return begin();
   popup(name?'별명을 확인해 주세요':'별명을 써 볼까?','guide');
   notice('글자와 숫자, - 또는 _로 12자까지 쓸 수 있어요. 같은 별명은 점수가 합쳐져요.');
   action('별명 쓰기',()=>{leave();field.focus()});
   if(!name)action('저장 없이 연습',begin,'plainBtn');
 };
 $('racePause').onclick=pause;
 $('raceSound').onclick=()=>{$('sound').click();$('raceSound').querySelector('use').setAttribute('href',sound?'#soundIcon':'#muteIcon')};
 for(let i=0;i<3;i++){
   const card=node('button','','answer');card.style.setProperty('--color',['#22b295','#efa722','#8164df'][i]);
   card.onclick=()=>move(i);cards.push(card);$('lanes').append(card);
 }
 let swipe=null;
 $('lanes').onpointercancel=()=>{swipe=null};
 $('lanes').onpointerdown=e=>{swipe=[e.clientX,e.clientY,lane];$('lanes').setPointerCapture(e.pointerId)};
 $('lanes').onpointerup=e=>{
   if(!swipe||mode!=='run')return;
   const [x,y,base]=swipe;swipe=null;const dx=e.clientX-x;
   if(Math.abs(dx)>32){move(base+Math.sign(dx));return}
   const hit=cards.findIndex(c=>{const r=c.getBoundingClientRect();return x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom});
   const width=$('lanes').clientWidth;
   const mid=cards[1].getBoundingClientRect(),right=cards[2].getBoundingClientRect();
   const spacing=Math.max(1,right.x-mid.x);
   move(hit>=0?hit:Math.max(0,Math.min(2,Math.round((x-width/2)/spacing+1))));
 };
 document.addEventListener('keydown',e=>{
  if(mode!=='run'||db.open||e.repeat)return;
  if(['ArrowLeft','ArrowRight','1','2','3','Escape'].includes(e.key))e.preventDefault();
  if(e.key==='ArrowLeft')move(lane-1);else if(e.key==='ArrowRight')move(lane+1);else if(['1','2','3'].includes(e.key))move(+e.key-1);else if(e.key==='Escape')pause();
 });
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
 window.addEventListener('online',()=>{if(academy?.active&&academy.school.games&2)refresh()});
 return {setup};
})();
