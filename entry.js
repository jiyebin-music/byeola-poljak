'use strict';
(()=>{
const $=x=>document.getElementById(x),form=document.querySelector('form'),status=$('status');
let mode,registration;
function show(next,details){
 mode=next;registration=details;
 $('first').setAttribute('aria-pressed',String(['check','join'].includes(next)));
 $('again').setAttribute('aria-pressed',String(next==='login'));
 status.textContent='';$('pwd').value=$('twice').value='';
 $('c').hidden=next!=='check';
 const join=next==='join',user=join&&details.plan!=='classroom';
 $('u').hidden=!(user||next==='login');$('p').hidden=$('u').hidden&&next!=='owner';$('q').hidden=!user;
 $('owner').hidden=next==='owner';
 $('pwd').autocomplete=user?'new-password':'current-password';
 $('pwd').placeholder=user?'새 비밀번호 10자 이상':next==='owner'?'운영자 전용 암호':'비밀번호를 입력하세요';
 $('p').querySelector('span').textContent=user?'새 비밀번호':next==='owner'?'운영자 암호':'비밀번호';
 const [title,intro,button]=join?[details.name,({reset:'새 로그인 정보를 정하면 이전 선생님 로그인과 관리용 비밀번호가 초기화돼요. 이용 기간과 기록은 그대로예요.',classroom:'이 기기에서 90일 동안 게임과 학원 랭킹을 열어요. 연결 해제나 이용 종료 시 접근이 중단돼요.',basic:'등록일부터 일반 구독 한 달과 첫 게임 체험 14일이 시작돼요. 자동 결제는 없어요.',premium:'등록일부터 프리미엄 한 달이 시작돼요. 게임과 워크지를 이용할 수 있어요. 자동 결제는 없어요.',legacy:'앞으로 사용할 로그인 정보를 정해 주세요.'})[details.plan],user?'등록하고 시작하기':'수업용으로 연결하기']:({check:['처음 오셨나요?','선생님이 받은 코드로 학원이나 수업용 기기를 등록해요.','참여 코드 확인'],login:['다시 만났네요!','처음 등록할 때 만든 학원 계정으로 들어오세요.','우리 학원 들어가기'],owner:['운영자 전용','학원 발급과 구독 관리를 위한 공간이에요.','운영자 입장']})[next];
 document.querySelector('h2').textContent=title;$('guide').textContent=intro;$('go').textContent=button;
}
$('first').onclick=()=>show('check');$('again').onclick=()=>show('login');$('owner').onclick=()=>show('owner');
$('help').onclick=$('privacy').onclick=()=>document.querySelector('dialog').showModal();
$('close').onclick=()=>document.querySelector('dialog').close();
form.onsubmit=async e=>{
 e.preventDefault();
 if(mode==='join'&&$('pwd').value!==$('twice').value){status.textContent='비밀번호가 서로 달라요.';return}
 if(mode==='check'&&$('code').value.trim().length<16){status.textContent='코드 16자리를 모두 입력해 주세요.';return}
 const before=mode;
 $('go').disabled=true;status.textContent='확인 중이에요.';
 try{
   const r=await fetch('/api/session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:mode,code:$('code').value,login:$('login').value,password:$('pwd').value})});
   const info=await r.json();if(!r.ok)throw Error(info.error);
   if(before==='check'){if(mode===before)show('join',info)}
   else location.replace('app.html');
 }catch(e){status.textContent=e.message||'연결을 확인하고 다시 시도해 주세요.'}
 finally{$('go').disabled=false}
};
show('check');
})();
