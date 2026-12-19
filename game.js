'use strict';
const $=id=>document.getElementById(id);
const white=[60,62,64,65,67,69,71,72], syllables=['도','도♯','레','레♯','미','파','파♯','솔','솔♯','라','라♯','시'];
const names=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
const note=m=>names[m%12]+(Math.floor(m/12)-1);
const player=$('player'),climb=$('climb'),dialog=$('dialog'),mic=$('mic'),keys=$('keys');
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const positions=[.435,.70,.40,.657,.374,.69,.43,.72,.365,.65,.38,.7,.41,.68,.36,.64,.39,.72,.40,.69,.476];
let chosen=0,active=0,keyBase=60,playing=false;
let stage=0,sequence=[],locked=false,sound=true,wait,feedbackTimer;
let ctx,stream,analyser,raf,reading=false,gate=0,frame,attempt=0;
const listener=new Listener();
const platforms=[],buttonMap={},far=[];
function keyboard(m){
  let newBase=m-m%12;
  if(m%12===0&&m!==60&&m!==48&&m!==36)newBase-=12;
  if(newBase===keyBase&&keys.children.length)return;
  keyBase=newBase;
  keys.replaceChildren();
  Object.keys(buttonMap).forEach(k=>delete buttonMap[k]);
  const row=white.map(v=>v-60+keyBase);
  row.forEach((n,i)=>{
    function make(m,black){
      const b=document.createElement('button');
      b.className=black?'black':'white';
      b.setAttribute('aria-label',syllables[m%12]+' '+note(m));
      if(black)b.style.left=(i+1)*12.5+'%';else{
        b.textContent=syllables[m%12];
        if(m%12===0){
          const oct=document.createElement('small');oct.textContent=note(m).slice(1);b.append(oct);
        }
      }
      b.onpointerdown=e=>{if(e.button===0)play(m)};
      b.onclick=e=>{if(!e.detail)play(m)};
      buttonMap[m]=b;
      return b;
    }
    keys.append(make(n,false));
    if(row[i+1]===n+2)keys.append(make(n+1,true));
  });
}
function build(){
  for(let i=0;i<20;i++)$('steps').append(document.createElement('i'));
  for(let i=1;i<=20;i++){
    const cloud=document.createElement('div');
    cloud.className='platform';
    cloud.innerHTML='<img src="cloud.svg" alt=""><div class="prize"><svg viewBox="0 0 40 48"><path d="M18 33V6Q18 2 22 4L34 10Q39 13 36 23Q33 18 25 17V35C25 48 2 50 2 39Q2 30 18 30Z" fill="#ffdf3b" stroke="#e8971b" stroke-width="2.7" stroke-linejoin="round"/><path d="M7 37L11 35M22 8L27 11" stroke="#fff99e" stroke-width="3" stroke-linecap="round"/></svg></div>';
    if(i===20)cloud.insertAdjacentHTML('beforeend','<svg class="moon" viewBox="0 0 100 100"><path d="M49 6C43 46 60 60 93 56A44 44 0 1 1 49 6Z" fill="#fff7a8" stroke="#ffda77" stroke-width="3"/></svg>');
    climb.append(cloud);platforms[i]=cloud;
  }
  let stars='';
  for(let i=0;i<88;i++)stars+='<svg viewBox="0 0 32 40" style="left:'+Math.random()*100+'%;top:'+Math.random()*95+'%;width:'+(5+Math.random()*16)+'px;color:'+(i<19?'#ffffffe6':'white')+';animation-delay:-'+Math.random()*5+'s"><use href="#spark"/></svg>';
  $('sky').innerHTML=stars;
  for(let i=0;i<10;i++){
    const w=document.createElement('div');
    w.className='far';w.style.top=(-10-i*19)+'%';w.style.left=(i%2?-7:72)+'%';
    $('sky').append(w);far.push(w);
  }
  const win=document.createElement('section');
  win.id='win';win.hidden=true;win.innerHTML='<img src="star.svg" alt=""><h2 id="resultTitle">하늘에 도착했어!</h2><strong id="wonPoints"></strong><p id="wonStats"></p><button id="saved"></button><div class="winActions"><button id="winRank">랭킹 보기</button><button id="again">한 번 더</button></div><button id="scale">별명과 단계 바꾸기</button>';
  $('mic').after(win);
}
const xy=i=>[positions[i]*climb.clientWidth,(.89-.216*i)*climb.clientHeight];
function place(el,i){
  const [x,y]=xy(i);el.style.left=x+'px';el.style.top=y+'px';
}
function layout(){
  place(player,stage);place($('shadow'),0);
  let path='';
  for(let i=1;i<=20;i++){
    const [x,y]=xy(i-1),[u,v]=xy(i);
    path+='M'+x+' '+(y-6)+' Q'+((x+u)*.5)+' '+(v-.056*climb.clientHeight)+' '+u+' '+(v+6);
    place(platforms[i],i);
  }
  $('line').innerHTML='<path d="'+path+'" stroke="white" stroke-width="'+Math.min(7,climb.clientHeight*.009)+'" stroke-dasharray=".1 '+Math.min(20,climb.clientHeight*.027)+'" stroke-linecap="round" fill="none" opacity=".94"/>';
}
function camera(){
  const rise=Math.min(17.98,Math.max(0,stage-1.18));
  climb.style.transform='translateY('+rise*21.6+'%)';
  $('land').style.transform='translateY('+Math.min(80,rise*7)+'%)';
  $('dusk').style.opacity=Math.max(0,(stage-2)/18);
  Array.from($('sky').querySelectorAll('svg')).forEach((el,i)=>el.style.visibility=(i<19+Math.max(0,stage-2)*4?'visible':'hidden'));
  far.forEach(el=>el.style.transform='translateY('+rise*244+'%)');
  $("scene").style.setProperty("--edge",["#92cf50","#92cf50","#8dcc59","#9edefb","#9bdbff","#a7cbfc","#bfaef9","#dac1ed","#ffe1bc"][Math.round(stage*.4)]);
  platforms.slice(1).forEach((el,i)=>el.classList.toggle('next',i===stage));
  $('count').textContent=stage;
  [...$('steps').children].forEach((dot,i)=>dot.classList.toggle('on',i<stage));
}
function promptText(t='',c=''){
  clearTimeout(feedbackTimer);
  $('feedback').textContent=t||'이 음을 쳐 봐!';
  $('feedback').style.color=c;
}
function drawNote(){
  if(stage===20)return;
  const m=sequence[stage],{y,bass,oct,ledger}=staffInfo(m);
  keyboard(m);
  $('treble').style.display=bass?'none':'';
  $('bass').style.display=bass?'':'none';
  $('octave').style.display=oct?'':'none';
  $('octave').setAttribute('transform','translate(0 '+(y-21)+')');
  const min=Math.min(0,y-(oct?44:15)),max=Math.max(146,y+17);
  $('staff').setAttribute('viewBox','0 '+min+' 265 '+(max-min));
  $('q').setAttribute('transform','translate(156 '+y+')');
  $('stem').setAttribute('d',y>68?'M11.1 0V-62':'M-11.1 0V62');
  $('ledger').setAttribute('d',ledger.map(l=>'M-23 '+(l-y)+'H23').join(' '));
  $('staff').setAttribute('aria-label',(bass?'낮은음자리표 ':'높은음자리표 ')+(oct?'8va ':'')+note(m));
}
function burst(big=false){
  const rect=player.getBoundingClientRect();
  for(let i=0;i<(big?50:14);i++){
    const p=document.createElement('div');
    const a=Math.random()*Math.PI*2,d=rect.width*(big?2.4:1)*(.55+Math.random());
    p.textContent=i%3?'✦':'♪';
    p.style.cssText='position:fixed;pointer-events:none;z-index:5;left:'+(rect.left+rect.width*.5)+'px;top:'+(rect.top+rect.height*.57)+'px;color:'+['#ffe237','#fff','#ff8f80','#9473f9'][i%4]+';font-size:'+(18+Math.random()*18)+'px;text-shadow:0 1px #e3985480';
    document.body.append(p);
    p.animate([{transform:'scale(.35)'},{opacity:1,offset:.35},{transform:'translate('+d*Math.cos(a)+'px,'+d*Math.sin(a)+'px) rotate(75deg)',opacity:0}],{duration:reduce?100:big?1400:680,easing:'ease-out'}).onfinish=()=>p.remove();
  }
}
function jump(gain){
  locked=true;
  const [x,y]=xy(stage);
  const [u,v]=xy(++stage);
  place(player,stage);camera();
  const dx=x-u,dy=y-v,dir=Math.sign(dx);
  const ms=reduce?140:740;
  player.animate([
    {transform:'translate(-50%,-100%) translate('+dx+'px,'+dy+'px) scale(1.05,.94)'},
    {transform:'translate(-50%,-100%) translate('+dx*.48+'px,'+(-dy*.43)+'px) rotate('+dir*-20+'deg)',offset:.47},
    {transform:'translate(-50%,-100%) translate('+dx*.23+'px,'+(-dy*.32)+'px) rotate('+dir*10+'deg)',offset:.68},
    {transform:'translate(-50%,-96%) scale(1.09,.92)',offset:.9},
    {transform:'translate(-50%,-100%)'}],{duration:ms,easing:'ease-in-out'});
  promptText('폴짝! +'+gain+'점','#15946c');
  wait=setTimeout(()=>{
    burst(stage===20);
    if(stage===20){
      stopMic();
      $('game').classList.add('finished');$('win').hidden=false;
      if(sound)[72,76,79,84].forEach((n,i)=>tone(n,i*.14));
    }else{
      locked=false;promptText();drawNote();nextTimer();
    }
  },ms);
}
function play(m,live=false){
  if(!playing||locked||dialog.open||board.open||breaks.size||stage===20)return;
  if(live&&(m<35||m>107))return;
  const ms=Math.floor(elapsedTime());
  if(ms>=limitMs(active,stage)){outOfTime();return}
  if(!live&&sound){gate=performance.now()+720;audio();tone(m)}
  const ok=m===sequence[stage],k=buttonMap[m];
  if(k){
    k.classList.add(ok?'hit':'miss');
    setTimeout(()=>k.classList.remove('hit','miss'),ok?440:300);
  }
  if(ok){jump(scored(ms));return}
  combo=0;$('combo').textContent='0';
  wrong=Math.min(wrong+1,100000);
  promptText('다시 해 볼까?','#d8585a');
  if(!reduce)$('buddy').animate([{translate:'0'},{translate:'-8px'},{translate:'8px'},{translate:'0'}],270);
  feedbackTimer=setTimeout(()=>promptText(),1250);
}
function reset(shuffle=false){
  if(!Shop.check(1))return;
  clearTimeout(wait);player.getAnimations().forEach(a=>a.cancel());locked=false;stage=0;
  sequence=questions(active,!shuffle);
  $('resultTitle').textContent='하늘에 도착했어!';
  $('again').textContent='한 번 더';
  $('win').classList.remove('late');
  beginRound();
  $('win').hidden=true;$('game').classList.remove('finished');
  promptText();layout();camera();drawNote();listener.clear();gate=performance.now()+350;
}
const samples=new Map();
const roots=Array.from({length:24},(_,i)=>36+i*3);
const clips=roots.map(n=>fetch(n+'.mp3').then(r=>r.arrayBuffer()).catch(()=>null));
function audio(){
  if(!ctx&&(window.AudioContext||window.webkitAudioContext)){
    try{
      ctx=new (window.AudioContext||window.webkitAudioContext)();
      clips.forEach(async (source,i)=>{
        const data=await source;if(!data)return;
        try{const buf=await ctx.decodeAudioData(data);samples.set(roots[i],buf)}catch{}
      });
    }catch{return null}
  }
  try{ctx??=new (window.AudioContext||window.webkitAudioContext)();if(ctx.state!=='running')ctx.resume();return ctx}catch{return null}
}
function tone(n,delay=0){
  if(!ctx||!sound)return;
  const t=ctx.currentTime+delay;
  const root=Math.min(105,Math.max(36,3*Math.round(n/3)));
  if(samples.has(root)){
    const src=ctx.createBufferSource(),g=ctx.createGain();
    src.buffer=samples.get(root);src.playbackRate.value=2**((n-root)/12);
    g.gain.setValueAtTime(1.3,t+.32);g.gain.exponentialRampToValueAtTime(.001,t+.71);
    src.connect(g).connect(ctx.destination);src.start(t);
    return;
  }
  [1,.38,.16,.078,.04].forEach((level,i)=>{
    const osc=ctx.createOscillator(),g=ctx.createGain();
    osc.frequency.value=440*Math.pow(2,(n-69)/12)*(i+1)*(1+.00011*i*i);
    g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.19*level,t+.007);
    g.gain.exponentialRampToValueAtTime(.06*level,t+.13);
    g.gain.exponentialRampToValueAtTime(.0001,t+.68-i*.065);
    osc.connect(g).connect(ctx.destination);osc.start(t);osc.stop(t+.72);
  });
}
function modal(title,content,buttons=[['알겠어']]){
  $('heading').textContent=title;$('message').innerHTML=content;$('actions').replaceChildren();
  for(const [label,run] of buttons){
    const b=document.createElement('button');b.textContent=label;
    if(buttons.length>1&&!run)b.className='secondary';
    b.onclick=()=>{dialog.close();run?.()};$('actions').append(b);
  }
  if(!dialog.open){pauseTimer('dialog');dialog.showModal()}
}
dialog.onclose=()=>{continueTimer('dialog');listener.clear();gate=performance.now()+300};
function stopMic(){
  continueTimer('mic');
  attempt++;reading=false;cancelAnimationFrame(raf);
  if(stream)stream.getTracks().forEach(t=>t.stop());
  stream=null;analyser?.disconnect();analyser=null;
  mic.setAttribute('aria-pressed','false');mic.querySelector('span').textContent='마이크 켜기';
  mic.setAttribute('aria-label','마이크 켜기');
}
function read(){
  if(!reading)return;
  analyser.getFloatTimeDomainData(frame);
  const sample=measure(frame,ctx.sampleRate);
  [...$('meter').children].forEach((el,i)=>el.style.height=Math.min(100,16+sample.rms*[950,2100,3400,2100,950][i])+'%');
  const midi=listener.listen(sample);
  if(midi&&performance.now()>gate)play(midi,true);
  raf=requestAnimationFrame(read);
}
mic.onclick=async()=>{
  if(stream||reading){stopMic();return}
  pauseTimer('mic');
  const id=++attempt;
  reading=true;
  mic.querySelector('span').textContent='연결 중…';
  try{
    if(!audio()||!navigator.mediaDevices?.getUserMedia)throw Error('no mic');
    const s=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,autoGainControl:false,noiseSuppression:false,channelCount:1}});
    if(id!==attempt){s.getTracks().forEach(t=>t.stop());return}
    stream=s;
    s.getAudioTracks()[0].onended=()=>{if(id===attempt)stopMic()};
    await ctx.resume();if(id!==attempt)return;
    analyser=ctx.createAnalyser();analyser.fftSize=Math.max(4096,2**Math.ceil(Math.log2(ctx.sampleRate*.058)));
    frame=new Float32Array(analyser.fftSize);
    const filter=ctx.createBiquadFilter();filter.type='highpass';filter.frequency.value=43;
    const silent=ctx.createGain();silent.gain.value=0;
    ctx.createMediaStreamSource(stream).connect(filter).connect(analyser).connect(silent).connect(ctx.destination);
    mic.setAttribute('aria-pressed','true');mic.setAttribute('aria-label','마이크 끄기');
    continueTimer('mic');mic.querySelector('span').textContent='듣는 중 · 끄기';listener.clear();read();
  }catch(e){
    if(id!==attempt)return;
    stopMic();
    modal('마이크를 쓸 수 없어요',e.name==='NotFoundError'?'마이크가 연결됐는지 확인해 주세요. 화면 건반으로도 연주할 수 있어요.':'Safari나 Chrome에서 게임 링크를 직접 열고 사이트 설정에서 마이크를 허용해 주세요. 화면 건반으로도 연주할 수 있어요.');
  }
};
function selectLevel(i){
  chosen=i;
  $('start').textContent='시작하기 · '+limitMs(i,0)/1000+'초부터 '+limitMs(i,19)/1000+'초까지';
  [...$('choices').children].forEach((b,j)=>b.setAttribute('aria-pressed',j===i));
}
function openMenu(){
  playing=false;cancelAnimationFrame(clockFrame);startedAt=0;
  clearTimeout(wait);stopMic();
  player.getAnimations().forEach(a=>a.cancel());
  stage=0;locked=false;camera();layout();promptText();
  document.querySelector('main').classList.add('choosing');
  selectLevel(active);
}
build();
[...$('choices').children].forEach((button,i)=>{
  const level=levels[i];
  button.insertAdjacentHTML('beforeend','<span class="levelName">'+level.name+'</span><span class="range">'+level.title.join('<br>')+'</span><i aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10"/></svg></i>');
  button.onclick=()=>selectLevel(i);
});
function launch(){
  nick.blur();
  active=chosen;
  playing=true;
  $('levelButton').querySelector('span').textContent=levels[active].name;
  $('levelButton').setAttribute('aria-label',levels[active].name+' · 단계 바꾸기');
  document.querySelector('main').classList.remove('choosing');
  audio();reset();
};
$('start').onclick=()=>{
  const key=playerKey(nick.value);
  if(!key){
    modal('별명을 써 볼까?', '별명을 쓰면 점수가 계속 쌓여요. 별명 없이 연습하면 기록이 남지 않아요.',[['연습만 하기',()=>{student='';launch()}],['별명 쓰기',()=>nick.focus()]]);
    return;
  }
  if(!validPlayer(key)){nick.focus();nameTip();return}
  student=key;nick.value=key;launch();
};
$('levelButton').onclick=()=>stage>0&&stage<20?modal('단계를 바꿀까?','새 단계를 시작하면 별이 풀밭으로 내려가요.',[['취소'],['단계 선택',openMenu]]):openMenu();

