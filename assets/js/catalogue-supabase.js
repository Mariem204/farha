// FARHA-CATALOGUE-SUPABASE (étape 3) : le catalogue est lu depuis Supabase (modèles actifs, prix,
// images, ordre). En cas d'absence de configuration, d'erreur ou de délai dépassé, le catalogue
// intégré ci-dessus reste affiché tel quel. Lecture seule, avec la clé publique uniquement.
(function(){
 const cfg=window.FARHA_CONFIG||{};
 if(!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(cfg.SUPABASE_URL||'')||!cfg.SUPABASE_ANON_KEY||/VOTRE-/.test(cfg.SUPABASE_ANON_KEY))return;
 if((location.protocol==='file:'||/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname))&&!/[?&]supabase=1\b/.test(location.search))return; // test local sans Supabase
 if(farhaReadInvite())return; // un invité qui ouvre son invitation n'a pas besoin du catalogue
 const base=cfg.SUPABASE_URL.replace(/\/$/,'');
 const RENDERERS=['royal','editorial','lake','sidi','sarah'];
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),5000);
 const url=base+'/rest/v1/templates?select=slug,name,description,renderer,color,price_dt,preview_path,sort_order,created_at,category:categories(name,default_price_dt)&order=sort_order.asc,name.asc';
 fetch(url,{headers:{apikey:cfg.SUPABASE_ANON_KEY,Accept:'application/json'},signal:ctrl.signal})
  .then(r=>r.ok?r.json():Promise.reject(new Error('HTTP '+r.status)))
  .then(rows=>{clearTimeout(timer);if(Array.isArray(rows)&&rows.length)farhaApplyCatalog(rows)})
  .catch(e=>{clearTimeout(timer);console.warn('Farha : catalogue intégré utilisé ('+(e&&e.message||e)+').')});
 // Collections (phrase, photo, badge, ordre) gérées dans le back-office ; sans le script 012, les valeurs intégrées restent.
 fetch(base+'/rest/v1/categories?select=name,tagline,cover_url,cover_path,is_featured,sort_order&is_active=eq.true&order=sort_order.asc,name.asc',{headers:{apikey:cfg.SUPABASE_ANON_KEY,Accept:'application/json'}})
  .then(r=>r.ok?r.json():Promise.reject(new Error('HTTP '+r.status)))
  .then(rows=>{if(!Array.isArray(rows))return;
   window.farhaCollectionMeta=rows.map(r=>({name:r.name,tagline:r.tagline||null,featured:!!r.is_featured,sort:r.sort_order,
    cover:r.cover_path?base+'/storage/v1/object/public/template-previews/'+r.cover_path.split('/').map(encodeURIComponent).join('/'):(/^https:\/\//.test(r.cover_url||'')?r.cover_url:null)}));
   if(document.getElementById('inspirations')?.classList.contains('active'))farhaRenderInspirations()})
  .catch(e=>console.warn('Farha : collections intégrées utilisées ('+(e&&e.message||e)+').'));

 function farhaApplyCatalog(rows){
  const known=Object.fromEntries(templates.map(t=>[t.id,t]));
  const img=src=>'<img class="card-shot" alt="" loading="lazy" src="'+String(src).replace(/[&"<>]/g,c=>({'&':'&amp;','"':'&quot;','<':'&lt;','>':'&gt;'}[c]))+'">';
  const next=[];
  rows.forEach(r=>{
   if(!r||!r.slug||!r.category||!/^#[0-9a-fA-F]{6}$/.test(r.color||''))return;
   let t=known[r.slug];
   if(!t){
    if(RENDERERS.indexOf(r.renderer)<0)return;
    t={id:r.slug,style:r.renderer,base:r.renderer}; // nouveau modèle : mise en page existante
    if(!previewMarkup[r.slug])previewMarkup[r.slug]=img('data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 3 4"><rect width="3" height="4" fill="'+r.color+'"/></svg>'));
   }
   t.name=r.name;t.category=r.category.name;t.color=r.color;
   t.price=r.price_dt!=null?Number(r.price_dt):null;
   t.description=r.description||null;
   t.createdAt=r.created_at||null;
   t.hasPreviewImage=!!r.preview_path;
   if(r.preview_path)previewMarkup[r.slug]=img(base+'/storage/v1/object/public/template-previews/'+r.preview_path.split('/').map(encodeURIComponent).join('/'));
   if(r.category.default_price_dt!=null)FARHA_PRICES[r.category.name]=Number(r.category.default_price_dt);
   next.push(t);
  });
  if(!next.length)return;
  farhaLoadCustomHtml(base,cfg.SUPABASE_ANON_KEY,next.filter(t=>!known[t.id]));
  // Seuls les modèles actifs restent proposés ; les invitations déjà partagées ne passent pas par cette liste.
  templates.splice(0,templates.length,...next);
  const cats=['Tous',...new Set(next.map(t=>t.category))];
  categories.splice(0,categories.length,...cats);
  // un modèle en fichier (Neon Coast, Carthage…) n'est pas dans la base : il est rajouté juste après, on le garde ouvert
  if(!next.includes(chosen)&&!(chosen&&chosen.custom&&typeof FARHA_CUSTOM_HTML==='object'&&FARHA_CUSTOM_HTML[chosen.id]))chosen=next[0];
  renderCatalog();
  if(document.getElementById('inspirations')?.classList.contains('active'))farhaRenderInspirations();
 }
})();
// Prix : celui du modèle s'il est défini dans l'admin, sinon celui de sa catégorie.
const farhaPriceBefore=farhaPrice;
farhaPrice=function(t){return t&&t.price!=null?t.price:farhaPriceBefore(t)};
// Description : celle saisie dans l'admin remplace le texte par défaut de la carte.
const farhaTemplateCardBefore=farhaTemplateCard;
farhaTemplateCard=function(t){const card=farhaTemplateCardBefore(t);const p=t&&t.description&&card.querySelector('.template-meta p');if(p)p.textContent=t.description;return card};
// /FARHA-CATALOGUE-SUPABASE
// FARHA-MODELES-HTML : modèles créés dans le back-office avec leur propre code HTML (colonne templates.html).
// Le site affiche ce code tel quel (carte, démo, invitation finale) ; si le modèle a un bloc « const CONFIG = {…} »,
// les champs du formulaire (prénoms, date, lieu) y sont injectés, comme pour les modèles Diplôme et Tahara.
const FARHA_CUSTOM_HTML={};
// Deux familles de CONFIG : mariage (bride, groom) ou personne seule (name, degree…), ex. remise de diplôme.
function farhaCustomDefaults(html){
 const m=html.match(/\nconst CONFIG = \{[\s\S]*?\n\};/),c=m?m[0]:'';
 const f=k=>{const x=c.match(new RegExp('\\b'+k+'\\s*:\\s*"([^"\\n]*)"'));return x?x[1]:''};
 const date=f('date'),venue=f('venue'),addr=f('address')||f('city'),def=FARHA_DEFAULTS.royal;
 if(!f('bride')&&f('name')){
  const second=f('degree')?'degree':f('family')?'family':'';
  return {mode:'name',second,bride:f('name'),groom:second?f(second):'',
   date:/^\d{4}-\d{2}-\d{2}/.test(date)?date.slice(0,10):def.date,time:/T(\d{2}:\d{2})/.test(date)?date.match(/T(\d{2}:\d{2})/)[1]:def.time,
   place:[venue,addr].filter(Boolean).join(', ')||def.place,message:'Nous avons la joie de vous inviter à célébrer ce grand jour avec nous.',hasConfig:true,
   labels:[second==='degree'?'Nom du diplômé(e)':'Nom',second==='degree'?'Diplôme obtenu':'La famille','Date de la cérémonie','Lieu de la cérémonie']};
 }
 return {mode:'couple',bride:f('bride')||def.bride,groom:f('groom')||def.groom,
  date:/^\d{4}-\d{2}-\d{2}/.test(date)?date.slice(0,10):def.date,time:/T(\d{2}:\d{2})/.test(date)?date.match(/T(\d{2}:\d{2})/)[1]:def.time,
  place:[venue,addr].filter(Boolean).join(', ')||def.place,message:def.message,hasConfig:!!c};
}
function farhaCustomPreview(html){
 // Miniature : sans barre de défilement (cartes du catalogue et défilé du hero).
 const noBar='<style>html,body{scrollbar-width:none!important;overflow:hidden!important}::-webkit-scrollbar{display:none!important;width:0!important;height:0!important}</style>';
 const i=html.search(/<\/head>/i);html=i<0?noBar+html:html.slice(0,i)+noBar+html.slice(i);
 return '<iframe class="card-shot card-frame" title="" aria-hidden="true" tabindex="-1" loading="lazy" scrolling="no" sandbox="allow-scripts" srcdoc="'+html.replace(/&/g,'&amp;').replace(/"/g,'&quot;')+'"></iframe>';
}
// Empreinte de la version d'un modèle (12 premiers caractères du SHA-256 du fichier) : gardée dans chaque lien d'invitation
function farhaHashHtml(html){try{return crypto.subtle.digest('SHA-256',new TextEncoder().encode(html)).then(b=>Array.from(new Uint8Array(b)).map(x=>x.toString(16).padStart(2,'0')).join('').slice(0,12))}catch(e){return Promise.resolve('')}}
function farhaRegisterCustom(t,html){
 FARHA_CUSTOM_HTML[t.id]=html;t.custom=true;t.defaults=farhaCustomDefaults(html);farhaHashHtml(html).then(v=>{if(v&&FARHA_CUSTOM_HTML[t.id]===html)t.vhash=v});
 if(!t.hasPreviewImage)previewMarkup[t.id]=farhaCustomPreview(html);
}
function farhaLoadCustomHtml(base,key,list){
 if(!list.length)return;
 fetch(base+'/rest/v1/templates?select=slug,html&slug=in.('+list.map(t=>'"'+t.id.replace(/"/g,'')+'"').join(',')+')',{headers:{apikey:key,Accept:'application/json'}})
  .then(r=>r.ok?r.json():Promise.reject(new Error('HTTP '+r.status)))
  .then(rows=>{let n=0;rows.forEach(r=>{const t=list.find(x=>x.id===r.slug);if(t&&r.html&&/<(html|body)\b/i.test(r.html)){farhaRegisterCustom(t,r.html);n++}});
   if(!n)return;renderCatalog();if(document.getElementById('inspirations')?.classList.contains('active'))farhaRenderInspirations();
   if(chosen&&chosen.custom&&document.getElementById('detail')?.classList.contains('active'))resetPreview()})
  .catch(e=>console.warn('Farha : code HTML des nouveaux modèles indisponible ('+(e&&e.message||e)+').'));
}
const farhaKeyBefore=farhaKey;
farhaKey=function(t){return t&&t.custom?'custom':farhaKeyBefore(t)};
const farhaDefaultsBefore=farhaDefaults;
farhaDefaults=function(t){return t&&t.custom?t.defaults:farhaDefaultsBefore(t)};
const farhaTextPatchBefore=farhaTextPatch;
farhaTextPatch=function(t,d){
 if(!(t&&t.custom))return farhaTextPatchBefore(t,d);
 if(/^(Mariage|Fiançailles|Baby shower)$/.test(t.category)&&d&&d.gf&&d.groom)d=Object.assign({},d,{bride:d.groom,groom:d.bride}); // le marié d'abord
 const def=farhaDefaults(t),patch={date:d.date+'T'+d.time+':00'};
 if(def.mode==='name'){patch.name=d.bride;if(def.second)patch[def.second]=d.groom}
 else Object.assign(patch,{bride:d.bride,groom:d.groom});
 if(d.place!==def.place){const p=farhaSplitPlace(d.place);Object.assign(patch,{venue:p.name,venueShort:p.name,address:p.addr,mapQuery:d.place});if(d.gf)patch.city=p.addr} // ville d'exemple (« La Marsa, Tunis ») remplacée
 if(farhaHttpsUrl(d.map))patch.mapLink=d.map;
 return patch;
};
const buildDocBefore=buildDoc;
buildDoc=function(t,data,token){
 if(!(t&&t.custom&&FARHA_CUSTOM_HTML[t.id]))return buildDocBefore(t,data,token);
 const d=farhaClean(data,t),text=farhaTextPatch(t,d);
 let html=FARHA_CUSTOM_HTML[t.id];
 if(t.defaults.hasConfig)html=farhaSetConfig(html,text);
 const cfg={key:'custom',token:token||'',color:/^#[0-9a-fA-F]{6}$/.test(t.color||'')?t.color:'#8d4565',profile:FARHA_PROFILES.custom||{},
  state:{text,dress:d.dress,photos:d.photos,music:{type:d.musicType,src:d.music}}};
 const bridge='<script>('+escapeScript(farhaBridge.toString())+')('+farhaJSON(cfg)+');<\/script>';
 const i=html.lastIndexOf('</body>');
 return i<0?html+bridge:html.slice(0,i)+bridge+html.slice(i);
};
// Aperçu en direct : le modèle se redessine depuis son CONFIG, donc on le recharge quand un texte change.
let farhaCustomTimer=0,farhaCustomText='';
function farhaCustomSync(){
 if(!(chosen&&chosen.custom&&document.getElementById('custom')?.classList.contains('active')))return;
 const j=JSON.stringify(farhaTextPatch(chosen,farhaClean(readData(),chosen)));
 if(j===farhaCustomText)return;
 clearTimeout(farhaCustomTimer);
 farhaCustomTimer=setTimeout(()=>{farhaCustomText=j;refreshCustom()},450);
}
['bride','groom','date','time','place','map'].forEach(id=>{$(id).addEventListener('input',farhaCustomSync);$(id).addEventListener('change',farhaCustomSync)});
const refreshCustomBefore=refreshCustom;
refreshCustom=function(){if(chosen&&chosen.custom)farhaCustomText=JSON.stringify(farhaTextPatch(chosen,farhaClean(readData(),chosen)));return refreshCustomBefore()};
// Lien invité vers un modèle importé : le modèle n'est pas dans la liste intégrée, on lit son code dans Supabase.
(function(){
 const m=location.hash.match(/^#i=([A-Za-z0-9_-]+)/);if(!m||farhaReadInvite())return;
 let o;try{const bin=atob(m[1].replace(/-/g,'+').replace(/_/g,'/'));o=JSON.parse(new TextDecoder().decode(Uint8Array.from(bin,c=>c.charCodeAt(0))))}catch(e){return}
 const cfg=window.FARHA_CONFIG||{};if(!o||!o.d||!/^[a-z0-9-]{2,40}$/.test(o.t||'')||!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(cfg.SUPABASE_URL||''))return;
 const base=cfg.SUPABASE_URL.replace(/\/$/,'');
 fetch(base+'/rest/v1/templates?select=slug,name,color,html&slug=eq.'+encodeURIComponent(o.t),{headers:{apikey:cfg.SUPABASE_ANON_KEY,Accept:'application/json'}})
  .then(r=>r.ok?r.json():Promise.reject(new Error('HTTP '+r.status)))
  .then(rows=>{const r=rows&&rows[0];if(!r||!r.html)return;
   const t={id:r.slug,name:r.name,color:r.color,base:'editorial',style:'editorial'};farhaRegisterCustom(t,r.html);
   const f=document.createElement('iframe');f.title='Invitation';f.style.cssText='position:fixed;inset:0;width:100%;height:100%;border:0;z-index:2147483647;background:#fff';
   if(typeof o.r==='string'&&/^[a-z0-9-]{2,80}$/.test(o.r))f.dataset.rsvpKey=o.r;f.srcdoc=buildDoc(t,o.d);document.body.style.overflow='hidden';document.body.append(f)})
  .catch(e=>console.warn('Farha : invitation introuvable ('+(e&&e.message||e)+').'));
})();
// /FARHA-MODELES-HTML
// FARHA-COLLECTIONS : « Thèmes » et « Voir tous les modèles » ouvrent d'abord les collections (une par catégorie) ;
// un clic sur une collection affiche ses modèles avec la recherche et les filtres existants.
// farhaInsp.coll : null = liste des collections, 'Tous' = tous les modèles, sinon le nom de la catégorie.
const FARHA_COLLECTION_TAGLINES={'Mariage':'Le grand jour, en majesté','Fiançailles':'La promesse, en douceur','Anniversaire':'Des fêtes pleines de vie','Naissance':'Bienvenue au petit trésor','Baby shower':'Une touche de rose, une touche de bleu','Tahara':'La tradition, avec élégance','Wteya':'La fête de la mariée, entre femmes','7amem':'Le hammam de la mariée, entre femmes','Bridal party':'La dernière soirée entre copines','Diplôme':'Célébrer la réussite','Événement':'Pour toutes vos occasions'};
// Photos de couverture (Unsplash, licence libre). Sans photo, ou si elle ne charge pas, la carte montre les aperçus des modèles.
const FARHA_COLLECTION_PHOTOS={'Mariage':'1591604466107-ec97de577aff','Fiançailles':'1518370265276-f22b706aeac8','Anniversaire':'1606983340126-99ab4feaa64a','Naissance':'1773243086631-962baefccd8a','Tahara':'1777980652216-68112200e3c8','Diplôme':'1523580846011-d3a5bc25702b','Événement':'1492684223066-81342ee5ff30'};
farhaInsp.coll=null;
// window.farhaCollectionMeta (Supabase) : [{name,tagline,cover,featured,sort}] ; prioritaire sur les valeurs intégrées.
function farhaCollectionInfo(name){
 const m=(window.farhaCollectionMeta||[]).find(x=>x.name===name)||{},id=FARHA_COLLECTION_PHOTOS[name];
 return{tagline:m.tagline||FARHA_COLLECTION_TAGLINES[name]||'Nos créations',
  cover:m.cover||(id?'https://images.unsplash.com/photo-'+id+'?auto=format&fit=crop&w=1400&h=700&q=72':null)};
}
function farhaCollections(){
 const meta=window.farhaCollectionMeta||[];
 const order=[...meta.map(m=>m.name),...categories.filter(c=>c!=='Tous')];
 const names=[...new Set([...order,...templates.map(t=>t.category)])];
 return names.map(name=>{const list=templates.filter(t=>t.category===name);return{name,list,min:list.length?Math.min(...list.map(farhaPrice)):0}}).filter(c=>c.list.length);
}
function farhaCollectionCard(c,badge){
 const card=document.createElement('article');card.className='col-card';
 const art=document.createElement('div');art.className='col-art';art.style.setProperty('--c',c.list[0].color||'#c9a14a');
 const collage=()=>{art.classList.remove('has-photo');art.querySelectorAll('.col-shot,.col-photo').forEach(n=>n.remove());art.insertAdjacentHTML('beforeend',c.list.slice(0,3).map(t=>'<span class="col-shot">'+(previewMarkup[t.id]||'')+'</span>').join(''))};
 const info=farhaCollectionInfo(c.name);
 if(info.cover){art.classList.add('has-photo');const img=document.createElement('img');img.className='col-photo';img.alt='';img.loading='lazy';img.decoding='async';
  img.src=info.cover;img.onerror=collage;art.append(img)}
 else collage();
 art.onclick=()=>farhaOpenCollection(c.name);
 if(badge){const b=document.createElement('span');b.className='col-badge';b.textContent='La plus demandée';art.prepend(b)}
 const body=document.createElement('div');body.className='col-body';
 const h=document.createElement('h3');h.textContent='Collection '+c.name;
 const p=document.createElement('p');p.textContent=c.list.length+' modèle'+(c.list.length>1?'s':'')+' · '+farhaCollectionInfo(c.name).tagline;
 const price=document.createElement('div');price.className='col-price';price.innerHTML='<small>dès</small> '+c.min+' DT';
 const btn=document.createElement('button');btn.type='button';btn.className='col-btn';btn.setAttribute('aria-label','Découvrir la collection '+c.name);
 btn.innerHTML='Découvrir la collection <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
 btn.onclick=()=>farhaOpenCollection(c.name);
 body.append(h,p,price,btn);card.append(art,body);return card;
}
function farhaOpenCollection(name){
 Object.assign(farhaInsp,{coll:name,cat:name,budget:'Tous',q:'',page:1});$('inspSearch').value='';farhaToggleFilters(false);
 farhaRenderInspirations();$('inspirations').scrollIntoView({behavior:'smooth'});
}
// Plus de page « collections » : on arrive directement sur tous les modèles, avec la recherche et les filtres ouverts.
farhaOpenCollection=function(name){
 Object.assign(farhaInsp,{coll:'Tous',cat:name||'Tous',budget:'Tous',q:'',page:1});$('inspSearch').value='';
 show('inspirations');farhaToggleFilters(true);farhaRenderInspirations();
};
farhaOpenInspirations=function(){farhaOpenCollection('Tous')};
const farhaRenderTemplatesList=farhaRenderInspirations;
farhaRenderInspirations=function(){
 farhaInsp.coll='Tous';
 $('inspResults').hidden=false;$('inspCollections').hidden=true;$('inspBack').textContent='← Retour';
 $('inspTitle').textContent=farhaInsp.cat==='Tous'?'Tous nos modèles':'Modèles '+farhaInsp.cat;
 $('inspLeadText').textContent='Filtrez par événement, ouvrez la démo de chaque modèle, puis personnalisez-le.';
 farhaRenderTemplatesList();
};
function farhaInspBack(){show('home');goSection('themes')}
// /FARHA-COLLECTIONS
// FARHA-MUSIQUES-SUPABASE : musiques actives gérées dans le back-office (fichier du bucket « music », YouTube ou démo).
// Sans configuration, en cas d'erreur ou si aucune musique n'est active, les 20 démos intégrées restent proposées.
(function(){
 const cfg=window.FARHA_CONFIG||{},FARHA_YT_IDS=['FoCG-WNsZio','j67Tc1mFrHY','-E5ovOA9VM8','QG2lY-wFrv4','irLdBYnktJg','8KwG32AZJRQ','buPMuhzQwJI'];
 if(!window.farhaSetMusicLibrary||!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(cfg.SUPABASE_URL||'')||!cfg.SUPABASE_ANON_KEY||/VOTRE-/.test(cfg.SUPABASE_ANON_KEY))return;
 if((location.protocol==='file:'||/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname))&&!/[?&]supabase=1\b/.test(location.search))return;
 if(farhaReadInvite())return;
 const base=cfg.SUPABASE_URL.replace(/\/$/,''),ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),5000);
 fetch(base+'/rest/v1/music_tracks?select=title,category,source,file_path,youtube_id,demo_index&is_active=eq.true&order=sort_order.asc,title.asc',{headers:{apikey:cfg.SUPABASE_ANON_KEY,Accept:'application/json'},signal:ctrl.signal})
  .then(r=>r.ok?r.json():Promise.reject(new Error('HTTP '+r.status)))
  .then(rows=>{clearTimeout(timer);if(!Array.isArray(rows))return;
   const list=rows.map(r=>{
    const t={n:String(r.title||'').slice(0,80),c:r.category};
    if(r.source==='file'&&r.file_path)return Object.assign(t,{kind:'file',src:base+'/storage/v1/object/public/music/'+r.file_path.split('/').map(encodeURIComponent).join('/')});
    if(r.source==='youtube'&&/^[A-Za-z0-9_-]{11}$/.test(r.youtube_id||''))return Object.assign(t,{kind:'youtube',src:r.youtube_id});
    if(r.source==='demo'&&r.demo_index>=0&&r.demo_index<20)return Object.assign(t,{kind:'demo',demo:r.demo_index});
    return null}).filter(t=>t&&t.n);
   // les 3 musiques choisies restent en tête ; le back-office peut en ajouter (fichiers / YouTube, pas les démos)
   const extra=list.filter(t=>t.kind!=='demo'&&!FARHA_YT_IDS.includes(t.src));
   if(extra.length)farhaSetMusicLibrary(FARHA_YT_IDS.map((id,i)=>({n:'Mélodie romantique · '+(i+1),c:'Romantique',kind:'youtube',src:id})).concat(extra))})
  .catch(e=>{clearTimeout(timer);console.warn('Farha : musiques intégrées utilisées ('+(e&&e.message||e)+').')});
})();
// /FARHA-MUSIQUES-SUPABASE
// FARHA-COMMANDES (étape 4) : enregistre les commandes via /api/orders (serveur Vercel).
// Le parcours du client n'attend jamais le serveur : en cas d'échec, tout continue comme dans la v19.
const farhaOrderSent={};
function farhaRecordOrder(kind,payload){
 const body=Object.assign({kind},payload);
 const sig=JSON.stringify(body);
 if(farhaOrderSent[sig])return farhaOrderSent[sig]; // pas de doublon si le client clique deux fois
 const p=fetch('/api/orders',{method:'POST',headers:{'Content-Type':'application/json'},body:sig,keepalive:true})
  .then(r=>r.ok?r.json():Promise.reject(new Error('HTTP '+r.status)))
  .catch(e=>{delete farhaOrderSent[sig];console.warn('Farha : commande non enregistrée ('+(e&&e.message||e)+').');return null});
 farhaOrderSent[sig]=p;return p;
}
function farhaInvitationPayload(){
 const d=readData(),c=farhaClient||{},base=farhaPrice(chosen),sup=d.musicType?FARHA_MUSIC_PRICE:0;
 const details={modele:chosen&&chosen.name,bride:d.bride,groom:d.groom,date:d.date,time:d.time,place:d.place,map:d.map,message:d.message,
  music_type:d.musicType,music:d.musicType==='file'?'':d.music,dress:d.dress?d.dress.map(x=>x||'').join(','):'',
  photos:d.photos?String(d.photos.filter(Boolean).length):'',prix_modele:String(base),supplement_musique:String(sup),prix_total:String(base+sup)};
 return {template_slug:chosen&&chosen.id,customer:{name:c.name,email:c.email,phone:c.phone,address:c.address},details};
}
// Bouton « Cliquer pour payer » : la commande est enregistrée, le règlement se fait hors ligne (D17, virement, espèces).
const farhaSimulatePaymentBefore=simulatePayment;
simulatePayment=function(){
 farhaSimulatePaymentBefore();
 if(!farhaClient)return;
 farhaRecordOrder('template',farhaInvitationPayload()).then(r=>{
  if(r&&r.reference)$('payStatus').textContent='Commande '+r.reference+' enregistrée. Le paiement en ligne sera bientôt disponible : nous vous contactons pour le règlement (D17, virement ou espèces).';
 });
};
// Paiement par virement : après « Cliquer pour payer », la page de l'invitation s'affiche floutée (aperçu, lien, partage).
// Les e-mails partent du serveur (/api/payment-email, Brevo) : le client reçoit le prix et les coordonnées bancaires,
// l'admin reçoit la commande avec le lien NON flouté, à envoyer au client après réception du virement.
// Si l'envoi Brevo n'est pas configuré ou échoue, l'admin reçoit quand même la commande via FormSubmit.
const FARHA_ADMIN_EMAIL='farhacontact0@gmail.com';
function farhaPendingDelivery(){
 farhaDeliver();
 $('complete').classList.add('pending');$('deliveryLabel').textContent='Commande enregistrée';
 $('deliveryLink').value='https://farha.tn/#i=••••••••••••';
 $('deliveryStatus').textContent='Merci ! Votre invitation est prête.';
 const p=$('deliveryPending');p.hidden=false;
 p.textContent='L’équipe Farha va vous contacter pour la confirmation. Les détails du virement bancaire ont été envoyés à '+(farhaClient&&farhaClient.email||'votre adresse e-mail')+'. Dès réception du paiement, nous vous envoyons le lien de votre invitation à partager avec vos invités.';
}
function farhaSendPaymentEmails(ref,rkey){
 const d=readData(),c=farhaClient||{},base=farhaPrice(chosen),sup=d.musicType?FARHA_MUSIC_PRICE:0,total=base+sup;
 const names=farhaOrderNames(d).replace(/^Invitation : /,''),longLink=farhaInviteLink(rkey);
 const music=d.musicType?(farhaState.music.fileName||d.music||'Oui'):'Sans musique';
 const order={model:chosen.name,category:chosen.category||'',names,date:fmt(d.date)+' · '+d.time,event_date:fmt(d.date),place:d.place,music,base,music_price:sup,total};
 // Secours : l'admin reçoit au moins la commande et le lien (FormSubmit ne peut pas écrire au client).
 let fallbackLink='';
 const fallback=()=>fetch('https://formsubmit.co/ajax/'+FARHA_ADMIN_EMAIL,{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},
  body:JSON.stringify({_subject:'Farha · Nouvelle commande'+(ref?' '+ref:'')+' — '+names+' (RIB NON envoyé au client)',_template:'table',_captcha:'false',_replyto:c.email,
   Référence:ref||'—',Client:c.name||'—','E-mail':c.email||'—',Téléphone:c.phone||'—',Adresse:c.address||'—',Modèle:chosen.name,Invitation:names,Date:order.date,Lieu:d.place,Musique:music,
   'Total à régler':total+' DT','À faire':'Envoyer le RIB au client par e-mail','Lien de l’invitation (à envoyer après le virement)':fallbackLink||longLink})})
  .catch(e=>console.warn('Farha : e-mail admin non envoyé ('+(e&&e.message||e)+').'));
 return farhaShortLink(longLink).then(link=>{ fallbackLink=link; return fetch('/api/payment-email',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({reference:ref||'',customer:c,order,link})})
  .then(r=>r.ok?r.json():r.json().catch(()=>({})).then(j=>Promise.reject(new Error((j&&j.error)||'HTTP '+r.status))))
  .then(r=>{if(r&&r.admin===false)fallback()})
  .catch(e=>{console.warn('Farha : e-mails de paiement via le serveur impossibles ('+(e&&e.message||e)+'), secours FormSubmit.');return fallback()})});
}
simulatePayment=function(){farhaAskClient(()=>{
 $('payStatus').textContent='';farhaPendingDelivery();
 // Les e-mails attendent la référence du back-office (8 s au plus) ; sans réponse, ils partent avec « en attente ».
 // Les photos du client sont d'abord enregistrées, pour que le lien envoyé à Farha les contienne.
 farhaUploadPhotos().then(()=>Promise.race([farhaRecordOrder('template',farhaInvitationPayload()),new Promise(r=>setTimeout(()=>r(null),8000))]))
  .then(r=>farhaSendPaymentEmails(r&&r.reference,r&&r.invitation&&r.invitation.slug));
})};
// Bouton « Terminé · test gratuit » : commande enregistrée à 0 DT, de type « test ».
farhaFreeFinish=function(){farhaAskClient(()=>{$('payStatus').textContent='';farhaDeliver();$('deliveryStatus').textContent='Mode test : livraison sans paiement.';farhaUploadPhotos().then(()=>farhaRecordOrder('test',farhaInvitationPayload())).then(r=>farhaShortLink(farhaInviteLink(r&&r.invitation&&r.invitation.slug))).then(l=>{$('deliveryLink').value=l})})};
// Formulaire « Création sur mesure » : demande enregistrée (50 DT), puis la messagerie s'ouvre comme avant.
const farhaSendBespokeBefore=sendBespoke;
sendBespoke=function(e){
 const f=e.currentTarget,d=new FormData(f),v=k=>String(d.get(k)||'').trim();
 if(v('client')&&v('email'))farhaRecordOrder('sur_mesure',{customer:{name:v('client'),email:v('email'),phone:v('phone')},
  details:{evenement:v('event'),date:v('date'),noms:v('names'),lieu:v('venue'),reseaux:v('social'),description:v('description'),autres:v('other')}});
 return farhaSendBespokeBefore(e);
};
// /FARHA-COMMANDES
