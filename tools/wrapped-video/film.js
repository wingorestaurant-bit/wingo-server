import * as T from './three.module.min.js';
const W=1080,H=1920,FOV=40,DUR=21;
let S=7;const R=()=>{S=(S*16807)%2147483647;return S/2147483647},rr=(a,b)=>a+(b-a)*R();
const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),ss=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x)},out=x=>1-Math.pow(1-cl(x),4);
await Promise.all([document.fonts.load('100px B'),document.fonts.load('700 40px A')]);
const q=new URLSearchParams(location.search);
const g=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});g.setPixelRatio(1);g.setSize(W,H);g.outputColorSpace=T.LinearSRGBColorSpace;g.autoClear=false;document.body.append(g.domElement);
const sc=new T.Scene(),cam=new T.PerspectiveCamera(FOV,W/H,.5,3000);
const tx=u=>new Promise(r=>new T.TextureLoader().load(u,t=>{t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=4;t.flipY=true;r(t)}));
const [atlas,hero]=await Promise.all([tx('atlas.webp'),tx('hero.webp')]);
const logo=await new Promise(r=>{const i=new Image;i.onload=()=>r(i);i.src='logo.png'});

/* true to scale: every heap's volume is its wing count */
const heap=(n,x,z)=>{const V=n*.3,Rr=Math.cbrt(V/1.35);return{x,z,R:Rr,H:Rr*1.5,s:rr(0,9)}};
const P=[heap(9000,0,0),heap(17080,2,-34),heap(228060,-36,-100),heap(344925,37,-128)];
P[0].R=8.2;P[0].H=8.6;
const hh=(x,y)=>{const v=Math.sin(x*127.1+y*311.7)*43758.5453;return v-Math.floor(v)},vn=(x,y)=>{const i=Math.floor(x),j=Math.floor(y);let f=x-i,g=y-j;f=f*f*(3-2*f);g=g*g*(3-2*g);return(hh(i,j)*(1-f)+hh(i+1,j)*f)*(1-g)+(hh(i,j+1)*(1-f)+hh(i+1,j+1)*f)*g};
const prof=(p,u,a)=>{const k=Math.max(0,1-u);const X=Math.cos(a)*u,Y=Math.sin(a)*u;const l=(.10*(vn(X*2.6+p.s,Y*2.6)-.5)+.075*(vn(X*6+p.s*3,Y*6)-.5)+.035*(vn(X*14,Y*14+p.s)-.5))*Math.min(1,u*5+.25)*Math.min(1,k*4);
  return Math.pow(k,1.1)*.98-.05*Math.exp(-u*u*90)+l};
const nrm=(p,r,a)=>{const e=.02,u=r/p.R;const d=(prof(p,u+e,a)-prof(p,Math.max(0,u-e),a))*p.H/((u<e?u+e:2*e)*p.R);const da=(prof(p,u,a+.06)-prof(p,u,a-.06))*p.H/(.12*Math.max(r,1));
  const n=new T.Vector3(-d*Math.cos(a)+da*Math.sin(a),1,-d*Math.sin(a)-da*Math.cos(a));return n.normalize()};
const I=[];// x y z size | rot cell heap tint | nx ny nz ao | tLand spin g mode
const put=(x,y,z,s,h,n,ao,t=-9,g=30,mode=0)=>I.push([x,y,z,s,rr(0,6.28),Math.floor(R()*9),h,rr(-1,1),n.x,n.y,n.z,ao,t,rr(-7,7),g,mode]);
const up=new T.Vector3(0,1,0);
// one order: eight friends for the hero
const nine=[[-1.25,.55,.35],[1.2,.5,.45],[-.72,.42,1.25],[.62,.45,1.35],[-1.75,.55,-.7],[1.8,.55,-.6],[-.55,.62,-1.3],[.75,.62,-1.4]];
nine.forEach((p,i)=>put(p[0],p[1],p[2],1.25,0,new T.Vector3(-.2,.8,.5).normalize(),1,[1.3,1.42,1.62,1.74,1.9,2.02,2.2,2.32][i],22,1));
// Feb 8: a full heap, built from the inside out
{const p=P[0];for(let i=0;i<5200;i++){const k=Math.cbrt(R()),a=rr(0,6.283),u=Math.pow(R(),.6);const y=prof(p,u,a)*p.H*k;const r=u*p.R*k;if(k<.25)continue;
 const n=nrm(p,Math.max(.4,u*p.R),a);if(n.z<-.45&&k>.5)continue;put(Math.cos(a)*r,Math.max(.35,y-.1),Math.sin(a)*r,rr(1.1,1.35),0,n,rr(.62,1),2.7+2.35*Math.pow(k,1.3)+rr(-.12,.12),R()<.2?95:26,0)}}
