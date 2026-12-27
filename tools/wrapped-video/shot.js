const{chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path');
const D=__dirname,ty={js:'text/javascript',html:'text/html',woff2:'font/woff2',webp:'image/webp',png:'image/png'};
(async()=>{const s=http.createServer((q,r)=>{const f=path.join(D,q.url.split('?')[0].replace(/^\/$/,'/index.html'));if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':ty[f.split('.').pop()]||''});r.end(fs.readFileSync(f))}).listen(0);
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage({viewport:{width:1080,height:1920}});p.on('console',m=>/error|warn/i.test(m.type())&&console.log(m.text().slice(0,900)));p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto('http://127.0.0.1:'+s.address().port+'/');await p.waitForFunction('window.ready',null,{timeout:60000});
const mode=process.argv[2],o=process.argv[3];fs.mkdirSync(o,{recursive:true});
let ts=mode=='r'?(()=>{const[f,i,n,tot]=process.argv.slice(4).map(Number);const a=[];for(let k=i;k<tot;k+=n)a.push([k,(k+.0)/f]);return a})():process.argv[4].split(',').map(x=>[x,+x]);
const t0=Date.now();for(const[k,t]of ts){const f=`${o}/${mode=='r'?String(k).padStart(5,'0'):k}.jpg`;if(mode=='r'&&fs.existsSync(f))continue;const u=await p.evaluate(t=>grab(t),t);fs.writeFileSync(f+'.t',Buffer.from(u.split(',')[1],'base64'));fs.renameSync(f+'.t',f)}
console.log((Date.now()-t0)/ts.length,'ms/frame');await b.close();s.close()})();
