// Project the track and runner from one normalized lane coordinate system.
const sprite=new Image();sprite.src='star.svg';
function trackPaint(canvas,t,lane=1,mode=0,tilt=0){
 const ctx=canvas.getContext('2d'),w=canvas.clientWidth,h=canvas.clientHeight;
 if(!w||!h)return;
 const d=Math.min(2,devicePixelRatio||1);
 if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)}
 ctx.setTransform(d,0,0,d,0,0);
 const hero=mode!==0,small=mode===1,sy=Math.min(w,h),horizon=h*(small?.40:mode===2?.48:.26);
 function poly(ps,c){ctx.beginPath();ps.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=c;ctx.fill()}
 function oval(x,y,rx,ry,c){ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=c;ctx.fill()}
 function line(x,y,a,b,c,z){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.lineWidth=z;ctx.strokeStyle=c;ctx.stroke()}
 function grad(y,Y,...colors){let g=ctx.createLinearGradient(0,y,0,Y);colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));return g}
 ctx.fillStyle=grad(0,horizon,'#53beff','#a9edff','#fff2b6');ctx.fillRect(0,0,w,h);
 const sunx=w*.81,suny=horizon*.42;
 oval(sunx,suny,.127*sy,.127*sy,'#fff7a843');oval(sunx,suny,.088*sy,.088*sy,'#fff5a5');oval(sunx,suny,.071*sy,.071*sy,'#ffdf63');
 for(let i=0;i<7;i++){
  const x=((i*.235+1.01+t*.005)%1.22-.08)*w,y=horizon*(.16+.19*(i%4)),sz=(.025+.009*(i%3))*sy;
  for(const [a,b,r] of [[0,0,1],[-1,.32,.67],[1,.27,.75],[1.71,.55,.5]])oval(x+a*sz,y+b*sz,r*sz,r*sz,'#fffffa');
  oval(x+sz*.15,y+sz*.68,2.2*sz,sz*.44,'#fffffa');
 }
 ctx.fillStyle='#87d85c';ctx.fillRect(0,horizon,w,h);
 for(let i=0;i<12;i++)oval(i*w*.105,horizon+h*.013,w*.14,sy*(.08+.055*Math.sin(i*4.1)),i%2?'#66caae':'#82d99c');
 for(let i=0;i<37;i++){
  const x=w*(i/36),r=sy*(.019+.015*(1+Math.cos(i*3.67)));
  oval(x,horizon,r,r*1.34,i%2?'#40ad87':'#4eba78');
 }
 const near=Math.min(w*1.06,h*1.45),far=near*(hero?.39:.63);
 const pw=p=>far+(near-far)*p;
 const px=(k,p)=>w/2+(k-1)*pw(p)/3, py=p=>horizon+(h-horizon)*p;
 for(const side of [-1,1]){
   const x1=w/2+side*far*.49,x2=w/2+side*w*.53, y1=horizon-.007*h,y2=horizon-.1*h;
   line(x1,y1,x2,y2,'#594781',2);
   for(let i=0;i<10;i++){
    const x=x1+(x2-x1)*i*.1,y=y1+(y2-y1)*i*.1;
    poly([[x,y],[x+(x2-x1)*.095,y+(y2-y1)*.1],[x+(x2-x1)*.05,y+h*.038]],['#ff7c78','#ffd545','#f8fbff','#7b73e6'][i%4]);
   }
 }
 for(let i=0;i<3;i++)poly([[px(i-.5,0),py(0)],[px(i+.5,0),py(0)],[px(i+.5,1),h],[px(i-.5,1),h]],grad(horizon,h,...(i===1?['#ffae77','#fa7954','#ef6148']:['#ff9767','#ee684d','#da4e46'])));
 if(!hero)poly([[px(lane-.5,0),py(0)],[px(lane+.5,0),py(0)],[px(lane+.5,1),h],[px(lane-.5,1),h]],'#ffdc6c45');
 for(let i=0;i<4;i++){
   const k=i-.5,b=(i===0||i===3?.021:.011);
   poly([[px(k-b,0),py(0)],[px(k+b,0),py(0)],[px(k+2*b,1),h],[px(k-2*b,1),h]],'#fff2d9');
 }
 for(let i=0;i<15;i++){
   const p=((t*.26+i/15)%1)**2, pp=Math.min(1,p+.004+p*.012);
   for(const s of [-1,1]){
     line(px(1+s*1.59,p),py(p),px(1+s*1.59,pp),py(pp),i%2?'#fff':'#ffb53e',sy*(.017+.048*p));
     const x=px(1+s*(1.83+.51*Math.sin(i*12)**2),p),y=py(p);
     oval(x,y,sy*(.005+p*.045),sy*(.002+p*.014),'#3cb557');
     oval(x,y-sy*p*.023,sy*(.003+p*.018),sy*(.003+p*.018),i%2?'#fffbae':'#ff9689');
   }
   for(const k of [0,1,2])line(px(k-.37,p),py(p),px(k-.37,pp),py(pp),'#fff0be66',sy*(.004+.008*p));
 }
 const hit=hero?.61:.79;
 if(!hero){
   const a=px(-.5,hit),b=px(2.5,hit),y=py(hit);
   for(let i=0;i<36;i++)for(let j=0;j<2;j++){
     ctx.fillStyle=(i+j)%2?'#803d6459':'#fff8e8cc';ctx.fillRect(a+(b-a)*i/36,y+j*sy*.014,(b-a)/36+.3,sy*.014);
   }
 }
 const x=px(lane,hit),size=small?Math.min(w*.51,h*.56):hero?sy*.4:Math.min(near*.184,h*.22,164),base=py(hit);
 const phase=t*15,kick=Math.sin(phase);
 oval(x,base+size*.02,size*.48,size*.105,'#742f5166');
 ctx.save();ctx.translate(x,base-size*(.58+.077*Math.abs(kick)));ctx.scale(size/100,size/100);ctx.rotate(tilt+.06*kick);
 for(let s of [-1,1]){
   const ax=s*(28+kick*10),ay=52+s*kick*7;
   line(s*17,20,ax,ay,'#613747',7);
   oval(ax,ay,14,9,'#62394b');oval(ax,ay-1,11.8,7,'#5869d3');oval(ax+s*2,ay+3,11,3.6,'#fffaf4');
 }
 poly([[-18,20],[-63,8-kick*5],[-83,14-kick*7],[-70,21-kick*4],[-77,32-kick*6],[-19,31]],'#e64353');
 if(sprite.complete&&sprite.naturalWidth)ctx.drawImage(sprite,-50,-52,100,97);
 for(let i=0;i<5;i++){
   const q=(t*1.2+i*.23)%1,xx=(52+q*25)*(i%2?1:-1),yy=-43+q*80;
   ctx.globalAlpha=1-q;poly([[xx-6,yy],[xx-1,yy-2],[xx,yy-10],[xx+2,yy-2],[xx+7,yy],[xx+1,yy+2],[xx,yy+9],[xx-2,yy+2]],'#fffda4');
 }
 ctx.restore();
 return {px,py,pw,hit,size};
}
function paintCovers(){
 for(const [id,type] of [['cover',1],['cover2',2]])trackPaint(document.getElementById(id),.53,1,type,-.12);
}
sprite.addEventListener('load',paintCovers);window.addEventListener('resize',paintCovers);