// the store mountains
const N=[0,15000,42000,56000];
for(let h=1;h<4;h++){const p=P[h];for(let i=0;i<N[h];){const a=rr(-.35,3.49),u=Math.sqrt(R())*1.0;const r=u*p.R;const n=nrm(p,Math.max(.5,r),a);i++;const d=Math.pow(R(),1.6);
  const y=prof(p,u,a)*p.H-d*[1,1.1,1.8,1.9][h];put(p.x+Math.cos(a)*r,Math.max(.35,y),p.z+Math.sin(a)*r,rr(1.1,1.4)*[1,1,1.55,1.6][h],h,n,1-.68*d)}
 for(let i=0;i<p.R*22;i++){const a=rr(-.3,3.44),r=p.R*(1+.28*Math.pow(R(),2.6));put(p.x+Math.cos(a)*r,.35,p.z+Math.sin(a)*r,1.2,h,up,.8)}}
// still raining on every peak
const T0=[0,5.6,8.0,11.7],T1=[0,8.6,11.2,17.6];
for(let h=1;h<4;h++){const p=P[h];for(let i=0;i<[0,420,900,1900][h];i++){const a=rr(-.3,3.44),u=Math.pow(R(),1.1)*.8,r=u*p.R,n=nrm(p,Math.max(.5,r),a);
 put(p.x+Math.cos(a)*r,prof(p,u,a)*p.H+.4,p.z+Math.sin(a)*r,rr(1.15,1.5)*[0,1,1.15,1.2][h],h,n,1,rr(T0[h],T1[h]),[0,45,95,115][h],2)}}
