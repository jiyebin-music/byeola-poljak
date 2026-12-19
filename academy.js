'use strict';
let academy, teacherPin='',menuStudent='',booted=false;
const admin=$('admin'), manager=$('schoolModal');

let shopPath=new URL(location.href).searchParams.get('shop');
const gameNames=['','별아, 폴짝!','별아, 달려!','두 게임 모두'];

async function api(path,data){
 const headers={};
 if(academy?.school)headers['X-School']=academy.school.id;
 if(data)headers['Content-Type']='application/json';
 const r=await fetch('/api/'+path,{cache:'no-store',headers,...(data?{method:'POST',body:JSON.stringify(data)}:{})});
 const body=await r.json();
 if(!r.ok)throw new Error(body.error||'연결을 확인해 주세요.');
 return body;
}
function showPage(id){
 for(const view of ['pianoGame','foyer','dashMenu','race'])$(view).hidden=view!==id;
 window.scrollTo(0,0);
 if(id==='foyer'||id==='dashMenu')requestAnimationFrame(paintCovers);
}
function goHome(){
 if(!$('pianoGame').hidden){menuStudent=nick.value;openMenu()}
 if(!$('dashMenu').hidden)menuStudent=$('dashName').value;
 showPage('foyer');
}
document.querySelectorAll('.toLobby').forEach(b=>b.onclick=goHome);
$('jumpDoor').onclick=()=>{
 if(!Shop.check(1))return;
 showPage('pianoGame');nick.value=menuStudent;
 if(!booted){initRanks();booted=true}else sync();
 nameTip();requestAnimationFrame(layout);
};
$('runDoor').onclick=()=>{if(!Shop.check(2))return;showPage('dashMenu');$('dashName').value=menuStudent;Dash.setup()};
function button(text,fn,cls='soft'){
 const b=node('button',text,cls);
 b.onclick=async()=>{
   if(b.disabled)return;
   b.disabled=true;
   try{await fn()}catch(e){const target=manager.open?$('adminStatus'):$('welcome').querySelector('p');if(target){target.textContent=e.message;target.scrollIntoView({block:'nearest'})}}
   finally{b.disabled=false}
 };
 return b;
}
function input(label,placeholder,value='',type='text'){
 const field=node('label',label),control=node('input','');
 control.type=type;control.placeholder=placeholder;control.value=value||'';control.autocomplete='off';
 if(type==='password'){control.inputMode='numeric';control.maxLength=6}
 field.append(control);admin.append(field);return control;
}
function message(title,text,...elements){
 $('welcome').hidden=false;$('lobbyContent').hidden=true;
 $('welcome').replaceChildren(Object.assign(document.createElement('img'),{src:'star.svg',width:80,alt:''}),node('h2',title),node('p',text),...elements);
}
function logoutLink(){
 return button('로그아웃',async()=>{
   if(!confirm(academy.classroom?'로그아웃하면 수업용 코드를 다시 받아야 해요. 계속할까요?':'로그아웃할까요?'))return;
   await api('session',{action:'logout'});location.replace('./');
 },'plainBtn');
}
function renderSchool(){
 if(!academy.active||!academy.school){location.replace('./');return}
 if(academy.classroom&&$('teacherOpen')){
   const quit=logoutLink();quit.className='plainBtn';$('teacherOpen').replaceWith(quit);
 }
 $('welcome').hidden=true;$('lobbyContent').hidden=false;
 document.querySelectorAll('.schoolTag').forEach(e=>e.textContent=academy.school.name);
 $('jumpDoor').hidden=!(academy.school.games&1);$('runDoor').hidden=!(academy.school.games&2);
 Shop.render();
 document.title=academy.school.name+' · 리틀 뮤직 마스터';requestAnimationFrame(paintCovers);
}
async function boot(){
 try{
   const found=await api('academy');
   if(academy?.school&&academy.school.id!==found.school?.id){location.reload();return}
   academy=found;renderSchool();
   if(shopPath&&found.seller&&!manager.open)$('teacherOpen').click();
   if(!found.seller)shopPath=null;
 }
 catch{message('학원을 불러오지 못했어요','연결을 확인하고 다시 시도해 주세요.',button('다시 연결',boot,'primary'))}
}
function adminAPI(action,data={}){return api('academy',{action,pin:teacherPin,...data})}
function heading(text){
 manager.classList.remove('business');$('manageTitle').textContent=text;admin.replaceChildren();$('adminStatus').textContent='';manager.scrollTop=0;
}
$('schoolClose').onclick=()=>manager.close();
manager.onclose=()=>{teacherPin='';shopPath=null;admin.replaceChildren(); if(location.search.includes('shop='))history.replaceState(null,'',location.pathname)};
$('teacherOpen').onclick=()=>{
 heading('선생님 공간');manager.showModal();
 if(academy.school.pin){
   const pass=input('선생님 비밀번호','숫자 6자리','','password');
   const enter=button('들어가기',async()=>{teacherPin=pass.value;await dashboard()},'primary');admin.append(enter);pass.onkeydown=e=>{if(e.key==='Enter')enter.click()};pass.focus();
 }else dashboard().catch(e=>$('adminStatus').textContent=e.message);
};
async function dashboard(){
 const view=await adminAPI('manage');
 const {devices}=view;
 if(!manager.open)return;
 if(academy.seller&&shopPath){const place=shopPath;shopPath=null;return place==='demo'?Shop.demo(0,view):place==='sample'?Shop.sample():Shop.sales(view)}
 heading('선생님 공간');
 Shop.panel(view);
 if(academy.seller)admin.append(button('이전 수업 기록 가져오기',restorePage,'plainBtn'));
 const name=input('우리 학원 이름','예) 한음음악학원',academy.school.name);name.maxLength=40;
 if(academy.school.plan==='legacy')admin.append(node('p',gameNames[academy.school.games]+' · '+(academy.school.until?academy.school.until+'까지':'기간 제한 없음')));
 const actions=node('div','','adminBtns');admin.append(actions);
 actions.append(button('학원명 저장',async()=>{await adminAPI('rename',{name:name.value});await boot();await dashboard();$('adminStatus').textContent='저장했어요.'}),
 button(academy.school.pin?'비밀번호 바꾸기':'비밀번호 설정',setPassword,'plainBtn'),button('수업 기록 내려받기',report,'plainBtn'));
 if(!academy.school.pin)admin.append(node('p','학생에게 기기를 건네기 전에 선생님 공간에 비밀번호를 설정해 주세요.'));
 actions.append(button('수업용 기기 · 워크지 QR',()=>devicePage(devices)));
 admin.append(node('p','랭킹은 우리 학원 안에서만 보여요. 이번 달 기록은 매월 1일 한국 시간 기준으로 새로 시작해요.'));
 admin.append(logoutLink());
}
function setPassword(){
 heading('선생님 비밀번호');
 const p=input('새 비밀번호','숫자 6자리','','password'),q=input('비밀번호 확인','같은 번호를 한 번 더','','password');
 admin.append(node('p','비밀번호를 잊지 않도록 별도로 보관해 주세요. 5회 틀리면 5분간 잠겨요.'),button('저장',async()=>{
 if(p.value!==q.value||!/^\d{6}$/.test(p.value))throw Error('같은 숫자 6자리를 입력해 주세요.');
 await adminAPI('password',{name:academy.school.name,next:p.value});teacherPin=p.value;academy.school.pin=true;await dashboard();
 },'primary'),button('취소',dashboard));
}
function restorePage(){
 heading('이전 수업 기록 가져오기');
 admin.append(node('p','운영자 학원에 기존 폴짝 완주 기록을 불러와요. 이미 가져온 기록은 건너뛰어요.'));
 const f=input('수업기록_이전용.json 선택','','','file');f.accept='.json';
 admin.append(button('기록 가져오기',async()=>{
  if(!f.files[0]||f.files[0].size>30000)throw Error('이전용 파일을 선택해 주세요.');
  const {name,rounds}=JSON.parse(await f.files[0].text());
  if(!confirm(name+'의 완주 기록 '+rounds.length+'건을 내 학원에 복원할까요?'))return;
  const r=await adminAPI('import',{name,rounds});await boot();await dashboard();$('adminStatus').textContent=r.added+'건 추가했어요. 중복 기록은 제외했어요.';
 },'primary'),button('돌아가기',dashboard));
}
function showInvite(result,plan='classroom',name=''){
 if(!manager.open)return;
 heading(plan==='reset'?'로그인 재설정 코드':'참여 코드가 준비됐어요');
 const code=result.token.match(/.{4}/g).join('-');
 const note=({basic:'등록일부터 일반 구독 한 달과 게임 체험 14일이 시작돼요.',premium:'등록일부터 프리미엄 한 달 동안 게임과 워크지를 이용해요.',classroom:'학생용 기기 한 대에서만 사용해 주세요. 선생님 메뉴는 열리지 않아요.',reset:'선생님 로그인 정보를 다시 정해 주세요. 학원 이용 기간과 기록은 유지돼요.'})[plan]||'학원 등록용입니다.';
 const msg=(name?name+' 선생님, ':'')+'리틀 뮤직 마스터입니다.\n'+new URL('./',location.href).href+'\n참여 코드  '+code+'\n7일 안에 한 번만 사용할 수 있어요.\n'+note;
 const field=input('개별 전달용 · 한 번만 표시돼요','',code);field.readOnly=true;
 admin.append(node('p',note),node('p','주소와 코드는 받으실 분에게만 보내 주세요. 게시판이나 단체 채팅방에 올리지 마세요.'),button('주소와 코드 함께 복사',async()=>{
 try{await navigator.clipboard.writeText(msg);$('adminStatus').textContent='안내문을 복사했어요.'}
 catch{const area=node('textarea',msg);area.readOnly=true;area.rows=7;area.style.width='100%';admin.append(area);area.select()}
 },'primary'),button('관리 화면',plan==='classroom'?dashboard:()=>Shop.sales(),'plainBtn'));
}
function devicePage(devices){
 heading('수업용 기기 · 워크지 QR');
 const qr=node('div','','pairBox'),pic=new Image();pic.alt='게임 접속 QR';pic.src=makeQR();
 const desc=node('div',''),save=node('a','워크지용 QR 저장');save.href=pic.src;save.download='리틀뮤직마스터_QR.png';
 desc.append(node('b','공통 게임 입구'),node('p','로그인하거나 수업용 코드를 입력한 기기에서 열 수 있어요.'),save);qr.append(pic,desc);admin.append(qr);
 admin.append(node('p','워크지에는 이 QR만 인쇄해 주세요. 학원 참여 코드와 선생님 비밀번호는 따로 보관해요.'),node('h3','수업용 기기 '+devices.length+'개','deviceInfo'));
 admin.append(node('p','태블릿이나 다른 기기를 연결하면 게임과 우리 학원 랭킹만 볼 수 있어요. 관리 메뉴는 열 수 없어요.'));
 for(const d of devices){
   const row=node('div','','split adminBlock');
   row.append(node('b',d.label+' · '+(d.joined?'연결됨':d.deadline<Date.now()?'초대 만료':'연결 대기')),button(d.joined?'연결 끊기':'초대 취소',async()=>{
     if(!confirm(d.label+' 기기의 수업용 연결이나 초대를 취소할까요? 학생 기록은 남아요.'))return;
     await adminAPI('unpair',{id:d.id});await dashboard();
   },'hot'));admin.append(row);
 }
 const label=input('기기 이름','예) 제1연습실 태블릿');
 label.maxLength=40;
 admin.append(node('p','7일 안에 한 번만 등록할 수 있어요. 연결은 최대 90일간 유지돼요.'),button('수업용 코드 만들기',async()=>{
    showInvite(await adminAPI('pair',{label:label.value}));
 },'primary'),button('돌아가기',dashboard));
}
async function report(){
 const {jump,run}=await adminAPI('report');
 const header=['일시(한국)','이름','게임','단계','점수','오답','총 응답(초)','최고 콤보','속도'];
 const time=t=>new Date(t+32400000).toISOString().slice(0,19).replace('T',' ');
 const records=[...jump.map(r=>[time(r.date),r.student,'별아 폴짝',levels[r.level].name,r.points,r.wrong,(r.ms/1000).toFixed(3),r.timed?r.combo:'',r.timed?'시간제한':'이전 기록']),...run.map(r=>[time(r.date),r.student,'별아 달려',runnerNames[r.level],r.points,20-r.correct,'',r.combo,[.75,1,1.3][r.speed]])];
 const clean=v=>'"'+String(v).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"';
 const csv=[header,...records.sort((a,b)=>b[0].localeCompare(a[0]))].map(row=>row.map(clean).join(',')).join('\r\n');
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));a.download='음악게임_수업기록.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
}
boot();
