// [search, games, apps, top charts, download]
const L={en:['English','Search name or package ID','Games','Apps','Top Charts','Download'],
ur:['اردو','نام یا پیکیج تلاش کریں','گیمز','ایپس','ٹاپ چارٹس','ڈاؤن لوڈ'],
hi:['हिन्दी','नाम या पैकेज खोजें','गेम','ऐप','टॉप चार्ट','डाउनलोड'],
ar:['العربية','ابحث بالاسم أو الحزمة','ألعاب','تطبيقات','الأكثر رواجًا','تنزيل'],
bn:['বাংলা','নাম বা প্যাকেজ খুঁজুন','গেম','অ্যাপ','শীর্ষ তালিকা','ডাউনলোড'],
es:['Español','Buscar nombre o paquete','Juegos','Apps','Rankings','Descargar'],
fr:['Français','Nom ou identifiant','Jeux','Applis','Classements','Télécharger'],
de:['Deutsch','Name oder Paket suchen','Spiele','Apps','Charts','Herunterladen'],
pt:['Português','Buscar nome ou pacote','Jogos','Apps','Rankings','Baixar'],
ru:['Русский','Поиск по названию или пакету','Игры','Приложения','Топы','Скачать'],
zh:['中文','搜索名称或包名','游戏','应用','排行榜','下载'],
ja:['日本語','名前・パッケージ検索','ゲーム','アプリ','ランキング','ダウンロード'],
ko:['한국어','이름 또는 패키지 검색','게임','앱','인기 차트','다운로드'],
id:['Indonesia','Cari nama atau paket','Game','Aplikasi','Tangga Teratas','Unduh'],
tr:['Türkçe','Ad veya paket ara','Oyunlar','Uygulamalar','Listeler','İndir'],
it:['Italiano','Cerca nome o pacchetto','Giochi','App','Classifiche','Scarica'],
vi:['Tiếng Việt','Tìm tên hoặc gói','Trò chơi','Ứng dụng','Xếp hạng','Tải xuống'],
th:['ไทย','ค้นหาชื่อหรือแพ็กเกจ','เกม','แอป','อันดับ','ดาวน์โหลด'],
fa:['فارسی','جستجوی نام یا بسته','بازی‌ها','برنامه‌ها','برترین‌ها','دانلود'],
ms:['Melayu','Cari nama atau pakej','Permainan','Aplikasi','Carta Teratas','Muat turun'],
nl:['Nederlands','Zoek naam of pakket','Games','Apps','Toplijsten','Downloaden'],
sw:['Kiswahili','Tafuta jina au kifurushi','Michezo','Programu','Chati','Pakua']};
const $=s=>document.querySelector(s);
const e=s=>String(s??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const mb=n=>(n/1048576).toFixed(1)+' MB';
let lang='en',apps=[],genre='';
try{lang=localStorage.lang in L?localStorage.lang:'en'}catch{}
const T=i=>L[lang][i];
async function api(u,o){const r=await fetch(u,o),d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||'Network error');return d}
const send=(u,b)=>api(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)});
const img=(id,c='icon')=>id?`<img class="${c}" src="/media/${e(id)}" alt="" loading="lazy">`:`<div class="${c}"></div>`;
const card=a=>`<a class="card" href="#app/${a.id}">${img(a.icon)}<div><b>${e(a.name)}</b><small>${e(a.category)} ${e(a.version||'')}</small><small>${a.rating?'★ '+a.rating+' | ':''}⬇ ${a.downloads}</small></div></a>`;
const section=(t,l)=>l.length?`<h2>${t}</h2><div class="grid">${l.map(card).join('')}</div>`:'';
function list(){
  const h=location.hash.slice(1),s=$('#search').value.toLowerCase();
  let l=apps.filter(a=>(a.name+' '+a.pkg).toLowerCase().includes(s));
  if(h==='games'||h==='apps')l=l.filter(a=>a.kind===h.slice(0,-1));
  const genres=[...new Set(l.map(a=>a.category).filter(Boolean))];
  if(genre)l=l.filter(a=>a.category===genre);
  const chips=`<div class="row">${['',...genres].map(g=>`<button data-g="${e(g)}" class="${g===genre?'primary':''}">${e(g||'All')}</button>`).join('')}</div>`;
  const tag=t=>l.filter(a=>a.tags.split(',').includes(t));
  const top=()=>section('Top Downloads',[...l].sort((a,b)=>b.downloads-a.downloads).slice(0,10))+section('Top Rated',l.filter(a=>a.rating).sort((a,b)=>b.rating-a.rating).slice(0,10))+section('New Releases',l.slice(0,10));
  let body;
  if(s)body=section(T(1),l);
  else if(h==='top')body=top();
  else body=section('Trending Games',tag('trending'))+section('Hot Apps',tag('hot'))+section('Editor’s Picks',tag('editor'))+section('Pre-Register',tag('prereg'))+section(T(2),l.filter(a=>a.kind==='game'))+section(T(3),l.filter(a=>a.kind==='app'));
  $('#view').innerHTML=chips+(body||'<p class="box">No apps here yet.</p>');
  document.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{genre=b.dataset.g;list()});
}
async function show(id){
  const a=await api('/api/apps/'+id),v=a.versions[0];
  const info=v=>[['Version',v.version],['Size',mb(v.size)],['Android',v.android],['Architecture',v.arch],['Format',v.format],['SHA1',v.sha1]].filter(x=>x[1]).map(x=>`<div><b>${x[0]}:</b> ${e(x[1])}</div>`).join('');
  const dl=v=>`<p><a class="btn" href="/dl/${v.id}" download>${T(5)} ${e(v.format)} (${mb(v.size)})</a> ${v.obb_name?`<a class="btn" href="/dl/${v.id}/obb" download>OBB</a>`:''}</p>`;
  $('#view').innerHTML=`<div class="card">${img(a.icon)}<div><h1>${e(a.name)}</h1><small>${e(a.pkg)}</small><small>${a.rating?'★ '+a.rating+' | ':''}⬇ ${a.downloads}</small></div></div>
${v?dl(v)+`<div class="box">${info(v)}</div><h3>What’s New</h3><pre>${e(v.changelog)}</pre>`:'<p class="box">No file available yet.</p>'}
<div class="row shots">${JSON.parse(a.shots).map(x=>`<img src="/media/${e(x)}" alt="Screenshot" loading="lazy">`).join('')}</div><pre>${e(a.description)}</pre>
${a.versions.length>1?'<h3>Older versions</h3>'+a.versions.slice(1).map(v=>`<details class="box"><summary>${e(v.version)}</summary>${info(v)}<pre>${e(v.changelog)}</pre>${dl(v)}</details>`).join(''):''}
<h3>Ratings and comments</h3><input id="cn" class="wide" placeholder="Name" maxlength="40"><select id="cr">${[5,4,3,2,1].map(n=>`<option value="${n}">${'★'.repeat(n)}</option>`).join('')}</select><textarea id="cb" class="wide" placeholder="Comment" maxlength="1000"></textarea><button id="cs" class="primary">Post comment</button><p id="cm" role="status"></p>
${a.comments.map(c=>`<div class="box"><b>${e(c.name)}</b> ${'★'.repeat(c.rating)}<br>${e(c.body)}</div>`).join('')}`;
  $('#cs').onclick=async()=>{try{await send('/api/comments',{app_id:a.id,name:$('#cn').value,rating:+$('#cr').value,body:$('#cb').value});await show(id)}catch(x){$('#cm').textContent=x.message}};
}
async function route(){
  const h=location.hash.slice(1),id=h.match(/^app\/(\d+)/)?.[1];genre='';
  $('#search').hidden=!!id;
  try{if(id)await show(id);else{apps=await api('/api/apps');list()}send('/api/view',{path:'/'+h,app:id}).catch(()=>{})}
  catch(x){$('#view').innerHTML=`<p class="box">${e(x.message)}</p>`}
}
function words(){document.documentElement.lang=lang;document.documentElement.dir=['ar','ur','fa'].includes(lang)?'rtl':'ltr';$('#search').placeholder=T(1);document.querySelectorAll('[data-t]').forEach(n=>n.textContent=T(+n.dataset.t+1))}
$('#lang').innerHTML=Object.entries(L).map(([k,v])=>`<option value="${k}">${v[0]}</option>`).join('');
$('#lang').value=lang;
$('#lang').onchange=x=>{lang=x.target.value;try{localStorage.lang=lang}catch{}words();route()};
$('#search').oninput=list;addEventListener('hashchange',route);words();route();