// close to the lens
const near=[];
const geo=new T.InstancedBufferGeometry();geo.setAttribute('position',new T.BufferAttribute(new Float32Array([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0]),3));geo.setIndex([0,1,2,0,2,3]);
['a','b','c','d'].forEach((k,j)=>{const f=new Float32Array(I.length*4);I.forEach((v,i)=>{for(let m=0;m<4;m++)f[i*4+m]=v[j*4+m]});geo.setAttribute(k,new T.InstancedBufferAttribute(f,4))});
geo.instanceCount=I.length;
const U={far:{value:0},t:{value:0},L:{value:[0,0,0,0]},m:{value:atlas},M:{value:1},eye:{value:new T.Vector3},fog:{value:new T.Vector3(.02,.011,.007)},fd:{value:500}};
const tone=`vec3 tone(vec3 c){c*=1.05;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}`;
const mat=new T.ShaderMaterial({uniforms:U,alphaToCoverage:true,side:T.DoubleSide,vertexShader:`
attribute vec4 a,b,c,d;uniform float t,M,L[4],far;uniform vec3 eye;varying vec2 u;varying vec3 l;varying float dk;varying float vy;
void main(){vec3 p=a.xyz;float dt=d.x-t,ro=b.x,s=a.w;float air=0.;
 if(dt>0.){float f=dt*(d.z*.55)+.5*d.z*dt*dt;p.y+=f;ro+=dt*d.y;air=1.;if(dt>1.7||(b.z<.5&&d.z>25.&&d.z<27.))s=0.;}
 else if(d.z>25.&&d.z<27.&&dt>-.12){s*=min(1.,-dt/.12);}
 else if(d.w==1.&&dt>-.4){float k=-dt/.4;p.y+=abs(sin(k*6.283))*(1.-k)*.34;ro+=sin(k*9.)*(1.-k)*.25;}
 p.y*=M;if(b.z>.5&&far<.5)s=0.;
 vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),V=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
 vec2 q=position.xy*s;float C=cos(ro),Q=sin(ro);q=vec2(C*q.x-Q*q.y,Q*q.x+C*q.y);
 u=(vec2(mod(b.y,3.),2.-floor(b.y/3.))+position.xy+.5)*(682./2048.);u.y+=2./2048.;
 int h=int(b.z);float li=h==0?L[0]:h==1?L[1]:h==2?L[2]:L[3];
 vec3 n=c.xyz,e=normalize(eye-p);
 float key=max(0.,dot(n,normalize(vec3(-.62,.62,.52)))),fill=max(0.,dot(n,normalize(vec3(.5,.3,.8))));
 float rim=pow(1.-max(0.,dot(n,e)),3.)*max(0.,dot(n,normalize(vec3(.9,.35,-.3))));
 l=(vec3(1.,.86,.7)*key*2.0+vec3(.55,.3,.2)*fill*.3+vec3(1.,.42,.16)*rim*3.4+vec3(.13,.09,.08))*c.w;
 if(d.w==1.)l=mix(l,vec3(.95,.86,.76)*c.w,.6);
 if(air>0.)l=vec3(1.05,.92,.78);
 l*=li*(1.+b.w*.17);l.g*=1.-b.w*.05;
 vec4 w=viewMatrix*vec4(p,1.);dk=-w.z;vy=p.y;
 gl_Position=projectionMatrix*(w+vec4(q.x,q.y*M,0.,0.));}`,
fragmentShader:`uniform sampler2D m;uniform vec3 fog;uniform float fd,M;varying vec2 u;varying vec3 l;varying float dk,vy;${tone}
void main(){vec4 x=texture2D(m,u);float al=x.a;float aa=(al-.42)/max(fwidth(al),.0001)+.5;if(aa<.05)discard;
 vec3 c=pow(x.rgb,vec3(2.35))*l*vec3(1.05,.83,.66);c=mix(fog,c,exp(-dk/fd));if(M<0.)c*=.55*exp(vy*.09);gl_FragColor=vec4(tone(c),clamp(aa,0.,1.));}`});
const wings=new T.Mesh(geo,mat);wings.frustumCulled=false;sc.add(wings);
// dark cores so no gaps show through
const cores=[1,2,3].map(h=>{const p=P[h],A=72,B=30,v=[],ix=[];for(let j=0;j<=B;j++)for(let i=0;i<=A;i++){const a=i/A*6.2832,u=j/B;v.push(p.x+Math.cos(a)*u*p.R,Math.max(0,prof(p,u,a)*p.H-1),p.z+Math.sin(a)*u*p.R)}
 for(let j=0;j<B;j++)for(let i=0;i<A;i++){const k=j*(A+1)+i;ix.push(k,k+1,k+A+1,k+1,k+A+2,k+A+1)}
 const G=new T.BufferGeometry();G.setAttribute('position',new T.Float32BufferAttribute(v,3));G.setIndex(ix);const m=new T.MeshBasicMaterial({color:0x120603,side:T.DoubleSide});const x=new T.Mesh(G,m);sc.add(x);return x});
// floor: light pools, contact shade, soft reflection from below
const FU={cd:{value:5},L:U.L,fog:U.fog,t:U.t,fd:U.fd,H:{value:P.map(p=>new T.Vector4(p.x,p.z,p.R,p.H))},w9:{value:0},hy:{value:0},grow:{value:0},pool:{value:1}};
const floor=new T.Mesh(new T.PlaneGeometry(4000,4000).rotateX(-Math.PI/2),new T.ShaderMaterial({uniforms:FU,transparent:true,depthWrite:false,vertexShader:`varying vec3 p;varying float dk;void main(){p=position;vec4 w=viewMatrix*vec4(p,1.);dk=-w.z;gl_Position=projectionMatrix*w;}`,
fragmentShader:`uniform float cd,L[4],w9,fd,hy,grow,pool;uniform vec4 H[4];uniform vec3 fog;varying vec3 p;varying float dk;${tone}
float hs(vec2 q){return fract(sin(dot(q,vec2(12.98,78.23)))*43758.5);}float no(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y);}
void main(){vec3 c=vec3(0.);float sh=1.;
 float d0=length(p.xz-vec2(.0,.6));c+=vec3(.17,.08,.036)*L[0]*pool*exp(-d0*d0/mix(30.,520.,clamp((pool-1.)/.8,0.,1.)));
 sh*=1.-.85*hy*exp(-dot(p.xz*vec2(1.,1.5),p.xz*vec2(1.,1.5))*3.2);
 if(grow>0.)sh*=1.-.75*(1.-smoothstep(8.2*grow,8.2*grow+2.5,length(p.xz)));
 for(int i=1;i<4;i++){float r=length(p.xz-H[i].xy)/H[i].z;c+=vec3(.19,.085,.036)*L[i]*exp(-r*r*.42);sh*=1.-.8*L[i]*(1.-smoothstep(1.,1.22,r));}
 c*=sh*(.86+.28*no(p.xz*1.7)*no(p.xz*.23));c=mix(fog,c,exp(-dk/fd));gl_FragColor=vec4(tone(c),.88*(1.-smoothstep(cd*1.02,cd*2.1,dk)));}`}));floor.renderOrder=2;sc.add(floor);
