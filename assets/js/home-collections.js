// FARHA-HOME-COLLECTIONS : rangées Mariage, Diplôme, Anniversaire sous « Nos nouveautés ».
(function(){
 const NAMES=['Mariage','Diplôme','Anniversaire'],NEW_BADGES=3;
 const arrow='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
 const chev=d=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+d+'"/></svg>';
 const closed=new Set();
 const newest=()=>{const order=new Map(templates.map((t,i)=>[t,i]));return templates.slice().sort((a,b)=>(b.createdAt||'').localeCompare(a.createdAt||'')||order.get(b)-order.get(a))};
 const openColl=name=>{show('inspirations');farhaOpenCollection(name)};
 function card(t,isNew){
  const c=document.createElement('article');c.className='hc-card';
  const art=document.createElement('div');art.className='hc-art';art.innerHTML=previewMarkup[t.id]||previewMarkup.royal;art.onclick=()=>openDetail(t.id);
  if(isNew){const b=document.createElement('span');b.className='hc-badge';b.textContent='Nouveau';art.prepend(b)}
  const body=document.createElement('div');body.className='hc-body';
  const cat=document.createElement('small');cat.textContent=t.category;
  const h=document.createElement('h3');h.textContent=t.name.replace(' · animé','').replace(' · Enveloppe interactive','');
  const foot=document.createElement('div');foot.className='hc-foot';
  const price=document.createElement('strong');price.innerHTML='<em>dès</em>'+farhaPrice(t)+' DT';
  const go=document.createElement('button');go.type='button';go.className='hc-go';go.textContent='Personnaliser';go.setAttribute('aria-label','Personnaliser '+t.name);go.onclick=()=>openDetail(t.id);
  foot.append(price,go);body.append(cat,h,foot);c.append(art,body);return c;
 }
 function row(name,list,fresh){
  const r=document.createElement('div');r.className='hc-row'+(closed.has(name)?' closed':'');
  const info=farhaCollectionInfo(name),id='hcTrack-'+NAMES.indexOf(name);
  const side=document.createElement('div');side.className='hc-side';
  const top=document.createElement('button');top.type='button';top.className='hc-top';top.setAttribute('aria-controls',id);top.setAttribute('aria-expanded',String(!closed.has(name)));
  const thumb=document.createElement('span');thumb.className='hc-thumb';
  if(info.cover){const img=document.createElement('img');img.alt='';img.loading='lazy';img.src=info.cover.replace('w=1400&h=700','w=200&h=200');img.onerror=()=>{thumb.innerHTML=previewMarkup[list[0].id]||''};thumb.append(img)}
  else thumb.innerHTML=previewMarkup[list[0].id]||'';
  const nm=document.createElement('span');nm.className='hc-name';
  const b=document.createElement('b');b.textContent=name;const sm=document.createElement('small');sm.textContent=list.length+' modèle'+(list.length>1?'s':'');nm.append(b,sm);
  top.append(thumb,nm);top.insertAdjacentHTML('beforeend','<span class="hc-chev">'+chev('M6 9l6 6 6-6')+'</span>');
  top.onclick=()=>{const c=r.classList.toggle('closed');c?closed.add(name):closed.delete(name);top.setAttribute('aria-expanded',String(!c));if(!c)sync()};
  const tag=document.createElement('p');tag.className='hc-tag';tag.textContent=info.tagline;
  const all=document.createElement('button');all.type='button';all.className='hc-all';all.innerHTML='Voir toute la collection '+arrow;all.onclick=()=>openColl(name);
  side.append(top,tag,all);
  const car=document.createElement('div');car.className='hc-carousel';
  const track=document.createElement('div');track.className='hc-track';track.id=id;track.setAttribute('aria-label','Modèles '+name);
  track.append(...list.map(t=>card(t,fresh.has(t))));
  const nav=(cls,label,d,dir)=>{const n=document.createElement('button');n.type='button';n.className='hc-nav '+cls;n.setAttribute('aria-label',label);n.innerHTML=chev(d);
   n.onclick=()=>{const w=track.querySelector('.hc-card');track.scrollBy({left:dir*((w?w.offsetWidth:280)+20),behavior:'smooth'})};return n};
  const prev=nav('prev','Modèles précédents','M15 18l-6-6 6-6',-1),next=nav('next','Modèles suivants','M9 18l6-6-6-6',1);
  const sync=()=>{const max=track.scrollWidth-track.clientWidth;prev.disabled=track.scrollLeft<4;next.disabled=track.scrollLeft>max-4;prev.hidden=next.hidden=max<4};
  track.addEventListener('scroll',sync,{passive:true});addEventListener('resize',sync);requestAnimationFrame(sync);
  car.append(prev,track,next);r.append(side,car);return r;
 }
 window.farhaRenderHomeCollections=function(){
  const sec=document.getElementById('homeCollections');if(sec)sec.hidden=true;return; // section « collections » retirée de l'accueil
  const el=document.getElementById('hcRows');if(!el)return;
  const sorted=newest(),fresh=new Set(sorted.slice(0,NEW_BADGES));
  const rows=NAMES.map(n=>[n,sorted.filter(t=>t.category===n)]).filter(([,l])=>l.length);
  el.replaceChildren(...rows.map(([n,l])=>row(n,l,fresh)));
  document.getElementById('homeCollections').hidden=true; // section « collections » retirée de l'accueil
 };
 window.farhaOpenAllTemplates=function(){show('inspirations');farhaOpenCollection('Tous')};
 (function(){const car=document.querySelector('.nv-carousel');if(!car)return;
  const track=car.querySelector('#catalog'),prev=car.querySelector('.prev'),next=car.querySelector('.next');
  const sync=()=>{const max=track.scrollWidth-track.clientWidth;prev.disabled=track.scrollLeft<4;next.disabled=track.scrollLeft>max-4;prev.hidden=next.hidden=max<4};
  const go=dir=>{const w=track.querySelector('.template-card');track.scrollBy({left:dir*((w?w.offsetWidth:290)+18),behavior:'smooth'})};
  prev.onclick=()=>go(-1);next.onclick=()=>go(1);
  track.addEventListener('scroll',sync,{passive:true});addEventListener('resize',sync);new MutationObserver(()=>requestAnimationFrame(sync)).observe(track,{childList:true});requestAnimationFrame(sync);
 })();
 const before=renderCatalog;
 renderCatalog=function(){before.apply(this,arguments);farhaRenderHomeCollections()};
 farhaRenderHomeCollections();
})();
