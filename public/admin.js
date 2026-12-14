
const $=s=>document.querySelector(s);
const e=s=>String(s??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
let csrf='',current=null;
const say=t=>{$('#msg').textContent=t;$('#msg').hidden=!t};

async function api(path,method='GET',body){
 const raw=body instanceof Blob;
 const r=await fetch('/api/admin/'+path,{
  method,
  headers:{'x-csrf':csrf,...(body&&!raw?{'content-type':'application/json'}:{})},
  body:raw?body:body&&JSON.stringify(body)
 });
 const d=await r.json().catch(()=>({}));
 if(!r.ok)throw Error(d.error||'Request failed ('+r.status+')');
 return d;
}

const run=fn=>async ev=>{
 const b=ev?.target;
 if(b)b.disabled=true;
 try{await fn()}catch(x){say('Error: '+x.message)}
 finally{if(b)b.disabled=false;$('#bar').hidden=true}
};

async function upload(f){
 const u=await api('files','POST',{name:f.name,size:f.size});
 $('#bar').hidden=false;
 for(let n=0;n*u.chunk<f.size;n++){
  say(`Uploading ${f.name}…`);
  $('#bar').value=n*u.chunk/f.size;
  await api(`files/${u.id}/${n}`,'PUT',f.slice(n*u.chunk,(n+1)*u.chunk));
 }
 await api(`files/${u.id}/done`,'POST');
 return u.id;
}

async function sha1(f){
 if(f.size>300*1048576)return null;
 return [...new Uint8Array(await crypto.subtle.digest('SHA-1',await f.arrayBuffer()))]
  .map(b=>b.toString(16).padStart(2,'0')).join('');
}

const fields=['name','pkg','kind','category','description','tags'];

async function edit(id){
 current=id?await api('app/'+id):null;
 for(const k of fields)$('#'+k).value=current?.[k]??(k==='kind'?'app':'');
 $('#published').checked=!!current?.published;
 $('#icon').value=$('#shots').value='';
 $('#title').textContent=current?'Edit '+current.name:'New app';
 $('#vform').hidden=!current;
 $('#versions').innerHTML=current?
  current.versions.map(v=>`<div class="box">${e(v.version)} ${e(v.format)} <button data-del="versions/${v.id}">Delete</button></div>`).join('')+
  current.comments.map(c=>`<div class="box">${e(c.name)}: ${e(c.body)} <button data-del="comments/${c.id}">Delete comment</button></div>`).join('')
  :'';
 if(current){
  let saved=[];
  try{saved=JSON.parse(current.shots||'[]')}catch{}
  say(`Saved screenshots: ${saved.length}/8. Select more to add; existing screenshots will be kept.`);
 }
}

async function refresh(){
 const l=await api('apps');
 $('#apps').innerHTML=l.map(a=>
  `<div class="box"><b>${e(a.name)}</b> ${a.published?'Published':'Hidden'} | ⬇ ${a.downloads}<br><button data-edit="${a.id}">Edit</button> <button data-del="apps/${a.id}">Delete</button></div>`
 ).join('')||'No apps yet.';
}

document.addEventListener('click',ev=>{
 const {edit:id,del}=ev.target.dataset;
 if(id)run(async()=>{await edit(id);scrollTo(0,0)})();
 if(del){
  if(ev.target.textContent!=='Tap again to delete'){
   ev.target.textContent='Tap again to delete';
   return;
  }
  run(async()=>{
   await api(del,'DELETE');
   await edit(del.startsWith('apps')?null:current.id);
   await refresh();
   say('Deleted');
  })();
 }
});

$('#save').onclick=run(async()=>{
 const b={id:current?.id,published:$('#published').checked};
 for(const k of fields)b[k]=$('#'+k).value;
 if($('#icon').files[0])b.icon=await upload($('#icon').files[0]);
 let existing=[];
 try{existing=JSON.parse(current?.shots||'[]')}catch{}
 const selected=[...$('#shots').files];
 if(existing.length+selected.length>8)
  throw Error(`This app already has ${existing.length} screenshots. You can add only ${8-existing.length} more.`);
 const added=[];
 for(const f of selected)added.push(await upload(f));
 b.shots=[...existing,...added];
 const r=await api('apps','POST',b);
 await edit(r.id);
 await refresh();
 say('App saved. Existing screenshots were kept and new screenshots were added.');
});

$('#addv').onclick=run(async()=>{
 const f=$('#file').files[0];
 if(!f||!$('#version').value.trim())
  throw Error('Enter a version and choose an APK or XAPK');
 const b={app_id:current.id,sha1:await sha1(f),file:await upload(f)};
 if($('#obb').files[0])b.obb=await upload($('#obb').files[0]);
 for(const k of ['version','android','arch','changelog'])b[k]=$('#'+k).value;
 await api('versions','POST',b);
 for(const k of ['version','android','arch','changelog','file','obb'])$('#'+k).value='';
 await edit(current.id);
 say('Version uploaded');
});

$('#statsBtn').onclick=run(async()=>{
 const s=await api('stats');
 const t=(h,l)=>`<h3>${h}</h3>`+
  (l.map(x=>`<div>${e(x.k)}: ${x.c}</div>`).join('')||'No data yet');
 $('#stats').innerHTML=
  `<div class="box">Total views: ${s.total}<br>Today (UTC): ${s.today}<br>Last 24 hours: ${s.last24h}<br>Downloads: ${s.downloads}${t('Countries',s.countries)}${t('Most visited',s.pages)}${t('Downloads by app',s.apps)}<h3>Recent activity</h3>${s.recent.map(r=>`<div>${new Date(r.at*1000).toLocaleString()} ${r.type} ${e(r.path)} ${e(r.country)}</div>`).join('')}</div>`;
 $('#stats').hidden=false;
});

$('#newBtn').onclick=run(()=>edit(null));
$('#out').onclick=run(async()=>{
 await api('logout','POST');
 location.reload();
});

async function start(){
 try{
  csrf=(await api('me')).csrf;
  $('#login').hidden=true;
  $('#panel').hidden=false;
  say('');
  await refresh();
 }catch(x){
  $('#login').hidden=false;
  say(x.message);
 }
}

$('#go').onclick=run(async()=>{
 await api('login','POST',{password:$('#pw').value});
 $('#pw').value='';
 await start();
});

start();
