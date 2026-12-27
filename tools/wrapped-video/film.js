const $=s=>document.querySelector(s),N=n=>Math.round(n).toLocaleString('en-CA'),tl=gsap.timeline({paused:true});window.__timelines=window.__timelines||{};
const count=(el,to,at,d)=>{const o={v:0};el.textContent='0';tl.fromTo(o,{v:0},{v:to,duration:d,ease:'power3.out',onUpdate:()=>{el.textContent=N(o.v)}},at)};
// 1
tl.fromTo('#p1',{scale:1.32},{scale:1.04,duration:3.4,ease:'power2.out'},0);
{const o={v:D.wings*.62};$('#n1').textContent=N(o.v);tl.fromTo(o,{v:D.wings*.62},{v:D.wings,duration:1.95,ease:'power2.out',onUpdate:()=>{$('#n1').innerHTML=N(o.v)+(o.v>=D.wings?'<span>+</span>':'')}},0)}
tl.fromTo('#n1',{scale:1.16},{scale:1,duration:.4,ease:'back.out(3)',transformOrigin:'0 50%'},1.95).fromTo('#s1 .u',{y:70,opacity:0},{y:0,opacity:1,duration:.35,ease:'power3.out'},2.0);
// 2: wings laid along the road
const rd=$('#rd'),L=rd.getTotalLength(),K=13;let h='';
for(let i=0;i<K;i++){const s=(i+.55)/K*L,p=rd.getPointAtLength(s),q=rd.getPointAtLength(s+4),k=[0,1,3,2][i%4];h+=`<img class="wi" src="assets/w${k}.png" alt="" style="left:${p.x}px;top:${p.y}px" data-r="${Math.atan2(q.y-p.y,q.x-p.x)*57.3+[20,-60,10,75][i%4]}">`}
$('#wg').innerHTML=h;
const km=Math.round(D.wings*D.cm/1e5);tl.fromTo('#s2 .w',{yPercent:12},{yPercent:0,duration:.45,ease:'power3.out'},3.4).fromTo('.wi',{y:-900,rotation:-200},{y:0,rotation:(i,e)=>+e.dataset.r,duration:.5,ease:'bounce.out',stagger:.09},3.6);
{const o={v:0};$('#km').textContent='0 km';tl.fromTo(o,{v:0},{v:km,duration:1.6,ease:'power2.out',onUpdate:()=>{$('#km').textContent=(km<100?N(o.v):N(o.v))+' km'}},3.7)}
$('#kt').textContent=D.toward;tl.fromTo('#kt',{opacity:0,y:40},{opacity:1,y:0,duration:.35,ease:'power3.out'},5.2);
// 3
$('#fls').innerHTML=`<div class="f" id="f0"><div class="fl"><img src="assets/${D.flavour[1]}.webp" alt=""></div><div class="nm" style="left:84px;font-size:210px;top:1290px">${D.flavour[0]}</div></div>`;
tl.fromTo('#s3 .k',{x:-80,opacity:0},{x:0,opacity:1,duration:.35,ease:'power3.out'},7.02).fromTo('#f0 .fl',{x:1000,rotation:14},{x:0,rotation:-1.6,duration:.45,ease:'power4.out'},7.1).fromTo('#f0 img',{scale:1.35},{scale:1.02,duration:2.4,ease:'power1.out'},7.1).fromTo('#f0 .nm',{scale:2.2,opacity:0},{scale:1,opacity:1,duration:.24,ease:'power4.in',transformOrigin:'0 50%'},7.2);
// 4: the calendar tears down to the day
const days=[['JAN','4'],['JAN','19'],D.busy].reverse();$('#cal').innerHTML=days.map((d,i)=>`<div class="p" id="c${i}"><i>${d[0]}</i><b>${d[1]}</b></div>`).join('');
tl.fromTo('#cal',{y:200,opacity:0},{y:0,opacity:1,duration:.4,ease:'power3.out'},9.65);[2,1].forEach((i,k)=>tl.to('#c'+i,{y:1500,x:k?-340:300,rotation:k?-38:32,duration:.6,ease:'power2.in'},10.15+k*.38));
tl.fromTo('#cal',{scale:1},{scale:1.07,duration:.14,yoyo:true,repeat:1,ease:'power2.out'},11.1);count($('#n4'),D.busy[2],10.9,.5);tl.fromTo(['#n4','#s4 .u'],{opacity:0,y:50},{opacity:1,y:0,duration:.3,ease:'power3.out',stagger:.12},10.9);
// 5
$('#rs').innerHTML=D.stores.map((x,i)=>`<div class="ro" style="top:${450+i*300}px"><div class="l"><span>${x[0]}</span><b id="r${i}"></b></div><div class="tr"><i id="b${i}" style="background:${x[2]}"></i></div></div>`).join('');
const mx=Math.max(...D.stores.map(x=>x[1])),K1=n=>Math.floor(n/1000).toLocaleString('en-CA')+',000+';tl.fromTo('#s5 .w',{xPercent:14},{xPercent:0,duration:.4,ease:'power3.out'},13);
D.stores.forEach((x,i)=>{const o={v:0},e=$('#r'+i);e.textContent='0';tl.fromTo('#b'+i,{scaleX:0},{scaleX:x[1]/mx,duration:1.3,ease:'power2.inOut'},13.15+i*.2).fromTo(o,{v:0},{v:x[1],duration:1.3,ease:'power2.inOut',onUpdate:()=>{e.textContent=o.v>=x[1]?K1(x[1]):N(o.v)}},13.15+i*.2)});
$('#rt').textContent=D.line;tl.fromTo('#rt',{opacity:0,y:40},{opacity:1,y:0,duration:.35,ease:'power3.out'},14.9);
// 6
tl.fromTo('#p6',{scale:1.2},{scale:1.03,duration:2.6,ease:'power2.out'},16.4).fromTo('#s6 .y',{y:-900},{y:0,duration:.5,ease:'power4.in'},16.5).fromTo('#s6 .y',{scaleY:1},{scaleY:.86,duration:.08,yoyo:true,repeat:1,transformOrigin:'50% 100%'},17.0).fromTo('#s6 .u',{opacity:0,y:40},{opacity:1,y:0,duration:.35,ease:'power3.out'},17.2).fromTo('#lg',{scale:0},{scale:1,duration:.4,ease:'back.out(2)'},17.5);
window.__timelines["main"]=tl;
