const $=s=>document.querySelector(s),N=n=>Math.round(n).toLocaleString('en-CA'),tl=gsap.timeline({paused:true});window.__timelines=window.__timelines||{};
if(!D.sample)$('#smp').style.visibility='hidden';
const count=(el,to,at,d)=>{const o={v:0};el.textContent='0';tl.fromTo(o,{v:0},{v:to,duration:d,ease:'power3.out',onUpdate:()=>{el.textContent=N(o.v)}},at)};
// 1
tl.fromTo('#p1',{scale:1.32},{scale:1.04,duration:3.4,ease:'power2.out'},0);
{const o={v:D.wings*.62};$('#n1').textContent=N(o.v);tl.fromTo(o,{v:D.wings*.62},{v:D.wings,duration:1.95,ease:'power2.out',onUpdate:()=>{$('#n1').textContent=N(o.v)}},0)}
tl.fromTo('#n1',{scale:1.16},{scale:1,duration:.4,ease:'back.out(3)',transformOrigin:'0 50%'},1.95).fromTo('#s1 .u',{y:70,opacity:0},{y:0,opacity:1,duration:.35,ease:'power3.out'},2.0);
// 2: wings laid along the road
const rd=$('#rd'),L=rd.getTotalLength(),K=13;let h='';
for(let i=0;i<K;i++){const s=(i+.55)/K*L,p=rd.getPointAtLength(s),q=rd.getPointAtLength(s+4),k=[0,1,3,2][i%4];h+=`<img class="wi" src="assets/w${k}.png" alt="" style="left:${p.x}px;top:${p.y}px" data-r="${Math.atan2(q.y-p.y,q.x-p.x)*57.3+[20,-60,10,75][i%4]}">`}
$('#wg').innerHTML=h;
const km=D.wings*D.cm/1e5;tl.fromTo('#s2 .w',{yPercent:12},{yPercent:0,duration:.45,ease:'power3.out'},3.4).fromTo('.wi',{y:-900,rotation:-200},{y:0,rotation:(i,e)=>+e.dataset.r,duration:.5,ease:'bounce.out',stagger:.09},3.6);
{const o={v:0};$('#km').textContent='0 km';tl.fromTo(o,{v:0},{v:km,duration:1.6,ease:'power2.out',onUpdate:()=>{$('#km').textContent=(km<100?o.v.toFixed(o.v>=km?1:0):N(o.v))+' km'}},3.7)}
$('#kt').textContent=D.toward;tl.fromTo('#kt',{opacity:0,y:40},{opacity:1,y:0,duration:.35,ease:'power3.out'},5.2);
// 3
$('#fls').innerHTML=D.flavours.map((f,i)=>`<div class="f" id="f${i}"><div class="fl"><img src="assets/${f[2]}.webp" alt=""></div><div class="rk b">${3-i}</div><div class="nm">${f[0]}</div><div class="ct t">${N(f[1])} orders</div></div>`).join('');
tl.fromTo('#s3 .k',{x:-80,opacity:0},{x:0,opacity:1,duration:.35,ease:'power3.out'},7.02);
D.flavours.forEach((f,i)=>{const t=7.2+i*1.2,q='#f'+i;tl.set(q,{autoAlpha:0},0).set(q,{autoAlpha:1},t).fromTo(q+' .fl',{x:i%2?-1000:1000,rotation:i%2?-14:14},{x:0,rotation:[-2.4,1.8,-1][i],duration:.45,ease:'power4.out'},t).fromTo(q+' img',{scale:1.3},{scale:1.02,duration:1.9,ease:'power1.out'},t).fromTo(q+' .rk',{scale:2.4,opacity:0},{scale:1,opacity:1,duration:.3,ease:'power4.in'},t+.08).fromTo(q+' .nm',{y:60,opacity:0},{y:0,opacity:1,duration:.3,ease:'power3.out'},t+.25).fromTo(q+' .ct',{opacity:0},{opacity:1,duration:.2},t+.45);
 if(i<2)tl.set([q+' .rk',q+' .nm',q+' .ct'],{autoAlpha:0},t+1.2)});
// 4: the calendar tears down to the day
const days=[['JAN','4'],['JAN','19'],D.busy].reverse();$('#cal').innerHTML=days.map((d,i)=>`<div class="p" id="c${i}"><i>${d[0]}</i><b>${d[1]}</b></div>`).join('');
tl.fromTo('#cal',{y:200,opacity:0},{y:0,opacity:1,duration:.4,ease:'power3.out'},11.65);[2,1].forEach((i,k)=>tl.to('#c'+i,{y:1500,x:k?-340:300,rotation:k?-38:32,duration:.6,ease:'power2.in'},12.15+k*.38));
tl.fromTo('#cal',{scale:1},{scale:1.07,duration:.14,yoyo:true,repeat:1,ease:'power2.out'},13.1);count($('#n4'),D.busy[2],12.9,.5);tl.fromTo(['#n4','#s4 .u'],{opacity:0,y:50},{opacity:1,y:0,duration:.3,ease:'power3.out',stagger:.12},12.9);
// 5
const mx=Math.max(D.regina,D.winnipeg);tl.fromTo('#s5 .w',{xPercent:14},{xPercent:0,duration:.4,ease:'power3.out'},14.8);
tl.fromTo('#ba',{scaleX:0},{scaleX:D.regina/mx,duration:1.5,ease:'power2.inOut'},15.05).fromTo('#bb',{scaleX:0},{scaleX:D.winnipeg/mx,duration:1.5,ease:'power1.inOut'},15.05);count($('#ra'),D.regina,15.05,1.5);count($('#rb'),D.winnipeg,15.05,1.5);
$('#rt').textContent=D.line;tl.fromTo('#rt',{opacity:0,y:40},{opacity:1,y:0,duration:.35,ease:'power3.out'},16.5);
// 6
tl.fromTo('#p6',{scale:1.2},{scale:1.03,duration:2.8,ease:'power2.out'},18.2).fromTo('#s6 .y',{y:-900},{y:0,duration:.5,ease:'power4.in'},18.3).fromTo('#s6 .y',{scaleY:1},{scaleY:.86,duration:.08,yoyo:true,repeat:1,transformOrigin:'50% 100%'},18.8).fromTo('#s6 .u',{opacity:0,y:40},{opacity:1,y:0,duration:.35,ease:'power3.out'},19).fromTo('#lg',{scale:0},{scale:1,duration:.4,ease:'back.out(2)'},19.35);
window.__timelines["main"]=tl;