const mk=(op)=>{const m=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({uniforms:{m:{value:hero},k:{value:1},M:{value:op}},transparent:true,vertexShader:`varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform sampler2D m;uniform float k,M;varying vec2 u;void main(){vec4 x=texture2D(m,u);if(x.a<.03)discard;vec3 c=x.rgb*k;if(M<0.)c*=.42*smoothstep(.75,0.,u.y);gl_FragColor=vec4(c,x.a);}`}));sc.add(m);return m};
const hA=888/1440,HH=2.0,h1=mk(1),h2=mk(-1);h1.renderOrder=3;h2.renderOrder=1;
// backdrop
const BU={k:{value:0},y:{value:0},x:{value:0},w:{value:1}};
const back=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:{...BU,fog:U.fog},depthTest:false,depthWrite:false,vertexShader:`varying vec2 u;void main(){u=position.xy;gl_Position=vec4(position.xy,1.,1.);}`,
fragmentShader:`uniform float k,y,x,w;uniform vec3 fog;varying vec2 u;${tone}void main(){vec2 d=(u-vec2(x,y))*vec2(.75,1.25)/w;float g=exp(-dot(d,d)*1.5);gl_FragColor=vec4(tone(fog+vec3(.17,.05,.014)*k*g),1.);}`}));back.renderOrder=-9;back.frustumCulled=false;sc.add(back);
// dust in the light
const dn=500,dp=new Float32Array(dn*3),ds=new Float32Array(dn);for(let i=0;i<dn;i++){dp[i*3]=rr(-1,1);dp[i*3+1]=rr(-1,1);dp[i*3+2]=rr(0,1);ds[i]=R()}
const dg=new T.BufferGeometry();dg.setAttribute('position',new T.BufferAttribute(dp,3));dg.setAttribute('s',new T.BufferAttribute(ds,1));
const dust=new T.Points(dg,new T.ShaderMaterial({uniforms:{t:U.t,k:BU.k},transparent:true,depthTest:false,blending:T.AdditiveBlending,vertexShader:`attribute float s;uniform float t;varying float o;void main(){vec3 p=position;p.x+=sin(t*.5+s*40.)*.06;p.y=mod(p.y+t*(.02+s*.05)+1.,2.)-1.;o=(.35+.65*sin(t*2.+s*90.))*s;gl_Position=vec4(p.xy,0.,1.);gl_PointSize=2.+s*s*9.;}`,
fragmentShader:`uniform float k;varying float o;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(1.,.62,.3)*max(0.,o)*.3*k*smoothstep(1.,0.,d),1.);}`}));dust.frustumCulled=false;dust.renderOrder=8;sc.add(dust);
// type: numbers stand inside the scene, so wings fall in front of them
{const c=document.createElement('canvas');c.width=logo.width;c.height=logo.height;const x=c.getContext('2d');x.drawImage(logo,0,0);x.globalCompositeOperation='source-in';x.fillStyle='#fff4e0';x.fillRect(0,0,c.width,c.height);var logoW=c}
const layer=(near)=>{const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d'),t=new T.CanvasTexture(c);t.generateMipmaps=false;t.minFilter=T.LinearFilter;
 const m=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:{m:{value:t},z:{value:0}},transparent:true,depthWrite:false,depthTest:!near,premultipliedAlpha:true,vertexShader:`uniform float z;varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,z,1.);}`,fragmentShader:`uniform sampler2D m;varying vec2 u;void main(){vec4 c=texture2D(m,u);if(c.a<.004)discard;gl_FragColor=c;}`,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor}));
 m.frustumCulled=false;m.renderOrder=near?9:4;sc.add(m);t.premultiplyAlpha=true;return{x,t,m}};
