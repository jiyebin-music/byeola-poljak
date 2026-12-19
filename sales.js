'use strict';
const Shop=(()=>{
 const day=86400000;
 const currency=n=>num(n)+'원';
 const planName=p=>p==='basic'?'일반':p==='premium'?'프리미엄':'기존 이용권';
 const fee=(p,prices)=>prices?.[p]?'월 '+currency(prices[p]):'요금 별도 안내';
 const dateText=t=>new Date(t+9*3600000).toISOString().slice(0,16).replace('T',' ');
 const text=t=>node('p',t);
 const tag=(t,c='')=>node('span',t,'tag '+c);
 const row=(...children)=>{const r=node('div','','adminBtns');r.append(...children);return r};
 const back=()=>button('선생님 공간',dashboard,'plainBtn');
 const refresh=()=>sales();
 const status=t=>{$('adminStatus').textContent=t};
 const open=(t,wide=true)=>{heading(t);manager.classList.toggle('business',wide)};
 const star=()=>Object.assign(new Image(),{src:'star.svg',alt:''});
 const due=s=>s.until?Date.parse(s.until+'T00:00:00+09:00')+day:Infinity;
 let ends=Infinity,clock;
 function render(){
   const {school:s,now}=academy;
   const bar=$('planBar');bar.replaceChildren();
   const locked=!s.playable,trial=s.plan==='basic'&&!locked;
   const cut=Math.min(due(s),trial?s.trialEnds:Infinity);
   clearTimeout(clock);ends=performance.now()+(cut-now);
   if(cut!==Infinity)clock=setTimeout(()=>syncPlan(true),Math.min(Math.max(0,cut-now+100),86400000));
   for(const id of ['jumpDoor','runDoor']){
     const el=$(id);el.disabled=locked;
     el.querySelector('em').textContent=locked?'체험 종료':(id==='jumpDoor'?'피아노 연주':'음악 이론')+' · 20문제';
   }
   document.querySelector('.homeIntro h2').textContent=locked?'게임 체험이 끝났어요':'오늘은 뭘 해 볼까?';
   bar.hidden=s.plan==='legacy';
   if(bar.hidden)return;
   const label=locked?(academy.classroom?'게임 이용은 선생님께 문의해 주세요.':'일반 구독 · 워크지는 계속 이용할 수 있어요'):trial?'게임 체험 '+Math.ceil((s.trialEnds-now)/day)+'일 남음':'프리미엄 · '+s.until+'까지';
   bar.append(node('span',label));
   if(!academy.classroom)bar.append(button(locked?'워크지 · 전환 문의':'워크지 받기',()=>$('teacherOpen').click(),'soft'));
 }
 function check(game){
   if(!academy?.school?.playable||!(academy.school.playable&game)||performance.now()>=ends){
     location.reload();return false;
   }
   return true;
 }
 async function syncPlan(force=false){
   if(!academy?.school)return;
   try{
     const found=await api('academy');
     if(!found.active||found.school.id!==academy.school.id||found.classroom!==academy.classroom||found.school.playable!==academy.school.playable||found.school.games!==academy.school.games){
       location.reload();return;
     }
     academy=found;render();
   }catch{if(force&&performance.now()>=ends)location.reload()}
 }
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncPlan()});
 window.addEventListener('pageshow',e=>{if(e.persisted)syncPlan()});
 function panel(view){
   if(academy.seller){
     const box=node('div','','sellerTools');
     box.append(node('b','판매자 전용'),row(button('구독 관리',()=>sales(view),'plainBtn'),button('판매 연습',()=>demo(0,view),'plainBtn'),button('워크지 관리',library,'plainBtn')));
     admin.append(box);return;
   }
   const s=academy.school;
   if(s.plan==='legacy')return;
   const box=node('div','','offerBox');
   box.append(tag(planName(s.plan)+' 구독',s.plan),node('b',s.until+'까지 이용'));
   if(s.plan==='basic')box.append(text(s.playable?'게임 체험은 '+dateText(s.trialEnds)+'까지예요.':'게임 체험이 끝났어요. 구독 기간 동안 워크지는 계속 받을 수 있어요.'));
   else box.append(text('워크지와 음악 게임을 함께 이용할 수 있어요.'));
   box.append(button('워크지 보관함 열기',library,'primary'));
   if(s.plan==='basic'){
     const prices=view.pricing;
     box.append(node('h3','게임도 계속 이용하고 싶으세요?'),
       text(prices?'일반 '+fee('basic',prices)+' · 프리미엄 '+fee('premium',prices)+' · 차액 '+currency(prices.premium-prices.basic):'추가 금액과 입금 방법은 판매자에게 문의해 주세요.'),
       text('전환하면 지금 구독의 종료일까지 게임을 이용해요. 학생과 기록은 그대로예요. 신청만으로 결제되지 않아요.'));
     if(s.requested)box.append(tag('전환 신청 접수됨','premium'),text('판매자가 확인하면 같은 계정에서 이용할 수 있어요.'));
     box.append(row(button(s.requested?'신청 취소':'프리미엄 전환 신청',async()=>{
       if(!confirm(s.requested?'신청을 취소할까요?':'판매자의 관리 화면에 전환 요청을 남길까요? 자동 결제되지 않아요.'))return;
       await adminAPI('request',{wanted:!s.requested});await boot();await dashboard();
     }),button('상태 확인',async()=>{await boot();await dashboard()},'plainBtn')));
   }
   admin.append(box);
 }
 function choose(fees,initial='basic'){
   const group=node('div','','planOptions');
   let selection=initial;
   function update(){[...group.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(selection===(i?'premium':'basic'))))}
   for(const p of ['basic','premium']){
     const b=node('button','','option '+p);
     b.append(node('b',planName(p)),node('span',fee(p,fees)),node('small',p==='basic'?'워크지 + 첫 14일 게임 체험':'워크지 + 구독 내내 게임'));
     b.onclick=()=>{selection=p;update()};group.append(b);
   }
   update();admin.append(group);return ()=>selection;
 }
 function pricingPage(pricing){
   open('월 구독료 설정',false);
   admin.append(text('판매자가 정한 두 금액을 원 단위로 입력하세요. 금액은 판매 화면과 학원 선생님 공간에 안내용으로 표시돼요.'));
   const basic=input('일반 월 구독료','금액 입력',pricing?.basic,'number');
   const premium=input('프리미엄 월 구독료','금액 입력',pricing?.premium,'number');
   const info=text('프리미엄은 일반보다 높은 금액으로 정하세요.');
   basic.oninput=premium.oninput=()=>{const delta=Number(premium.value)-Number(basic.value);info.textContent=basic.value&&delta>0?'월 차액 '+currency(delta):'일반보다 높은 금액을 입력하세요.'};
   admin.append(info,text('여기서 저장해도 결제되거나 자동으로 청구되지 않아요.'),button('요금 안내 저장',async()=>{
     await adminAPI('prices',{basic:Number(basic.value),premium:Number(premium.value)});await sales();status('월 구독료를 저장했어요.');
   },'primary'),button('취소',refresh,'plainBtn'));
 }
 function issue(view,school){
   open(school?'참여 코드 재발급':'새 학원 등록');
   admin.append(text('입금을 확인한 학원 이름을 적고 등급을 골라 주세요.'));
   const n=input('학원 이름','예) 별빛음악학원',school?.name);n.maxLength=40;
   const plan=choose(view.pricing,school?.plan==='premium'?'premium':'basic');
   admin.append(text('참여 코드는 발급 후 7일 동안 한 번만 쓸 수 있어요. 연결한 날부터 한 달이 시작돼요. 일반 구독의 게임 체험은 첫 연결부터 14일이에요.'));
   if(school)admin.append(text('재발급하면 이전 참여 코드는 쓸 수 없어요.'));
   admin.append(button('참여 코드 만들기',async()=>{
     if(!n.value.trim())throw Error('학원 이름을 확인해 주세요.');
     const chosen=plan();
     const r=await adminAPI('issue',{name:n.value,plan:chosen,games:3,id:school?.id});
     showInvite(r,chosen,n.value);
   },'primary'),button('취소',refresh,'plainBtn'));
 }
 function edit(a){
   open('이용 설정',false);
   const n=input('학원 이름','학원 이름',a.name);n.maxLength=40;
   const lab=node('label','게임 종류'),sel=node('select','');
   for(const i of [3,1,2])sel.add(new Option(gameNames[i],i));sel.value=a.games;lab.append(sel);admin.append(lab);
   const until=a.joined||a.plan==='legacy'?input('구독 종료일 · 한국 시간','',a.until,'date'):null;
   admin.append(text('게임 체험은 최초 등록 후 한 번만 제공돼요. 이용 설정에서 날짜를 변경해도 체험 기간은 늘어나지 않아요.'));
   admin.append(button('설정 저장',async()=>{
     await adminAPI('edit',{id:a.id,name:n.value,until:until?.value,games:Number(sel.value)});await sales();
   },'primary'),button('취소',refresh,'plainBtn'));
 }
 function confirmPlan(view,a,up){
   open(up?'프리미엄 전환':'한 달 연장',false);
   admin.append(node('h3',a.name),text(up?'지금부터 '+a.until+'까지 게임을 계속 이용해요. 다음 구독일은 그대로예요.':'연장 후 '+a.nextUntil+'까지 이용해요. 일반 구독을 연장해도 체험은 반복되지 않아요.'));
   const chosen=up?()=>'premium':a.expired?choose(view.pricing,a.plan):()=>a.plan;
   if(up){
     const f=view.pricing;
     admin.append(text(f?'안내한 월 차액은 '+currency(f.premium-f.basic)+'이에요.':'추가 금액은 판매자가 구매 학원과 따로 정해 주세요.'));
   }else if(!a.expired)admin.append(text(planName(a.plan)+' · '+fee(a.plan,view.pricing)));
   admin.append(text('실제 입금은 따로 확인하세요. 이 버튼은 이용 권한만 바꿔요.'));
   admin.append(button(up?'추가 입금 확인 · 전환':'입금 확인 · 한 달 연장',async()=>{
     await adminAPI(up?'upgrade':'renew',{id:a.id,plan:chosen(),from:a.plan,expected:a.until,next:a.nextUntil});
     await sales();status('저장했어요. 새 코드 없이 기존 계정에서 새로고침하면 돼요.');
   },'primary'),button('취소',refresh,'plainBtn'));
 }
 function state(a,now){
   if(!a.enabled)return '이용 중지';
   if(!a.joined)return a.deadline<now?'코드 만료':'등록 대기';
   if(a.expired)return '구독 만료';
   if(a.plan==='basic')return a.trialEnds>now?'체험 '+Math.ceil((a.trialEnds-now)/day)+'일 남음':'체험 종료';
   return '사용 중';
 }
 function schoolCard(a,view){
   const card=node('section','','academyItem');
   const head=node('div','','accountHead');head.append(node('b',a.name),tag(planName(a.plan),a.plan),tag(state(a,view.now)));
   if(a.requestedAt)head.append(tag('전환 요청','wanted'));
   const actions=row();
   card.append(head,text(a.joined?(a.until?'구독 '+a.until+'까지':'기간 제한 없음')+(a.plan==='basic'&&a.trialEnds?' · 체험 종료 '+dateText(a.trialEnds):''):'참여 코드 기한 '+dateText(a.deadline)));
   if(a.joined&&a.enabled&&a.plan!=='legacy'){
     if(a.plan==='basic'&&!a.expired)actions.append(button('프리미엄 전환',()=>confirmPlan(view,a,true)));
     actions.append(button('한 달 연장',()=>confirmPlan(view,a,false),'plainBtn'));
   }
   if(a.joined&&a.enabled&&!a.expired)actions.append(button('로그인 재설정',async()=>{
    if(!confirm(a.name+' 원장님 본인을 확인했나요? 코드를 사용하면 기존 선생님 로그인과 관리 비밀번호가 초기화돼요.'))return;
    showInvite(await adminAPI('reissue',{id:a.id}),'reset',a.name);
   },'plainBtn'));
   if(!a.joined)actions.append(button('코드 재발급',()=>issue(view,a)));
   actions.append(button('이용 설정',()=>edit(a),'plainBtn'),button(a.enabled?'이용 중지':'이용 재개',async()=>{
     if(!confirm(a.name+(a.enabled?'의 이용을 중지할까요? 워크지와 게임을 모두 잠그고 기록은 보존해요.':'의 이용을 재개할까요?')))return;
     await adminAPI('switch',{id:a.id,enable:!a.enabled});await sales();
   },a.enabled?'hot':'soft'));
   card.append(actions);return card;
 }
 async function sales(data){
   const view=data||await adminAPI('manage');
   if(!manager.open)return;
   open('월 구독 관리');
   const {list,pricing}=view;
   const pending=list.filter(a=>a.requestedAt).length;
   const counts=node('section','','sellerHero');
   const c=node('div','');
   c.append(node('strong','등록한 학원 '+list.filter(a=>a.joined).length+'곳 · 전환 요청 '+pending+'건'),text(pricing?'일반 '+fee('basic',pricing)+' · 프리미엄 '+fee('premium',pricing):'구독료를 정하면 학원에 월 요금을 안내할 수 있어요.'));
   counts.append(c,star());
   admin.append(counts,button('＋ 새 학원 참여 코드 만들기',()=>issue(view),'primary'),row(button('판매 연습',()=>demo(0,view)),button('월 구독료 설정',()=>pricingPage(pricing),'plainBtn'),button('워크지 관리',library,'plainBtn')));
   admin.append(text('판매자가 입금을 확인하고 이용을 열어 주는 방식이에요. 신청과 결제가 자동으로 이어지지 않아요.'));
   if(!list.length){
     const box=node('div','','emptyShop');
     box.append(node('b','첫 학원을 등록할 준비가 됐어요.'),text('워크지를 올리고 구독료를 설정해 보세요. 학원당 참여 코드는 처음 한 번만 전달하면 돼요.'));
     admin.append(box);
   }else{
     const search=input('학원 찾기','학원 이름을 입력하세요.');
     const filter=node('select','');filter.setAttribute('aria-label','학원 상태');
     ['전체 학원','전환 요청','체험 중','체험 종료','7일 안에 만료','구독 만료','등록 대기'].forEach((l,i)=>filter.add(new Option(l,i)));
     const group=node('div','','shopList');admin.append(filter,group);
     function paint(){
       const now=view.now;
       const match=list.filter(a=>a.name.includes(search.value.trim())&&[
         true,!!a.requestedAt,state(a,now).endsWith('일 남음'),state(a,now)==='체험 종료',a.enabled&&a.joined&&!a.expired&&due(a)-now<=7*day,a.expired,!a.joined
       ][Number(filter.value)]).sort((a,b)=>(b.requestedAt||0)-(a.requestedAt||0));
       group.replaceChildren(...match.map(a=>schoolCard(a,view)));
       if(!match.length)group.append(text('조건에 맞는 학원이 없어요.'));
     }
     filter.onchange=search.oninput=paint;paint();
   }
   admin.append(row(back(),button('새로고침',refresh,'plainBtn')));
 }
 async function download(f){
   const response=await fetch('/api/academy',{method:'POST',headers:{'Content-Type':'application/json','X-School':academy.school.id},body:JSON.stringify({action:'download',id:f.id,pin:teacherPin})});
   if(!response.ok)throw Error((await response.json()).error);
   const src=URL.createObjectURL(await response.blob()),a=document.createElement('a');
   a.href=src;a.download=f.title.replace(/[\\/:*?"<>|]/g,'-')+'.pdf';
   document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(src),60000);
 }
 async function library(){
   const {rows}=await adminAPI('library');
   if(!manager.open)return;
   const seller=academy.seller;
   open(seller?'워크지 관리':'워크지 보관함');
   if(seller){
     admin.append(text('종이 워크지를 직접 전달할 때는 QR만 인쇄해도 돼요. PDF를 함께 제공하려면 여기에 올리고 구독자에게 공개하세요.'));
     const title=input('워크지 이름','예) 1월호 · 오선과 음표');title.maxLength=60;
     const pdf=input('PDF 선택 · 12MB까지','','','file');pdf.accept='.pdf,application/pdf';
     pdf.onchange=()=>{if(pdf.files[0]&&!title.value)title.value=pdf.files[0].name.replace(/\.pdf$/i,'').slice(0,60)};
     admin.append(button('비공개로 올리기',async()=>{
       const file=pdf.files[0];if(!title.value.trim()||!file||file.size>12*1024*1024)throw Error('제목과 12MB 이하의 PDF를 확인해 주세요.');
       const data=new FormData();data.append('pdf',file);data.append('pin',teacherPin);data.append('title',title.value);
       status('파일을 올리고 있어요.');
       const r=await fetch('/api/academy',{method:'POST',headers:{'X-School':academy.school.id},body:data});
       if(!r.ok)throw Error((await r.json().catch(()=>({}))).error||'파일을 올리지 못했어요.');
       await library();status('비공개 저장 완료. 파일을 확인한 뒤 공개하세요.');
     },'primary'));
     admin.append(text('전체 구독자 또는 프리미엄 선생님에게만 공개할 수 있어요. 지난 호는 직접 비공개로 바꿔 주세요. 이미 받은 PDF는 회수되지 않아요.'));
   }else admin.append(text('원하는 워크지를 내려받아 수업 전에 인쇄해 주세요. 구독 기간 동안 판매자가 공개한 자료가 보여요.'));
   if(!rows.length)admin.append(node('div',seller?'아직 올린 워크지가 없어요.':'아직 공개된 워크지가 없어요.','emptyShop'));
   for(const f of rows){
     const item=node('div','','academyItem'),head=node('div','','accountHead');
     head.append(node('b',f.title));
     if(seller)head.append(tag(['비공개','일반 · 프리미엄','프리미엄 전용'][f.visible],f.visible?'basic':''));
     const actions=row(button('PDF 내려받기',()=>download(f)));
     if(seller)['비공개','전체 구독자','프리미엄 전용'].forEach((label,visible)=>{
       if(f.visible!==visible)actions.append(button(label,async()=>{
        if(!confirm(f.title+' 자료의 공개 범위를 ‘'+label+'’으로 바꿀까요?'))return;
        await adminAPI('visibility',{id:f.id,visible});await library();
       },'plainBtn'));
     });
     item.append(head,actions);admin.append(item);
   }
   if(seller){
     const qr=node('a','워크지에 넣을 공통 QR 저장','plainBtn');qr.href=makeQR();qr.download='리틀뮤직마스터_QR.png';
     admin.append(row(qr,button('워크지 예시 보기',sample,'plainBtn'),button('구독 관리',refresh,'plainBtn')));
   }else admin.append(back());
 }
 function sample(){
   open('워크지 예시');
   admin.append(text('종이에 먼저 풀고, 선생님이 등록한 기기로 QR을 찍어 게임에서 복습해요. 종이 답은 선생님이 채점하고 게임 점수만 자동으로 저장돼요.'));
   const sheet=node('article','','printSample');
   const top=node('div','','paperTitle');
   const words=node('div','');
   words.append(node('small','리틀 뮤직 마스터  ·  기초 01'),node('h3','음악 기호를 찾아라!'));
   top.append(words,star());
   const spaces=node('div','','paperName');spaces.append(node('span','이름'),node('span','날짜'));
   sheet.append(top,spaces,node('div','알맞은 그림에 동그라미를 그려요.','paperTask'));
   const choices=[
     ['4분음표를 찾아요.',['half','quarter','whole']],
     ['높은음자리표를 찾아요.',['treble','bass','quarterRest']],
     ['곡이 끝날 때 쓰는 기호를 찾아요.',['fermata','repeat','final']]
   ];
   choices.forEach(([title,keys],i)=>{
     const line=node('div','','paperPrompt');line.append(node('span',String(i+1)),node('div',title));
     const figures=node('div','','paperChoices');
     for(const k of keys){
       const cell=node('div','','paperCell '+k);
       cell.innerHTML=glyphs[k];
       cell.setAttribute('role','img');cell.setAttribute('aria-label',symbolsKo[k]);figures.append(cell);
     }
     sheet.append(line,figures);
   });
   const foot=node('div','','paperQR'),qr=Object.assign(new Image(),{src:makeQR(),alt:'게임 접속 QR'});
   const msg=node('div','');msg.append(node('strong','다 풀었다면 별과 함께 달려요!'),node('div','선생님과 QR을 찍고 ‘별아, 달려!’에서 기초 단계를 골라요.'));
   foot.append(qr,msg);sheet.append(foot);admin.append(sheet);
   admin.append(text('선생님용 정답은 순서대로 가운데, 왼쪽, 오른쪽이에요. 이 예시는 판매자에게만 보여요. 인쇄물에는 문제와 공통 QR만 나와요.'));
   admin.append(button('한 장 인쇄하기',async()=>{await qr.decode();await document.fonts.ready;window.print()},'primary'),row(button('판매 연습',async()=>demo(0,await adminAPI('manage')),'plainBtn'),button('워크지 관리',library,'plainBtn'),button('구독 관리',refresh,'plainBtn')));
 }
 function demo(step,view){
   open('판매 연습');
   const titles=['등록','14일 체험','체험 종료','입금 확인','전환 완료'];
   const titlesLong=['학원에 참여 코드를 한 번 보내요','등록한 순간부터 14일간 게임을 열어요','체험이 끝나도 워크지는 계속 받아요','추가 입금을 확인하고 등급을 바꿔요','같은 계정에서 게임이 다시 열려요'];
   const guidance=[
     '일반 구독료를 받은 뒤 학원 이름과 등급을 입력해요. 처음부터 프리미엄을 선택한 학원은 바로 프리미엄으로 등록하세요.',
     '첫 등록부터 한 달 동안 워크지를 받아요. 게임은 첫 등록 후 14일 동안 체험할 수 있어요. 매달 갱신해도 체험이 다시 시작되지는 않아요.',
     '구독 기간이 남아 있으면 워크지를 계속 받을 수 있어요. 학원 선생님이 전환을 신청하면 판매자 화면에 요청이 표시돼요.',
     '판매자에게 요청이 보이면 추가 금액을 안내하고 따로 입금을 확인하세요. 같은 학원을 프리미엄으로 바꾸면 기존 종료일까지 게임이 열려요.',
     '학원이 기존 주소나 워크지 QR로 접속하면 두 게임과 지난 기록을 다시 볼 수 있어요. 다음 달 구독료를 받으면 한 달 연장을 눌러 주세요.'
   ];
   const seller=step===0||step===3;
   const steps=node('div','','demoSteps');
   titles.forEach((l,i)=>{const b=button(l,()=>demo(i,view),'demoStep');b.setAttribute('aria-pressed',String(i===step));steps.append(b)});
   admin.append(steps);
   const example=node('section','','example');
   const ribbon=node('div','','exampleTop');
   ribbon.append(tag(seller?'판매자 화면':'구매 학원 화면',seller?'premium':'basic'),node('span','예시 · 달빛음악학원'));
   example.append(ribbon,node('h3',titlesLong[step]));
   const mock=node('div','','mock');
   if(step===0){
     mock.append(node('b','일반 월 구독'),text('달빛음악학원 · moon@example.com'),tag('워크지 1개월','basic'),tag('첫 게임 체험 14일','premium'));
   }else if(step===3){
     mock.append(tag('전환 요청 1건','wanted'),node('b','달빛음악학원 · 일반'),text(view.pricing?'추가 금액 '+currency(view.pricing.premium-view.pricing.basic)+' · 기존 종료일 유지':'추가 금액은 판매자가 정해요. 구독 종료일은 유지돼요.'));
   }else{
     mock.classList.add('miniBuyer');
     const s=node('div','','exampleGames');
     for(const [pic,l] of [['sheet','워크지 PDF'],['hop','별아, 폴짝!'],['race','별아, 달려!']]){
       const cell=node('div','','miniItem '+pic);
       if(pic==='sheet')cell.append(node('div','♪','sheetIcon'));else cell.append(star());
       const disabled=step===2&&pic!=='sheet';
       if(disabled)cell.classList.add('disabled');
       cell.append(node('b',l),node('small',pic==='sheet'?'다운로드 가능':disabled?'체험 종료':step===1?'14일 체험':'이용 가능'));
       s.append(cell);
     }
     mock.append(tag(step===4?'프리미엄 구독':'일반 구독',step===4?'premium':'basic'),s);
   }
   example.append(mock,text(guidance[step]));
   const nextLabels=['참여 코드 전달해 보기','14일 뒤 보기','프리미엄 신청해 보기','입금 확인 후 전환해 보기','처음부터 다시 보기'];
   example.append(button(nextLabels[step],()=>demo((step+1)%titles.length,view),'primary'));admin.append(example);
   admin.append(text('연습 전용이에요. 실제 코드 발급, 계정 변경, 결제는 일어나지 않아요.'),row(button('실제 구독 관리 열기',refresh),button('워크지 예시 보기',sample,'plainBtn')));
 }
 return {render,check,panel,sales,demo,sample,syncPlan};
})();