$('sound').onclick=()=>{
  sound=!sound;$('sound').setAttribute('aria-label',sound?'소리 끄기':'소리 켜기');
  $('sound').querySelector('use').setAttribute('href',sound?'#soundIcon':'#muteIcon');
  if(sound){audio();gate=performance.now()+720;tone(76)}
};
$('restart').onclick=()=>stage===0?reset():modal('처음부터 할까?','별이 다시 풀밭으로 내려가요.',[['취소'],['처음부터',()=>reset()]]);
$('help').onclick=()=>modal('별을 하늘로 보내 줘!', '<p>오선에 나온 음을 치면 별이 구름 위로 폴짝 뛰어올라요. 20번 맞히면 성공! 빠르고 정확하게 연주할수록 점수가 높아요.</p><p>🎹 화면 건반을 누르거나, 마이크를 켜고 피아노로 한 음씩 쳐 봐요. 화면 건반은 문제에 맞춰 옥타브가 바뀌어요.</p><p>뒤로 갈수록 시간이 짧아져요. 시간이 다 되면 그 자리에서 끝나요. 20문제를 다 맞히면 빠른 순서로 랭킹에 올라요. 8va는 한 옥타브 높게 쳐요.</p><p>위쪽 단계 별명을 누르면 단계를 바꿀 수 있어요.</p><p style="font-size:15px">마이크 소리는 기기에서만 분석하고 저장하지 않아요.</p><p style="font-size:13px"><a href="audio-credits.txt" target="_blank">Piano · Alexander Holm (CC BY 3.0)</a></p>');
$('again').onclick=()=>reset(true);$('scale').onclick=()=>{nick.value='';nameTip();openMenu()};
window.addEventListener('keydown',e=>{
  if(document.querySelector("dialog[open]")||!playing||board.open||e.repeat||e.metaKey||e.altKey||e.ctrlKey||dialog.open)return;
  const k='awsedftgyhujk'.indexOf(e.key.toLowerCase());if(k>=0&&playing)play(keyBase+k);
});
window.addEventListener('pagehide',stopMic);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopMic()});
new ResizeObserver(layout).observe(climb);
openMenu();
