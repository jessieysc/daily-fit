// 讓網頁不用登入也能存資料：文字存在 localStorage，照片存在 IndexedDB，都只留在這台裝置。
{
const K='dw:',subs=new Set(),urls=new Map();
const idb=new Promise((ok,no)=>{const r=indexedDB.open('dw',1);r.onupgradeneeded=()=>r.result.createObjectStore('photos');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const tx=async(m,f)=>{const d=await idb;return new Promise((ok,no)=>{const t=d.transaction('photos',m),q=f(t.objectStore('photos'));t.oncomplete=()=>ok(q.result);t.onerror=t.onabort=()=>no(t.error)})};
const read=p=>{try{return JSON.parse(localStorage.getItem(K+p))??undefined}catch(e){return undefined}};
const list=c=>Object.keys(localStorage).filter(k=>k.startsWith(K+c+'/')).map(k=>k.slice(K.length));
const snap=p=>{const v=read(p);return {id:p.split('/').pop(),exists:v!==undefined,data:()=>v,metadata:{fromCache:false}}};
const tell=()=>subs.forEach(f=>f()),watch=f=>{subs.add(f);f();return()=>subs.delete(f)};
const db={doc:p=>({set:async v=>{localStorage.setItem(K+p,JSON.stringify(v));navigator.storage?.persist?.();tell()},delete:async()=>{localStorage.removeItem(K+p);tell()},onSnapshot:f=>watch(()=>f(snap(p)))}),
collection:c=>({onSnapshot:f=>watch(()=>f({docs:list(c).map(snap),metadata:{fromCache:false}}))})};
const put=async(id,b)=>{await tx('readwrite',s=>s.put(b,id));urls.set(id,URL.createObjectURL(b))};
const assets={upload:async b=>{const id='a'+Date.now()+Math.random().toString(36).slice(2,7);await put(id,b);return {id}},delete:async id=>{await tx('readwrite',s=>s.delete(id));urls.delete(id)}};
const save=async({filename,data})=>{const f=new File([data],filename,{type:filename.endsWith('.json')?'application/json':'text/csv'});
if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[f]}))try{return await navigator.share({files:[f]})}catch(e){if(e.name==='AbortError')throw e}
const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data]));a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4)};
const loaded=(async()=>{const ks=await tx('readonly',s=>s.getAllKeys()),vs=await tx('readonly',s=>s.getAll());ks.forEach((k,i)=>urls.set(k,URL.createObjectURL(vs[i])))})().catch(()=>{});
window.photoUrl=id=>urls.get(id)||'';
window.claude={use:async n=>{await loaded;return {db,assets,downloads:{save}}[n]||null}};
addEventListener('storage',tell);
if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));

addEventListener('DOMContentLoaded',()=>{
const m=document.getElementById('bkM'),say=t=>m.textContent=t;
document.getElementById('bkS').onclick=async()=>{try{const docs={},photos={};['days','settings','plan','photos'].flatMap(list).forEach(p=>docs[p]=read(p));
const ks=await tx('readonly',s=>s.getAllKeys()),vs=await tx('readonly',s=>s.getAll());
for(let i=0;i<ks.length;i++)photos[ks[i]]=await new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(vs[i])});
await save({filename:'daily-fit-backup.json',data:JSON.stringify({v:1,docs,photos})});say('備份檔做好了，請存到「檔案」或雲端。')}catch(e){if(e.name==='AbortError')return say('已取消，還沒有存備份。');say('備份沒有成功，請再試一次。')}};
document.getElementById('bkF').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const j=JSON.parse(await f.text());if(j.v!==1)throw 0;
for(const [id,u] of Object.entries(j.photos||{}))if(/^data:image\/jpeg;base64,/.test(u))await put(id,new Blob([Uint8Array.from(atob(u.split(',')[1]),c=>c.charCodeAt(0))],{type:'image/jpeg'}));
let n=0;for(const [p,v] of Object.entries(j.docs||{}))if(/^(days|settings|plan|photos)\/[\w-]+$/.test(p)&&v&&typeof v==='object'){localStorage.setItem(K+p,JSON.stringify(v));if(p.startsWith('days/'))n++}
tell();const ph=Object.keys(j.photos||{}).length;say(`已還原 ${n} 天的紀錄${ph?`、${ph} 張照片`:''}。`)}catch(x){say('讀不到這個檔案，請選之前存的備份檔。')}};
});
}
