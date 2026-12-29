(function(){
'use strict';
const N=128, L=10, LAM=0.0005, FOC=200, DF=1/L, FC_MAX=6.4;
const $=function(id){return document.getElementById(id);};
function zeros(n){return new Float64Array(n);}
function fft1(re,im,inv){
 const n=re.length; let i,j;
 for(i=1,j=0;i<n;i++){let bit=n>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t;}}
 for(let len=2;len<=n;len<<=1){const ang=(inv?2:-2)*Math.PI/len;const wr=Math.cos(ang),wi=Math.sin(ang);for(let k=0;k<n;k+=len){let cr=1,ci=0;for(let l=0;l<len/2;l++){const ur=re[k+l],ui=im[k+l];const vr=re[k+l+len/2]*cr-im[k+l+len/2]*ci;const vi=re[k+l+len/2]*ci+im[k+l+len/2]*cr;re[k+l]=ur+vr;im[k+l]=ui+vi;re[k+l+len/2]=ur-vr;im[k+l+len/2]=ui-vi;const nr=cr*wr-ci*wi;ci=cr*wi+ci*wr;cr=nr;}}}
 if(inv){for(let k=0;k<n;k++){re[k]/=n;im[k]/=n;}}
}
function fft2(re,im,inv){
 const rr=new Float64Array(N), ii=new Float64Array(N);
 for(let r=0;r<N;r++){for(let c=0;c<N;c++){rr[c]=re[r*N+c];ii[c]=im[r*N+c];}fft1(rr,ii,inv);for(let c=0;c<N;c++){re[r*N+c]=rr[c];im[r*N+c]=ii[c];}}
 for(let c=0;c<N;c++){for(let r=0;r<N;r++){rr[r]=re[r*N+c];ii[r]=im[r*N+c];}fft1(rr,ii,inv);for(let r=0;r<N;r++){re[r*N+c]=rr[r];im[r*N+c]=ii[r];}}
}
function offCanvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
function makeObject(type){
 const a=new Float64Array(N*N), dx=L/N;
 if(type==='f'){
  const c=offCanvas(N,N),x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,N,N);x.fillStyle='#fff';x.font='bold 104px Georgia';x.textAlign='center';x.textBaseline='middle';x.fillText('F',N/2,N/2+4);const d=x.getImageData(0,0,N,N).data;
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){a[j*N+i]=d[(j*N+i)*4]/255;}
  return a;
 }
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=(i+0.5-N/2)*dx,y=(j+0.5-N/2)*dx;let v=0;
  if(type==='square')v=(Math.abs(x)<2.4&&Math.abs(y)<2.4)?1:0;
  else if(type==='circle')v=(x*x+y*y<2.8*2.8)?1:0;
  else if(type==='double')v=((Math.abs(Math.abs(x)-1.7)<0.35)&&Math.abs(y)<2.7)?1:0;
  else if(type==='grating')v=0.5+0.5*Math.cos(2*Math.PI*x/0.6);
  else if(type==='edge')v=(x>0)?1:0;
  else v=0;
  a[j*N+i]=v;
 }
 return a;
}
const gCache={};
function getG(type){
 if(gCache[type])return gCache[type];
 const re=makeObject(type),im=zeros(N*N);fft2(re,im,false);
 gCache[type]={re,im};return gCache[type];
}
function maskVal(type,fx,fy,fc){
 const r=Math.hypot(fx,fy);
 if(type==='none')return 1;
 if(type==='low')return r<=fc?1:0;
 if(type==='high')return r>fc?1:0;
 if(type==='band')return (r>fc*0.45&&r<=fc)?1:0;
 if(type==='slitx')return Math.abs(fy)<=fc?1:0;
 if(type==='slity')return Math.abs(fx)<=fc?1:0;
 return 1;
}
function mag(re,im,i){return Math.hypot(re[i],im[i]);}
function drawArray(cv,a,color){
 const ctx=cv.getContext('2d'), img=ctx.createImageData(N,N), d=img.data; let mx=0; for(let i=0;i<a.length;i++)if(a[i]>mx)mx=a[i]; if(!mx)mx=1;
 for(let i=0;i<N*N;i++){const v=Math.max(0,Math.min(1,a[i]/mx));const p=i*4;if(color){d[p]=v*color[0];d[p+1]=v*color[1];d[p+2]=v*color[2];}else{d[p]=d[p+1]=d[p+2]=v*255;}d[p+3]=255;}
 const t=offCanvas(N,N);t.getContext('2d').putImageData(img,0,0);ctx.imageSmoothingEnabled=true;ctx.drawImage(t,0,0,cv.width,cv.height);
}
function drawSpec(cv,G,mask,fc,showMask){
 const ctx=cv.getContext('2d'), img=ctx.createImageData(N,N), d=img.data; let mx=0; const vals=new Float64Array(N*N);
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){const ii=(j*N+i);const v=Math.log(1+mag(G.re,G.im,ii));vals[ii]=v;if(v>mx)mx=v;}
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){const v=vals[j*N+i]/mx; const p=(j*N+i)*4; let r,g,b; if(v<0.35){r=0;g=v/0.35*0.5;b=0.35+v/0.35*0.5;} else if(v<0.72){r=(v-0.35)/0.37;g=0.62+(v-0.35)/0.37*0.35;b=0.66-(v-0.35)/0.37*0.4;} else {r=1;g=0.86+(v-0.72)/0.28*0.14;b=0.55-(v-0.72)/0.28*0.55;} d[p]=r*255;d[p+1]=g*255;d[p+2]=b*255;d[p+3]=255;}
 const t=offCanvas(N,N);t.getContext('2d').putImageData(img,0,0);ctx.imageSmoothingEnabled=true;ctx.drawImage(t,0,0,cv.width,cv.height);
 if(showMask&&mask!=='none'){const cx=cv.width/2,cy=cv.height/2,sc=cv.width/N;const R=Math.min(fc/DF,N/2)*sc;ctx.strokeStyle='rgba(79,230,210,.95)';ctx.lineWidth=1.4;ctx.setLineDash([4,3]);if(mask==='slitx'){const h=Math.min(fc/DF,N/2)*sc;ctx.strokeRect(0,cy-h,cv.width,2*h);}else if(mask==='slity'){const w=Math.min(fc/DF,N/2)*sc;ctx.strokeRect(cx-w,0,2*w,cv.height);}else{const r=mask==='band'?1:1;ctx.beginPath();ctx.arc(cx,cy,R,0,Math.PI*2);ctx.stroke();if(mask==='band'){ctx.beginPath();ctx.arc(cx,cy,R*0.45,0,Math.PI*2);ctx.stroke();}}ctx.setLineDash([]);}
}
function axis(ctx,cv,label){ctx.fillStyle='#9dc3be';ctx.font='11px Consolas';ctx.fillText(label,10,20);}
// tabs
document.querySelectorAll('.tab[data-tab]').forEach(function(b){b.addEventListener('click',function(){document.querySelectorAll('.tab[data-tab]').forEach(function(x){x.classList.toggle('on',x===b);});document.querySelectorAll('.tabPanel').forEach(function(p){p.classList.toggle('on',p.id===b.dataset.tab);});if(b.dataset.tab==='m4')requestAnimationFrame(drawM4);});});
// Module 1
var showComp=true;
function drawM1(){
 const cv=$('m1wave'),ctx=cv.getContext('2d'),W=cv.width,H=cv.height;ctx.clearRect(0,0,W,H);const padL=42,padR=18,x0=padL,x1=W-padR;const n=parseInt($('m1N').value,10);$('m1Nv').textContent=n;
 ctx.strokeStyle='rgba(130,190,185,.18)';ctx.lineWidth=1;for(let k=0;k<=4;k++){const y=40+k*70;ctx.beginPath();ctx.moveTo(x0,y);ctx.lineTo(x1,y);ctx.stroke();}
 const base=320,amp=60;const odd=[];for(let k=1;k<=n;k+=2)odd.push(k);
 if(showComp){const top=30,step=30;odd.forEach(function(k,idx){const y0=top+idx*step;ctx.strokeStyle='rgba(255,190,107,'+(0.25+0.45*(1-idx/Math.max(1,odd.length-1)))+')';ctx.lineWidth=1;ctx.beginPath();for(let px=x0;px<=x1;px++){const u=(px-x0)/(x1-x0);const v=4/Math.PI/k*Math.sin(2*Math.PI*k*u);const yy=y0-v*13;if(px===x0)ctx.moveTo(px,yy);else ctx.lineTo(px,yy);}ctx.stroke();ctx.fillStyle='rgba(255,190,107,.55)';ctx.font='9px Consolas';ctx.fillText('n='+k,x1-38,y0+3);});}
 ctx.strokeStyle='rgba(200,220,216,.32)';ctx.lineWidth=1;ctx.beginPath();for(let px=x0;px<=x1;px++){const u=(px-x0)/(x1-x0);const v=Math.sin(2*Math.PI*u)>=0?1:-1;const yy=base-v*amp;if(px===x0)ctx.moveTo(px,yy);else ctx.lineTo(px,yy);}ctx.stroke();
 ctx.strokeStyle='#4fe6d2';ctx.lineWidth=2;ctx.beginPath();for(let px=x0;px<=x1;px++){const u=(px-x0)/(x1-x0);let v=0;for(const k of odd)v+=4/Math.PI/k*Math.sin(2*Math.PI*k*u);const yy=base-v*amp;if(px===x0)ctx.moveTo(px,yy);else ctx.lineTo(px,yy);}ctx.stroke();
 ctx.fillStyle='#81a7a3';ctx.font='10px Consolas';ctx.fillText('square wave',x0+4,30);ctx.fillText('sum (N='+n+')',x0+4,base-amp-10);ctx.fillStyle='#ffbe6b';ctx.fillText('components',x1-90,30);
 // spectrum
 const sc=$('m1spec'),sx=sc.getContext('2d'),SW=sc.width,SH=sc.height;sx.clearRect(0,0,SW,SH);sx.strokeStyle='rgba(130,190,185,.18)';sx.beginPath();sx.moveTo(34,SH-30);sx.lineTo(SW-12,SH-30);sx.stroke();const maxA=4/Math.PI;for(const k of odd){const x=60+k*16;const h=4/Math.PI/k/maxA*(SH-80);sx.fillStyle='rgba(79,230,210,.75)';sx.fillRect(x,SH-30-h,10,h);sx.fillStyle='#81a7a3';sx.font='9px Consolas';sx.fillText(String(k),x+2,SH-16);}sx.fillStyle='#81a7a3';sx.font='10px Consolas';sx.fillText('|c_n| = 4/(πn)',40,20);
 // readout
 $('m1gibbs').textContent='≈ 8.95%';
 // trigger math? no
}
// Module 2
var m2play=true,m2t=0;
function drawM2(){
 const cv=$('m2bench'),ctx=cv.getContext('2d'),W=cv.width,H=cv.height;ctx.clearRect(0,0,W,H);const d=parseFloat($('m2d').value),mask=$('m2mask').value,focal=parseFloat($('m2f').value);$('m2dv').textContent=d.toFixed(2)+' mm';$('m2fv').textContent=focal+' mm';$('m2X').textContent=(LAM*focal/d).toFixed(3)+' mm';
 const cy=190;ctx.fillStyle='#07171d';ctx.fillRect(0,0,W,H);ctx.strokeStyle='rgba(120,190,180,.2)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(30,cy);ctx.lineTo(W-20,cy);ctx.stroke();
 function lens(x){ctx.strokeStyle='#4fe6d2';ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(x,cy,13,82,0,0,Math.PI*2);ctx.stroke();ctx.strokeStyle='rgba(79,230,210,.18)';ctx.beginPath();ctx.moveTo(x,cy-82);ctx.lineTo(x,cy+82);ctx.stroke();ctx.fillStyle='#81a7a3';ctx.font='10px Consolas';ctx.fillText('L',x-3,cy+102);}
 // object
 ctx.fillStyle='#ffbe6b';ctx.font='10px Consolas';ctx.fillText('光栅 g(y)',58,cy-100);const objx=80;for(let y=cy-75;y<cy+75;y+=6){const v=0.5+0.5*Math.cos(2*Math.PI*(y-cy)/(12/d*0.6));ctx.fillStyle='rgba(255,190,107,'+(0.2+0.8*v)+')';ctx.fillRect(objx,y,6,5);}
 // beams
 ctx.strokeStyle='rgba(79,230,210,.18)';ctx.lineWidth=1;[-1,1].forEach(function(sgn){ctx.beginPath();ctx.moveTo(objx+7,cy+sgn*60);ctx.lineTo(270,cy+sgn*60);ctx.lineTo(430,cy+sgn*60);ctx.lineTo(610,cy+sgn*60);ctx.lineTo(850,cy+sgn*60);ctx.stroke();});
 lens(270);lens(610);
 // Fourier plane
 ctx.strokeStyle='rgba(255,190,107,.45)';ctx.setLineDash([4,4]);ctx.beginPath();ctx.moveTo(430,cy-110);ctx.lineTo(430,cy+110);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle='#ffbe6b';ctx.font='10px Consolas';ctx.fillText('频谱面',404,cy-118);
 const sp=Math.min(70,120*(0.6/Math.max(0.2,d)));const blocked=(mask==='low')||(mask==='high');const show1=(mask!=='low');const show0=(mask!=='high');
 if(show0){ctx.fillStyle='#4fe6d2';ctx.beginPath();ctx.arc(430,cy,6,0,Math.PI*2);ctx.fill();ctx.fillStyle='#81a7a3';ctx.font='9px Consolas';ctx.fillText('0',436,cy-8);}
 if(show1){ctx.fillStyle='#ff79c8';ctx.beginPath();ctx.arc(430,cy-sp,6,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(430,cy+sp,6,0,Math.PI*2);ctx.fill();ctx.fillStyle='#81a7a3';ctx.fillText('+1',436,cy-sp-8);ctx.fillText('-1',436,cy+sp+12);}else{ctx.strokeStyle='rgba(255,120,200,.6)';ctx.lineWidth=2;[-1,1].forEach(function(s){ctx.beginPath();ctx.moveTo(422,cy+s*sp-7);ctx.lineTo(438,cy+s*sp+7);ctx.moveTo(438,cy+s*sp-7);ctx.lineTo(422,cy+s*sp+7);ctx.stroke();});}
 if(mask==='high'){ctx.strokeStyle='rgba(79,230,210,.8)';ctx.beginPath();ctx.moveTo(422,cy-10);ctx.lineTo(438,cy+10);ctx.moveTo(438,cy-10);ctx.lineTo(422,cy+10);ctx.stroke();}
 // image plane
 ctx.fillStyle='#81a7a3';ctx.fillText('像面',838,cy-100);const imgx=850;for(let y=cy-72;y<cy+72;y+=6){let v;const c2=Math.cos(2*Math.PI*(y-cy)/(12/d*0.6));if(mask==='low')v=0.25;else if(mask==='high')v=c2*c2;else v=(0.5+0.5*c2)*(0.5+0.5*c2);ctx.fillStyle='rgba(79,230,210,'+(0.2+0.8*v)+')';ctx.fillRect(imgx,y,6,5);}
 // moving dots
 if(m2play){m2t+=0.008;ctx.fillStyle='rgba(255,255,255,.7)';for(let i=0;i<6;i++){const x=60+((m2t*260+i*70)%390);if((mask==='low'||mask==='high')&&x>430)continue;ctx.beginPath();ctx.arc(x,cy-60,1.5,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(x,cy+60,1.5,0,Math.PI*2);ctx.fill();}}
 ctx.fillStyle='#81a7a3';ctx.font='10px Consolas';ctx.fillText('d 越大：±1 级越靠中心；挡 0 级/挡 ±1 级改变像面。',30,H-14);
 if(m2play)requestAnimationFrame(drawM2);
}
// Module 3
var m3G=null,m3objtype='f';
function renderM3(){
 const type=$('m3objSel').value,mask=$('m3mask').value,fc=parseFloat($('m3fc').value);$('m3fcv').textContent=fc.toFixed(1)+' cycles/mm';
 if(!m3G||m3objtype!==type){m3G=getG(type);m3objtype=type;}
 const obj=makeObject(type);drawArray($('m3obj'),obj);
 drawSpec($('m3spec'),m3G,mask,fc,true);
 const R=G=>G.re, I=G=>G.im;const re=Float64Array.from(m3G.re),im=Float64Array.from(m3G.im);
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){const fx=(i<=N/2?i:i-N)*DF,fy=(j<=N/2?j:j-N)*DF;const h=maskVal(mask,fx,fy,fc);re[j*N+i]*=h;im[j*N+i]*=h;}
 fft2(re,im,true);
 const out=new Float64Array(N*N);for(let i=0;i<N*N;i++)out[i]=Math.hypot(re[i],im[i]);
 drawArray($('m3out'),out,[120,240,220]);
}
// Module 4
var yaw=0.6,m4auto=true,m4drag=false,m4lx=0,m4ly=0;
function drawM4(){
 const cv=$('m4canvas'),ctx=cv.getContext('2d'),W=cv.width,H=cv.height;ctx.clearRect(0,0,W,H);const type=$('m4obj').value,mode=$('m4log').value;const G=getG(type);const M=34;const x0=500,y0=300,S=340,HZ=220,SY=100;
 function proj(x,y,z){const cy=Math.cos(yaw),sy=Math.sin(yaw);const px=x*cy-y*sy;const py=x*sy+y*cy;return {x:x0+px*S,y:y0-z*HZ-py*SY};}
 // axes
 ctx.strokeStyle='rgba(130,190,185,.35)';ctx.lineWidth=1;const O=proj(-1,-1,0),X=proj(1,-1,0),Y=proj(-1,1,0),Z=proj(-1,-1,1);
 [[O,X],[O,Y],[O,Z]].forEach(function(a){ctx.beginPath();ctx.moveTo(a[0].x,a[0].y);ctx.lineTo(a[1].x,a[1].y);ctx.stroke();});
 ctx.fillStyle='#81a7a3';ctx.font='11px Consolas';ctx.fillText('fx',X.x+4,X.y+4);ctx.fillText('fy',Y.x+4,Y.y+4);ctx.fillText('|G|',Z.x-10,Z.y-8);
 // spectrum sample
 let mx=-1;const vals=[];for(let j=0;j<M;j++)for(let i=0;i<M;i++){const ii=Math.floor(j*N/M),jj=Math.floor(i*N/M);const idx=((jj+N/2)%N)*N+((ii+N/2)%N);let v=mode==='log'?Math.log(1+mag(G.re,G.im,idx)):mag(G.re,G.im,idx);vals[j*M+i]=v;if(v>mx)mx=v;}if(mx<=0)mx=1;
 // draw rows
 for(let j=0;j<M;j++){ctx.strokeStyle='rgba(79,230,210,'+(j%4===0?0.55:0.2)+')';ctx.lineWidth=1;ctx.beginPath();for(let i=0;i<M;i++){const z=vals[j*M+i]/mx*0.9;const px=(i/(M-1))*2-1,py=(j/(M-1))*2-1;const p=proj(px,py,z);if(i===0)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);}ctx.stroke();}
 for(let i=0;i<M;i++){ctx.strokeStyle='rgba(255,120,200,'+(i%4===0?0.45:0.16)+')';ctx.lineWidth=1;ctx.beginPath();for(let j=0;j<M;j++){const z=vals[j*M+i]/mx*0.9;const px=(i/(M-1))*2-1,py=(j/(M-1))*2-1;const p=proj(px,py,z);if(j===0)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);}ctx.stroke();}
 ctx.fillStyle='#c7e8e3';ctx.font='12px Noto Sans SC';ctx.fillText('3D 频谱面 · '+({f:'字母 F',square:'方孔',circle:'圆孔',double:'双缝',grating:'正弦光栅'}[type]||type),40,34);
 ctx.fillStyle='#81a7a3';ctx.font='10px Consolas';ctx.fillText('拖拽旋转 · 高度='+(mode==='log'?'log(1+|G|)':'|G|'),40,H-24);
 if(m4auto)yaw+=0.004;
}
// m4 drag
const m4cv=$('m4canvas');m4cv.addEventListener('pointerdown',function(e){m4drag=true;m4lx=e.clientX;m4ly=e.clientY;m4cv.setPointerCapture(e.pointerId);});m4cv.addEventListener('pointermove',function(e){if(!m4drag)return;yaw+=(e.clientX-m4lx)*0.01;m4lx=e.clientX;m4ly=e.clientY;});m4cv.addEventListener('pointerup',function(){m4drag=false;});m4cv.addEventListener('dblclick',function(){yaw=0.6;});
// events
$('m1N').addEventListener('input',drawM1);$('m1comp').addEventListener('click',function(){showComp=true;$('m1comp').classList.add('on');$('m1clean').classList.remove('on');drawM1();});$('m1clean').addEventListener('click',function(){showComp=false;$('m1clean').classList.add('on');$('m1comp').classList.remove('on');drawM1();});
$('m2d').addEventListener('input',drawM2);$('m2f').addEventListener('input',drawM2);$('m2mask').addEventListener('change',drawM2);$('m2play').addEventListener('click',function(){m2play=!m2play;$('m2play').classList.toggle('on',m2play);drawM2();});$('m2reset').addEventListener('click',function(){$('m2d').value='0.6';$('m2f').value='200';$('m2mask').value='none';m2t=0;drawM2();});
$('m3objSel').addEventListener('change',renderM3);$('m3mask').addEventListener('change',renderM3);$('m3fc').addEventListener('input',renderM3);
$('m4obj').addEventListener('change',drawM4);$('m4log').addEventListener('change',drawM4);$('m4auto').addEventListener('click',function(){m4auto=!m4auto;$('m4auto').classList.toggle('on',m4auto);});$('m4reset').addEventListener('click',function(){yaw=0.6;});
// focus
$('focusBtn').addEventListener('click',function(){document.body.classList.toggle('focus');this.classList.toggle('on',document.body.classList.contains('focus'));});
// m6 calculator
function updateM6(){if(!$('m6out'))return;const d=parseFloat($('m6d').value),f=parseFloat($('m6f').value),lam=parseFloat($('m6l').value)*1e-6;const s=lam/d;const X=lam*f/d;let line='<b>f<sub>0</sub></b>='+(1/d).toFixed(2)+' cycles/mm &nbsp; <b>X<sub>±1</sub></b>='+X.toFixed(3)+' mm<br>';if(s>=1){line+='<b>sinθ</b>='+s.toExponential(2)+'，该级不能传播（倏逝/超出孔径）。';}else{line+='<b>sinθ</b>='+s.toExponential(2)+'，<b>θ</b>='+(Math.asin(s)*180/Math.PI).toFixed(3)+'°；d 越大，谱点越靠中心。';}$('m6out').innerHTML=line;$('m6dv').textContent=d.toFixed(2)+' mm';$('m6fv').textContent=f+' mm';$('m6lv').textContent=parseFloat($('m6l').value)+' nm';}
$('m6d').addEventListener('input',updateM6);$('m6f').addEventListener('input',updateM6);$('m6l').addEventListener('input',updateM6);
// start
function frame(){drawM4();requestAnimationFrame(frame);}
drawM1();drawM2();renderM3();drawM4();updateM6();requestAnimationFrame(frame);
if(window.renderMathInElement)window.renderMathInElement(document.body,{delimiters:[{left:'$$',right:'$$',display:true},{left:'$',right:'$',display:false}],throwOnError:false});
})();