const fs=require('fs'),assert=require('node:assert/strict'),vm=require('node:vm'),crypto=require('node:crypto'),path=require('node:path');
const root=path.resolve(__dirname,'..'),html=fs.readFileSync(path.join(root,'index.html'),'utf8'),sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');let count=0;
function ok(x,msg){assert.ok(x,msg);count++;}function eq(a,b){assert.equal(a,b);count++;}
const scripts=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
for(const [_,attrs,body] of scripts){if(!/\bsrc=/.test(attrs)&&body.trim()){new vm.Script(body);ok(html.includes('sha256-'+crypto.createHash('sha256').update(body).digest('base64')),'CSP hash');}}
new vm.Script(sw);count++;
const hashes=Object.fromEntries([...sw.matchAll(/"(\.\/[^"]+)": "([a-f0-9]{64})"/g)].map(m=>[m[1],m[2]]));
for(const [file,expected] of Object.entries(hashes))eq(crypto.createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex'),expected);
eq(JSON.parse(fs.readFileSync(path.join(root,'version.json'))).version,'5.0.9');ok(sw.includes('v509-20261130'),'cache build');ok(html.includes('Wallet-PRO 5.0.9 TEST'),'title');
for(const key of ['lamiabp_pro_data_v1','lamiabp_pro_prefs_v1','walletpro_simple_v2','LannaSmartTrends','LannaWidget93','LannaChart97','OneSignalSDK.page.js'])ok(html.includes(key),key);
const core=scripts.find(x=>x[2].includes('const W93 =')).at(2);const ctx=vm.createContext({window:{},document:{getElementById:()=>null},t:(it,en)=>it});
// independent E71 module; no DOM actions until invoked
vm.runInContext(core.slice(0,core.indexOf('(function() {')),ctx);const R=ctx.window.LannaE71;
eq(R.next('2024-01-31',{freq:'monthly'},1),'2024-02-29');eq(R.next('2025-01-31',{freq:'monthly'},2),'2025-03-31');eq(R.next('2025-01-31',{freq:'monthly'},1),'2025-02-28');eq(R.next('2024-02-29',{freq:'yearly'},1),'2025-02-28');eq(R.next('2025-12-30',{freq:'custom',days:3},1),'2026-01-02');eq(R.next('2025-02-30',{freq:'monthly'},1),null);ok(!R.valid({freq:'custom',days:0}),'reject invalid cadence');
const calc=core.slice(core.indexOf('    function calculate(formula'),core.indexOf('    function evaluate(w,stack'));vm.runInContext(calc+'\nthis.calculate=calculate;',ctx);const f=ctx.calculate, resolver=k=>({v:k==='A'?100:25,u:'€'});eq(f('2+3*4',resolver,false).v,14);eq(f('A-B',resolver,false).v,75);eq(f('A/B',resolver,true).v,400);eq(f('RADICE(81)',resolver,false).v,9);eq(f('2^3^2',resolver,false).v,512);assert.throws(()=>f('1/0',resolver,false));count++;assert.throws(()=>f('A+1',resolver,false));count++;assert.throws(()=>f('alert(1)',resolver,false));count++;
console.log('PASS '+count+' controlli (sintassi, CSP, cache, struttura, ricorrenze e formule).');