const big=layer(false),cap=layer(true);

/* ---- timeline: every cut sits on a music hit ---- */
// t, target xyz, distance, pitch, yaw
const K=[[0,0,1.22,0,3.95,.03,.0],[1.25,0,1.24,0,4.3,.05,.03],[2.4,0,1.55,0,8.4,.22,.08],[3.1,0,2.0,0,14,.24,.10],[3.8,0,3.6,0,25,.2,.15],[4.9,0,4.8,0,31,.14,.2],[5.9,0,5.2,0,33,.12,.22],
 [6.6,2,12,-30,56,.08,.10],[8.2,2,12.5,-32,62,.07,.0],[9.0,-34,30,-98,126,.05,-.24],[10.4,-33,31,-98,137,.045,-.2],[11.9,35,33,-126,122,.03,.22],[12.6,37,34,-126,130,.03,.25],[14.35,37,35,-126,142,.035,.2],[15.2,3,31,-112,222,.075,.03],[17.6,2,32,-110,240,.085,-.02]];
const K2=[[17.6,0,1.2,0,6.9,.05,0],[18.7,0,1.15,0,6.7,.05,0],[21,0,1.05,0,7.3,.05,0]];
const sp=(K,i,t)=>{let j=0;while(j<K.length-2&&t>K[j+1][0])j++;const a=K[j],b=K[j+1],f=k=>i==4?Math.log(k[4]):k[i];const h=b[0]-a[0];
 const sl=(m)=>{if(m<=0||m>=K.length-1)return 0;const l=(f(K[m])-f(K[m-1]))/(K[m][0]-K[m-1][0]),r=(f(K[m+1])-f(K[m]))/(K[m+1][0]-K[m][0]);return l*r<=0?0:2*l*r/(l+r)};
 const x=cl((t-a[0])/h),x2=x*x,x3=x2*x;const v=(2*x3-3*x2+1)*f(a)+(x3-2*x2+x)*h*sl(j)+(-2*x3+3*x2)*f(b)+(x3-x2)*h*sl(j+1);return i==4?Math.exp(v):v};
const flick=(t,a)=>t<a?0:t<a+.05?1.5:t<a+.1?.35:1+.45*Math.exp(-(t-a-.1)*5);
const hits=[[6.1,.5],[8.5,.8],[12.1,1.6],[13,.5],[13.6,.5],[14.2,.4],[14.5,1.1],[15.4,.4],[16,.4],[16.6,.4],[18.7,.5]];
const comma=n=>Math.round(n).toLocaleString('en-US');
const TXT=[// in,out,big,caption lines,y,size
 [.1,1.75,()=>'1',['One wing.'],330,430],
 [2.0,3.65,()=>'9',['One order.','Probably Buffalo.'],330,430],
 [3.8,5.95,t=>comma(432*out((t-3.8)/1.05)),['orders on February 8.','Our craziest day of the year.'],330,430],
 [6.1,8.3,t=>comma(17000*out((t-6.1)/.8))+'+',['Winnipeg.','Open since November.'],300,380],
 [8.5,10.6,t=>comma(228000*out((t-8.5)/.8))+'+',['East Regina.'],300,380],
 [10.75,11.95,()=>'',['And then there’s','Albert Street.'],330,0],
 [12.1,14.35,t=>comma(344000*out((t-12.1)/.7))+'+',['Albert Street.'],290,390],
 [14.5,17.6,t=>comma(344000+246000*out((t-14.5)/.7))+'+',['wings in 2026.','You ate every one of them.'],290,400],
 [17.75,18.68,()=>'0',['wings in 2027. So far.'],330,430],
 [18.7,99,()=>'1',['We’re hungry again.'],330,430]];
