/* The Sauce Boss Times: page turning, receipt, films and the make-your-own front page on the home page (#times). */
(function(){
'use strict';
var $=function(s){return document.querySelector(s)},$$=function(s){return [].slice.call(document.querySelectorAll(s))};
/* Our own footage, plus two of our own photos brought to life. Each film starts only while its page is showing. */
var V='/video/times/',FILM=window.TIMES_FILMS||{wings:V+'wings.mp4?v=2',fingers:'https://d8j0ntlcm91z4.cloudfront.net/user_3Dodxog9twMQrX2EJohz8OEPTwP/hf_20261225_082849_35d85c19-7240-46ba-97ed-15ba0a76fb64.mp4',burgers:'https://d8j0ntlcm91z4.cloudfront.net/user_3Dodxog9twMQrX2EJohz8OEPTwP/hf_20261225_082850_2ea9236e-6be0-4f84-b23c-1564654e2945.mp4'};
var HF='https://d2ol7oe51mr4n9.cloudfront.net/user_3Dodxog9twMQrX2EJohz8OEPTwP/';
/* Front page: one film per store. The photo shows first and stays if the film can't play. */
var CITY={
 'albert-st':{f:V+'albert.mp4?v=2',a:'Wing-O on Albert St in Regina',at:'50% 45%',k:'Albert St edition',h:'Albert St Smells Amazing Again. Neighbours Getting Hungry',p:'The smell was first noticed around lunch. By supper, people three streets over were asking who is frying and whether there is extra sauce.'},
 'east-regina':{f:HF+'a04ed02b-db3a-4238-8666-ffc68e7d78b7.mp4',a:'Wing-O on University Park Drive in East Regina',at:'50% 14%',k:'East Regina edition',h:'East Side Has Its Own Wings Now. Nobody Is Driving Across Town',p:'Residents near University Park Drive have run out of excuses. The sign is lit, the walls are covered in old news and the fryer is on.'},
 'winnipeg':{f:HF+'ce689a15-4d7a-4c30-a313-89115e8c13ee.mp4',a:'Wing-O on Dakota St in Winnipeg',at:'50% 10%',k:'Winnipeg edition',h:'Door Opens On Dakota St. The Smell Gets Out First',p:'Witnesses say they only came in to look. They left with nine wings, two sauces and no regrets. The white shirt did not make it.'}};
/* Keep these in step with DEALS in home.html */
var DEALS=[
 ['Sunday','89¢','each',[['Wings','lost count'],['Flavours','135+'],['Dishes to wash','0'],['Regrets','white shirt']],'All day. Every flavour.'],
 ['Monday','50%','off 2nd',[['Bones','0'],['Boneless orders','2'],['Second one','half price'],['Mondays fixed','1']],'Boneless Monday.'],
 ['Tuesday','$28.99','all you can eat',[['Wings','no limit'],['The record','96'],['Hours','5 to 10 PM'],['Belt','loosened']],'Dine-in only.'],
 ['Wednesday','50%','off 2nd',[['Rib orders','2'],['Second one','half price'],['Napkins','not enough'],['Shame','none']],'Rib night.'],
 ['Thursday','50%','off 2nd',[['Wing orders','2'],['Second one','half price'],['Friends invited','optional'],['Leftovers','lol']],'Wing night.'],
 ['Friday','$30','total',[['Wings','27'],['Flavours','3'],['Napkins','not enough'],['Sharing','debatable']],'Pickup and dine-in.'],
 ['Saturday','$20','total',[['Burgers','2'],['Fries','yes'],['Drinks','not included'],['Plans tonight','this']],'2 for $20.']];
var MENU=[['wings','Wings','$7.99','wings'],['chickenfingers','Chicken fingers','$7.99','fingers'],['burgers','Burgers','$15.99','burgers'],['boneless','Boneless','$7.99'],['ribs','Ribs','$7.99'],['loaded','Loaded','$8.99'],['platters','Platters','$29.99']];
var STORES=[['Albert St','#3 155 Albert St N','639-997-0553','albert-st'],['East Regina','534 University Park Dr','306-522-2114','east-regina'],['Winnipeg','1530 Dakota St, Unit 4001','204-255-4055','winnipeg']];

var now=new Date(new Date().toLocaleString('en-US',{timeZone:'America/Regina'})),dow=now.getDay();
$('#t-date').textContent=now.toLocaleDateString('en-CA',{month:'long',day:'numeric',year:'numeric'});
/* 2. Today's deal prints out, then tears off into the order page */
var calm=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches,rc=$('#t-rc'),tear=$('#t-tear'),day=dow;
function receipt(i,print){var d=DEALS[i];day=i;
 rc.innerHTML='<img src="/images/wingo-logo-wide.png" width="132" height="70" alt="Wing-O"><div class="c">Table for whoever shows up</div><hr>'+d[3].map(function(r){return '<p><span>'+r[0]+'</span><span>'+r[1]+'</span></p>'}).join('')+
 '<hr><div class="tot"><span>'+d[2]+'</span><b'+(d[1].length>4?' style="font-size:66px"':'')+'>'+d[1]+'</b></div><div class="day">Every '+d[0]+'</div><div class="c" style="padding-bottom:18px">'+d[4]+' Plus tax.</div>';
 $$('#t-week button').forEach(function(b,j){b.setAttribute('aria-pressed',j===i)});
 tear.textContent=i===dow?'Tear it off and order':'See the menu for '+d[0];tear.href=i===dow?'/order#deal':'/order';
 fit();if(print)feed()}
function fit(){var f=$('#t-feed'),k=Math.min(1.12,(f.clientHeight-12)/(rc.offsetHeight+7));$('#t-rcfit').style.transform='scale('+Math.max(.5,k)+')'}
function feed(){if(calm||!rc.animate)return;var h=rc.offsetHeight+30,n=17,k=[],y=1;
 for(var j=0;j<=n;j++){k.push({transform:'translateY('+(-h*y)+'px)',offset:j/n*.999,easing:'steps(1,end)'});y=Math.max(0,1-(j+1)/n-(j%5===2?.012:0))}
 k.push({transform:'translateY(3px)',offset:.9995},{transform:'none',offset:1});rc.animate(k,{duration:1500})}
tear.onclick=function(e){if(calm||!rc.animate||e.metaKey||e.ctrlKey)return;e.preventDefault();var to=tear.href;if(navigator.vibrate)try{navigator.vibrate([8,30,14])}catch(x){}
 rc.animate([{transform:'none'},{transform:'translateY(5px) rotate(2.4deg)',offset:.22,easing:'cubic-bezier(.5,0,1,.6)'},{transform:'translate(26px,'+(H||800)+'px) rotate(17deg)'}],{duration:620,fill:'forwards'});
 $('#t-feed').style.overflow='visible';setTimeout(function(){location.href=to},520)};
addEventListener('pageshow',function(e){if(e.persisted){rc.getAnimations().forEach(function(a){a.cancel()});$('#t-feed').style.overflow=''}});
$('#t-week').innerHTML=DEALS.map(function(d){return '<button>'+d[0].slice(0,3)+'</button>'}).join('');
$$('#t-week button').forEach(function(b,i){b.onclick=function(){receipt(i,1)}});receipt(dow);
$('#t-menu').innerHTML=MENU.map(function(m,i){return '<a href="/order#cat-'+m[0]+'"'+(i?'':' class="big"')+'><div class="live"'+(m[3]?' data-film="'+m[3]+'"':'')+'><img src="/images/food/'+m[0]+'.jpg" alt="">'+(m[3]?'<video muted playsinline loop preload="none" aria-hidden="true"></video>':'')+'</div><span><b>'+m[1]+'</b><i>from '+m[2]+'</i></span></a>'}).join('');
$('.bkt').innerHTML='<b>More saucy news inside</b>'+new Array(34).join('Local wings were seen leaving the kitchen at speed. A man in Regina ordered nine and shared none. Staff say the ranch is holding steady. ');

/* Front page: pick a store, see that store */
var hv=$('#t-hv'),fv=$('#t-stores video'),fi=$('#t-fi'),city='albert-st',thrifty=(navigator.connection||{}).saveData;
try{var sv=localStorage.getItem('timesCity')||localStorage.getItem('wingo_store');if(CITY[sv])city=sv}catch(e){}
function setCity(c,go){city=c;var x=CITY[c];$('#t-fk').textContent=x.k;$('#t-fh').textContent=x.h;$('#t-fp').textContent=x.p;
 $$('#t-ed button').forEach(function(b){b.setAttribute('aria-pressed',b.dataset.c===c)});
 fv.classList.remove('ok');var s='/images/front-'+c+'.webp?v=2';if(fi.getAttribute('src')!==s)fi.src=s;fi.alt=x.a;fi.style.objectPosition=c==='albert-st'?'50% 22%':x.at;fv.style.objectPosition=x.at;
 var q=STORES.filter(function(z){return z[3]===c})[0];$('#t-fa').textContent=q[1];$('#t-fg').href='/order?store='+c;$('#t-fc').textContent=q[2];$('#t-fc').href='tel:+1'+q[2].replace(/-/g,'');hoursLine();
 if(go)front()}
/* the hours come from home.html, so they always match the rest of the site */
function hoursLine(){var s=(window.STORES||[]).filter(function(z){return z.id===city})[0];if(s&&window.hoursNow){$('#t-fo').textContent=hoursNow(s);$('#t-fo').className=isOpen(s)?'on':''}}
window.timesHours=hoursLine;
function front(){if(calm||thrifty)return;if(fv.getAttribute('src')!==CITY[city].f)fv.src=CITY[city].f;if(fv.paused)play(fv)}
$$('#t-ed button').forEach(function(b){b.onclick=function(){try{localStorage.setItem('timesCity',b.dataset.c)}catch(e){}setCity(b.dataset.c,1);cover()}});
setCity(city);

/* 4. Real sauce. To add a flavour: film it, drop the file in /video/times (or give a full link) and add a line here. */
var SAUCE=[['squeeze','Squeeze','The big squeeze','No measuring cup. We just know.'],[HF+'152e0bdc-320b-48d2-8a05-eb6d225df3bf.mp4','Toss','The toss','Nobody leaves the bowl dry.'],['drizzle','Drizzle','The extra drizzle','Because one coat is a suggestion.']];
var tv=$('#t-sv video'),sauce=1;
function setSauce(i){sauce=i;var x=SAUCE[i];$('#t-sn').textContent=x[2];$('#t-sd').textContent=x[3];$$('#t-st button').forEach(function(b,j){b.setAttribute('aria-pressed',j===i)});tv.classList.remove('ok');tv.src=x[0].indexOf('http')?V+x[0]+'.mp4?v=2':x[0];play(tv)}
function play(v){var r=v.play();if(r&&r.catch)r.catch(function(){})}
$('#t-st').innerHTML=SAUCE.map(function(x){return '<button>'+x[1]+'</button>'}).join('');
$$('#t-st button').forEach(function(b,i){b.onclick=function(){setSauce(i)}});

/* 3. The customer's own front page, drawn on their phone. The photo never leaves it. */
var cv=$('#t-cv'),cx=cv.getContext('2d'),nm=$('#t-nm'),pic=null,order=0;
var ORDER=[['27 wings','flames',function(n){return n+' Orders 27 Wings. Shares None'},'“They were for everyone,” says no one who was there.'],
 ['9 wings','wings',function(n){return n+' Orders Nine Wings. Should Have Got 27'},'Experts call it “a brave but short lunch.”'],
 ['Burger','burgers',function(n){return n+' Fights A Burger And Wins'},'The burger lasted under four minutes.'],
 ['Eat it all','boneless',function(n){return n+' Eyes The 96 Wing Record. Kitchen Nervous'},'Extra napkins have been called in.']];
var LOAD={};
function photo(k,cb){if(LOAD[k]&&LOAD[k].naturalWidth)return cb(LOAD[k]);var im=LOAD[k]=new Image();im.onload=function(){cb(im)};im.src='/images/food/'+k+'.jpg'}
var logo=new Image();logo.onload=function(){cover()};logo.src='/images/wingo-logo-wide.png';
function lines(t,w){var o=[],l='';t.split(' ').forEach(function(x){var y=l?l+' '+x:x;if(cx.measureText(y).width>w&&l){o.push(l);l=x}else l=y});o.push(l);return o}
function cover(){photo(ORDER[order][1],function(stock){
 var im=pic||stock,o=ORDER[order],n=nm.value.trim().replace(/\s+/g,' ')||'Local Hero',W=1080,X=70,w=W-140,ink='#1b1512';n=n.charAt(0).toUpperCase()+n.slice(1);
 cx.fillStyle='#efe5cf';cx.fillRect(0,0,W,1920);cx.fillStyle=ink;cx.textAlign='center';cx.textBaseline='alphabetic';
 cx.font='400 30px "Special Elite",monospace';cx.textAlign='left';cx.fillText(now.toLocaleDateString('en-CA',{month:'long',day:'numeric',year:'numeric'}),X,196);cx.textAlign='right';cx.fillText(CITY[city].k,W-X,196);
 cx.fillRect(X,214,w,4);cx.textAlign='center';cx.font='700 121px UnifrakturCook,serif';cx.fillText('The Sauce Boss Times',W/2,336,w);cx.fillRect(X,372,w,8);cx.fillRect(X,386,w,3);
 cx.fillStyle='#d3150a';cx.font='700 40px Oswald,sans-serif';cx.fillText('Extra! Extra!',W/2,446);cx.fillStyle=ink;
 var head=o[2](n).toUpperCase(),z=122,L;do{cx.font='900 '+z+'px "Playfair Display",serif';L=lines(head,w);z-=4}while(z>60&&(L.length>4||L.some(function(q){return cx.measureText(q).width>w})));z+=4;
 var y=470;L.forEach(function(q){y+=z*1.0;cx.fillText(q,W/2,y)});y+=44;
 var ph=1500-y,sc=Math.max(w/im.naturalWidth,ph/im.naturalHeight),sw=w/sc,sh=ph/sc;cx.drawImage(im,(im.naturalWidth-sw)/2,(im.naturalHeight-sh)*(pic?.35:.5),sw,sh,X,y,w,ph);
 cx.save();cx.globalCompositeOperation='multiply';cx.fillStyle=dots();cx.fillRect(X,y,w,ph);cx.restore();cx.strokeStyle=ink;cx.lineWidth=4;cx.strokeRect(X,y,w,ph);
 cx.font='italic 400 37px "Source Serif 4",serif';cx.fillText(o[3],W/2,1560,w);cx.fillRect(X,1588,w,3);
 if(logo.naturalWidth)cx.drawImage(logo,X,1606,205,108);cx.textAlign='right';cx.font='700 46px Oswald,sans-serif';cx.fillText('wingorestaurants.com',W-X,1660);cx.font='400 30px "Special Elite",monospace';cx.fillText('Order. Eat. Make the news.',W-X,1706);
 cx.save();cx.translate(880,y+ph-40);cx.rotate(.35);cx.globalAlpha=.85;if(P[0].naturalWidth)cx.drawImage(P[0],-75,-102,150,205);cx.restore();
})}
var DOT;function dots(){if(DOT)return DOT;var c=document.createElement('canvas');c.width=c.height=6;var g=c.getContext('2d');g.fillStyle='rgba(42,28,18,.3)';g.beginPath();g.arc(3,3,1.5,0,7);g.fill();return DOT=cx.createPattern(c,'repeat')}
$('#t-or').innerHTML=ORDER.map(function(o){return '<button>'+o[0]+'</button>'}).join('');
function pick(i){order=i;$$('#t-or button').forEach(function(b,j){b.setAttribute('aria-pressed',j===i)});cover()}
$$('#t-or button').forEach(function(b,i){b.onclick=function(){pick(i)}});
nm.oninput=function(){cover()};nm.onkeydown=function(e){if(e.key==='Enter')nm.blur();e.stopPropagation()};
$('#t-ph').onchange=function(){var f=this.files[0];if(!f)return;var im=new Image();im.onload=function(){pic=im;cover()};im.src=URL.createObjectURL(f)};
$('#t-share').onclick=function(){cv.toBlob(function(b){var f=new File([b],'sauce-boss-times.jpg',{type:'image/jpeg'});
 if(navigator.canShare&&navigator.canShare({files:[f]}))navigator.share({files:[f]}).catch(function(){});
 else{var a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=f.name;a.click()}},'image/jpeg',.92)};

/* 5. Greasy prints. They get lighter with every touch, like a real thumb, then it's back in the sauce. */
var P=[1,2,3].map(function(i){var im=new Image();im.src='/images/print'+i+'.webp';return im}),touch=0,at=null;
document.addEventListener('pointerdown',function(e){at=[e.clientX,e.clientY,Date.now()]});
document.addEventListener('pointerup',function(e){if(!at||Math.hypot(e.clientX-at[0],e.clientY-at[1])>9||Date.now()-at[2]>600)return;
 var g=e.target.closest&&e.target.closest('.pg');if(!g||e.target.closest('input,label'))return;
 var q=g.getBoundingClientRect(),d=document.createElement('i'),k=touch++%6;d.className='fp';d.style.cssText='left:'+(e.clientX-q.left)/q.width*100+'%;top:'+(e.clientY-q.top)/q.height*100+'%;opacity:'+(.86-k*.1)+';transform:rotate('+(Math.random()*56-28)+'deg) scale('+(.9+Math.random()*.25)+');background-image:url(/images/print'+(1+touch%3)+'.webp)';
 g.appendChild(d);var all=g.querySelectorAll('.fp');if(all.length>12)all[0].remove()});
pick(0);if(document.fonts&&document.fonts.load)Promise.all(['700 121px UnifrakturCook','900 100px "Playfair Display"','700 40px Oswald','400 30px "Special Elite"','italic 400 37px "Source Serif 4"'].map(function(f){return document.fonts.load(f)})).then(function(){cover();fit()});
$$('video').forEach(function(v){v.addEventListener('playing',function(){v.classList.add('ok')})});
function films(pg,on,moving){if(thrifty)return;
 if(pg.id==='t-p1'){if(on){if(!moving||hv.src){if(!hv.src)hv.src='/video/hero.mp4';if(hv.paused)play(hv)}}else if(!hv.paused)hv.pause();return}
 if(pg.id==='t-stores'){if(on){if(!moving||fv.src)front()}else if(!fv.paused)fv.pause();return}
 [].forEach.call(pg.querySelectorAll('[data-film]'),function(b){var v=b.querySelector('video');if(!v)return;
  if(on){if(moving)return;if(!v.src)v.src=FILM[b.dataset.film];if(v.paused)play(v)}else if(!v.paused)v.pause()});
 if(pg.id==='t-p4'){if(on){if(moving)return;if(!tv.src)setSauce(sauce);else if(tv.paused)play(tv)}else if(!tv.paused)tv.pause()}}

/* The fold. The bottom corner of the page is carried to the other side; the crease is always the line
   exactly halfway between where the corner was and where it is now, the way real paper folds. */
var pages=$$('.pg'),N=pages.length,stage=$('#t-stage'),book=$('#t-book'),track=$('#t-track'),flap=$('#t-flap'),back=$('.back'),under=$('#t-under'),over=$('#t-over');
/* Deals and Stores in the menu bar open the paper at that page */
window.timesGo=function(id){var i=pages.map(function(g){return g.id}).indexOf(id);if(i<0)return false;
 if(calm){pages[i].scrollIntoView();return true}
 var y=at0(),to=scrollY+i*step-y+2;scrollTo({top:to,behavior:Math.abs(to-scrollY)<step*2.5?'smooth':'auto'});return true};
document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[data-page]');if(a&&!e.metaKey&&!e.ctrlKey&&timesGo(a.dataset.page))e.preventDefault()});
if(calm){$('#times').classList.add('calm');fit();return}
var W,H,step,nav=0,cur=0,shown=-1,HOLD=.34,printed=0,inView=false,running=false,last=-1;
function size(){var n=document.getElementById('nav');nav=n?n.offsetHeight:0;$('#times').style.setProperty('--nav',nav+'px');W=book.offsetWidth;H=stage.offsetHeight;step=H*.85;track.style.height=(step*(N-1)+H+step*HOLD)+'px';last=-1}
function side(p,m,n){return (p[0]-m[0])*n[0]+(p[1]-m[1])*n[1]}
function cut(poly,m,n,s){var o=[];for(var i=0;i<poly.length;i++){var a=poly[i],b=poly[(i+1)%poly.length],da=side(a,m,n)*s,db=side(b,m,n)*s;if(da>=0)o.push(a);if((da>=0)!==(db>=0)){var k=da/(da-db);o.push([a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k])}}return o}
function clip(p){return p.length>2?'polygon('+p.map(function(q){return q[0].toFixed(1)+'px '+q[1].toFixed(1)+'px'}).join(',')+')':'polygon(0 0,0 0,0 0)'}
function put(el,m,deg){el.style.transform='translate('+m[0].toFixed(1)+'px,'+(m[1]-2200).toFixed(1)+'px) rotate('+deg.toFixed(2)+'deg)'}
function fold(pg,p){
 var c=[W,H],e=p<.5?2*p*p:1-Math.pow(-2*p+2,2)/2;e=e*.6+p*.4;
 var t=[W-2.12*W*e,H-Math.sin(Math.PI*Math.min(1,p*1.04))*H*.20-p*6];
 var n=[c[0]-t[0],c[1]-t[1]],L=Math.hypot(n[0],n[1])||1;n=[n[0]/L,n[1]/L];
 var m=[(c[0]+t[0])/2,(c[1]+t[1])/2],box=[[0,0],[W,0],[W,H],[0,H]],deg=Math.atan2(n[1],n[0])*180/Math.PI;
 pg.style.clipPath=pg.style.webkitClipPath=clip(cut(box,m,n,-1));
 var gone=cut(box,m,n,1),d=2*(m[0]*n[0]+m[1]*n[1]);
 back.style.clipPath=back.style.webkitClipPath=clip(gone);
 back.style.transform='matrix('+[1-2*n[0]*n[0],-2*n[0]*n[1],-2*n[0]*n[1],1-2*n[1]*n[1],d*n[0],d*n[1]].map(function(v){return v.toFixed(5)}).join(',')+')';
 put($('#t-flapshade'),m,deg);put($('#t-undershade'),m,deg);put($('#t-overshade'),m,deg+180);
 var o=Math.min(1,p*6)*Math.min(1,(1-p)*5);under.style.opacity=o;over.style.opacity=o*.55;
}
function draw(y){
 var u=Math.max(0,Math.min(N-1,y/step)),i=Math.min(N-2,Math.floor(u)),f=u-i,p=f<HOLD?0:(f-HOLD)/(1-HOLD);if(u>=N-1){i=N-2;p=1}if(p>.985)p=1;
 var turning=p>.001&&p<.999,key=i+(p>.5?1:0);
 pages.forEach(function(g,j){var on=j===i&&p<.999||j===i+1&&p>.001;if(g.classList.contains('on')!==on)g.classList.toggle('on',on);g.style.zIndex=j===i?50:10;if(j!==i||!turning)g.style.clipPath=g.style.webkitClipPath='none';films(g,on&&inView,turning)});
 flap.style.visibility=under.style.visibility=over.style.visibility=turning?'visible':'hidden';
 if(turning)fold(pages[i],p);
 if(key!==shown){shown=key;pages.forEach(function(g,j){g.inert=j!==key})}
 if(!printed&&i===1&&p>.45){printed=1;fit();feed()}
}
function at0(){return nav-track.getBoundingClientRect().top}
var hint=0;
function tick(){if(!inView){running=false;return}
 var y=Math.max(0,at0()),d=y-cur;cur=Math.abs(d)<.4||Math.abs(d)>step*1.6?y:cur+d*.17;var v=cur;
 if(window.scrollY<4&&hint<1){hint+=1/210;v=step*(HOLD+(1-HOLD)*.13*Math.sin(Math.PI*Math.max(0,Math.min(1,(hint-.35)/.65))))}
 if(v!==last){last=v;draw(v)}requestAnimationFrame(tick)}
function wake(){if(inView&&!running){running=true;requestAnimationFrame(tick)}}
size();fit();addEventListener('resize',function(){size();fit()});
if(window.ResizeObserver&&document.getElementById('nav'))new ResizeObserver(function(){if(document.getElementById('nav').offsetHeight!==nav){size();fit()}}).observe(document.getElementById('nav'));
/* nothing runs while the paper is off screen */
if('IntersectionObserver' in window)new IntersectionObserver(function(e){inView=e[e.length-1].isIntersecting;last=-1;document.documentElement.classList.toggle('paper-open',inView);if(inView)wake();else pages.forEach(function(g){films(g,false)})}).observe(track);else{inView=true;wake()}
addEventListener('keydown',function(e){if(!inView||at0()>step*(N-1)+4)return;var k={ArrowRight:1,PageDown:1,ArrowLeft:-1,PageUp:-1}[e.key];if(!k||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;var y=at0(),i=Math.round(y/step)+k;if(i<0||i>=N)return;e.preventDefault();scrollTo({top:scrollY+i*step-y,behavior:'smooth'})});
draw(0);
})();