const soft=[];{const c0=atlas.image,C=682;for(let i=0;i<5;i++){const c=document.createElement('canvas');c.width=c.height=620;const x=c.getContext('2d');x.filter='blur(15px) brightness(.8)';x.drawImage(c0,(i*2%9%3)*C,Math.floor(i*2%9/3)*C,C,C,70,70,480,480);soft.push(c)}}
const LENS=[];for(const[a,n]of[[6.1,4],[8.5,6],[12.1,11],[14.5,8]])for(let i=0;i<n;i++)LENS.push({t:a+i*.14+rr(0,.12),x:i%2?rr(-150,20):rr(1060,1230),s:rr(420,760),k:i%5,r:rr(0,6),v:rr(-3,3)});
const draw=t=>{for(const l of[big,cap])l.x.clearRect(0,0,W,H);
 for(const[a,b,f,c,y,s]of TXT){if(t<a||t>b)continue;const o=Math.min(1,(t-a)/.07)*(b>90?1:cl((b-t)/.12)),e=out((t-a)/.55),x=big.x;const cut=a>14&&a<15||a>17;
  const st=f(t);if(st){x.save();x.globalAlpha=o;x.textAlign='center';x.textBaseline='middle';let z=s;x.font=z+'px B';const w=x.measureText(st.replace(/\d/g,'0')).width;const mx=960;if(w>mx)z*=mx/w;
   x.font=z+'px B';x.translate(W/2,y+20);const k=1+.22*(1-e);x.scale(k,k*1.12);const gr=x.createLinearGradient(0,-z*.4,0,z*.4);gr.addColorStop(0,'#fff6e2');gr.addColorStop(.55,'#ffdfae');gr.addColorStop(1,'#f0a24a');x.shadowColor='rgba(255,120,30,.45)';x.shadowBlur=70;x.fillStyle=gr;x.fillText(st,0,0);x.shadowBlur=0;x.restore();}
  const n=cap.x;n.save();n.globalAlpha=o*cl((t-a-.12)/.2);n.textAlign='center';n.textBaseline='middle';n.shadowColor='rgba(0,0,0,.75)';n.shadowBlur=26;
  const cy=s?y+ (s>=420?262:s*.5+52):y;c.forEach((q,i)=>{n.font=(s?(i?'700 54px A':'700 74px A'):'700 104px A');n.fillStyle=i&&s?'#e9b98a':'#fff4e0';n.fillText(q,W/2,cy+i*(s?80:124)+(1-e)*24)});n.restore();
 }
 for(const w of LENS){const e=t-w.t;if(e<0||e>.75)continue;const n=cap.x,y=-400+e*2600+e*e*1900;for(let j=0;j<3;j++){n.save();n.globalAlpha=.42;n.translate(w.x,y-j*26);n.rotate(w.r+w.v*e);n.drawImage(soft[w.k],-w.s/2,-w.s/2,w.s,w.s);n.restore()}}
 if(t>19.1){const n=cap.x,o=out((t-19.1)/.5),w=440,h=w*logo.height/logo.width;n.save();n.globalAlpha=o;n.drawImage(logoW,(W-w)/2,1620-h/2+(1-o)*30,w,h);n.restore()}
 big.t.needsUpdate=cap.t.needsUpdate=true};
window.seek=t=>{const end=t>=17.6;U.t.value=t;const k=end?K2:K;let tg=new T.Vector3(sp(k,1,t),sp(k,2,t),sp(k,3,t)),d=sp(k,4,t),pi=sp(k,5,t),ya=sp(k,6,t);
 let sx=0,sy=0;for(const[a,m]of hits)if(t>=a&&t<a+.7){const e=Math.exp(-(t-a)*7)*m*.006*d;sx+=Math.sin((t-a)*70)*e*.6;sy+=Math.cos((t-a)*83)*e}
 cam.position.set(tg.x+Math.sin(ya)*Math.cos(pi)*d,tg.y+Math.sin(pi)*d,tg.z+Math.cos(ya)*Math.cos(pi)*d);cam.up.set(0,1,0);cam.lookAt(tg);
 // keep the type in the top third: slide the picture down
 const dn=end?.03:sp([[0,.13],[2,.13],[4.9,.12],[8,.12],[12,.10],[21,.10]],1,t);cam.near=Math.max(.3,d*.08);cam.far=d*6+600;cam.updateProjectionMatrix();cam.projectionMatrix.elements[9]+=dn*2*.6;cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
 cam.position.x+=sx;cam.position.y+=sy;cam.updateMatrixWorld();U.eye.value.copy(cam.position);
 const L=U.L.value;L[0]=end?0:ss(-.15,.12,t)*(1-.55*ss(6.1,7,t))*(1-.6*ss(10.6,11.4,t));const tz=.0;const dip=1-.93*ss(10.55,11.3,t)*(t<12.1?1:0);
 L[1]=flick(t,6.1)*(t<12.1?dip:.9);L[2]=t<8.5?.018*ss(6.4,7.6,t):flick(t,8.5)*(t<12.1?dip:.88);L[3]=t<12.1?.014*ss(9,11,t):flick(t,12.1);
 if(end){L[0]=t<18.7?.32:flick(t,18.7)*1;L[1]=L[2]=L[3]=0}
 FU.cd.value=d;U.fd.value=Math.max(500,d*4);
 U.far.value=t>6.02?1:0;wings.visible=!end;cores.forEach((c,i)=>{c.visible=!end&&t>6.02;const l=L[i+1];c.material.color.setRGB(.2*l+.012,.07*l+.007,.025*l+.005)});
 FU.pool.value=t>3.4&&!end?1+.8*ss(2.6,3.8,t):1;FU.grow.value=end?0:ss(2.7,5.0,t);
 let hy=0;if(end){const q=18.7-t;hy=q>0?q*8+.5*30*q*q:0;if(q<0&&q>-.4){const m=-q/.4;hy=Math.abs(Math.sin(m*6.283))*(1-m)*.22}}
 FU.hy.value=(end?cl(1-hy/3):1)*(t>5?0:1);
 for(const m of[h1,h2]){m.visible=t<5.6||end&&hy<9;const s=m==h1?1:-1;m.scale.set(HH*hA,HH*s,1);m.position.set(0,s*(HH/2-.05+hy),0);m.rotation.y=ya;m.material.uniforms.k.value=(end?(t<18.7?.6:cl(L[0],0,1.12)):ss(-.15,.15,t))*(t<5?1:1)}
 h1.material.depthWrite=false;
 const lit=end?(t<18.7?.12:.75*L[0]):t<6.1?.75*L[0]:Math.max(L[1]*.7*(t<8.5),L[2]*.9,L[3]*1.15);BU.k.value=lit;BU.w.value=t>12&&!end?1.12:1;
 const hz=new T.Vector3(tg.x,tg.y*.9,tg.z).project(cam);BU.y.value=hz.y+.12;BU.x.value=0;
 // depth of the big numbers: just behind the pile being shown
 const zd=(end?d+1.5:t<3.7?d+1.5:t<6?d-7:t<8.4?d-9:t<12?d-24:d+(t<14.5?-30:-60));const v=new T.Vector4(0,0,-zd,1).applyMatrix4(cam.projectionMatrix);big.m.material.uniforms.z.value=v.z/v.w;
 draw(t);g.setRenderTarget(null);g.clear();
 U.M.value=1;back.visible=true;floor.visible=false;
 // reflection first, then floor, then the real thing
 const vis=[wings,h1,h2,...cores,dust,big.m,cap.m,back,floor].map(m=>[m,m.visible]);const only=(...a)=>vis.forEach(([m,o])=>m.visible=o&&a.includes(m));
 vis[vis.length-1][1]=true;only(back);g.render(sc,cam);
 U.M.value=-1;only(wings,h2);g.render(sc,cam);g.clearDepth();
 U.M.value=1;only(floor);g.render(sc,cam);
 only(wings,h1,...cores,big.m,cap.m,dust);g.render(sc,cam);vis.forEach(([m,o])=>m.visible=o)};
window.grab=t=>{seek(t);return g.domElement.toDataURL('image/jpeg',.95)};window.DUR=DUR;window.count=I.length;window.ready=1;
