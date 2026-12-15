// FARHA-HERO-MARQUEE : ligne de nos derniers modèles qui défile sous les boutons du hero ;
// la carte qui passe au centre s'agrandit, puis reprend sa taille en continuant son chemin.
(function(){
 var box=document.getElementById('heroMarquee');if(!box)return;
 var track=document.getElementById('hmTrack');
 var items=[],x=0,v=0,last=0,raf=0,hover=false,D=null,still=matchMedia('(prefers-reduced-motion:reduce)').matches,SPEED=55,GAP=26,MAX=8,GROW=.45,CURVE_S=.5,CURVE_A=36,HOVER=.1;
 function newest(){
  if(typeof templates==='undefined')return[];
  var order=new Map(templates.map(function(t,i){return[t,i]}));
  // date d'arrivée réelle des modèles en fichier : 1re mise en ligne (historique des versions) ; pas encore datée = le plus récent
  var H=window.FARHA_TPL_HISTORY||{};
  function born(t){var h=H[t.id];if(h&&h.length)return h[0][0]||'9999';return t.createdAt||''}
  var sorted=templates.slice().sort(function(a,b){return born(b).localeCompare(born(a))||order.get(b)-order.get(a)});
  // le modèle le plus récent de chaque catégorie (toutes les collections, pas seulement le mariage), du plus récent au plus ancien
  var seen={},out=[];sorted.forEach(function(t){var c=t.category||'';if(!seen[c]){seen[c]=1;out.push(t)}});
  return out.slice(0,MAX+4);
 }
 function markup(t){return(typeof previewMarkup!=='undefined'&&(previewMarkup[t.id]||previewMarkup.royal))||''}
 function dims(){var cs=getComputedStyle(box);return{iw:parseFloat(cs.getPropertyValue('--iw')),ih:parseFloat(cs.getPropertyValue('--ih'))}}
 function build(){
  var list=newest();if(!list.length)return;
  track.replaceChildren();items=[];
  var d=D=dims(),step=d.iw+GAP,need=Math.ceil((innerWidth+step*3)/step),copies=Math.max(1,Math.ceil(need/list.length));
  for(var c=0;c<copies;c++)list.forEach(function(t){
   var b=document.createElement('button');b.type='button';b.className='hm-item';b.setAttribute('aria-label','Voir les modèles '+(t.category||'')+' (dont '+t.name+')');
   var shot=document.createElement('div');shot.className='hm-shot';shot.innerHTML=markup(t);shot.style.transform='scale('+(d.iw/360)+','+(d.ih/760)+')';
   // nom de la catégorie, en petit au-dessus de la carte
   var clip=document.createElement('div');clip.className='hm-clip';clip.appendChild(shot);
   var cat=document.createElement('span');cat.className='hm-cat';cat.textContent=t.category||'';
   b.append(cat,clip);
   // clic : tous les modèles de cette catégorie
   b.addEventListener('click',function(){if(t.category&&typeof farhaOpenCollection==='function'){farhaOpenCollection(t.category);try{scrollTo(0,0)}catch(e){}}else if(typeof openDetail==='function')openDetail(t.id)});
   b.addEventListener('mouseenter',function(){b.__hv=true});b.addEventListener('mouseleave',function(){b.__hv=false});
   b.addEventListener('focus',function(){b.__hv=true});b.addEventListener('blur',function(){b.__hv=false});track.appendChild(b);items.push(b);
  });
  x=0;draw(0);if(!raf&&!still)raf=requestAnimationFrame(loop);
 }
 function draw(dt){
  var d=D,step=d.iw+GAP,total=step*items.length,mid=box.clientWidth/2,zone=step*1.6;
  // vitesse lissée : accélère et ralentit en douceur (pause au survol)
  var held=items.some(function(el){return el.__hv}); // carte survolée : le défilé s'arrête en douceur pour la regarder
  v+=((still||held?0:SPEED)-v)*Math.min(1,dt*4);x+=v*dt;x=((x%total)+total)%total; // défile vers la gauche
  // écart constant : on part de la carte la plus proche du centre, puis chaque voisine est posée
  // à GAP pixels du bord (agrandi) de la précédente ; la carte du centre peut grandir sans chevaucher.
  var row=items.map(function(el,i){
   var dd=((i*step-x)%total+total)%total-step+d.iw/2-mid,near=Math.max(0,1-Math.abs(dd)/zone),e=near*near*(3-2*near);
   var t=Math.max(-1.15,Math.min(1.15,dd/mid)),sc=1+CURVE_S*t*t,ang=-t*CURVE_A; // cylindre : bords plus grands et tournés vers le centre
   return{el:el,d:dd,e:Math.abs(t),s:sc,a:ang,w:d.iw*sc*Math.cos(ang*Math.PI/180)};
  }).sort(function(p,q){return p.d-q.d});
  var a=0;row.forEach(function(r,i){if(Math.abs(r.d)<Math.abs(row[a].d))a=i});
  row[a].c=row[a].d*(row[a].w+GAP)/step; // symétrique : aucun saut quand la carte du centre change
  for(var j=a+1;j<row.length;j++)row[j].c=row[j-1].c+row[j-1].w/2+GAP+row[j].w/2;
  for(j=a-1;j>=0;j--)row[j].c=row[j+1].c-row[j+1].w/2-GAP-row[j].w/2;
  row.forEach(function(r){
   var h=r.el.__h=(r.el.__h||0)+((r.el.__hv?1:0)-(r.el.__h||0))*Math.min(1,dt*10); // survol : la carte grossit un peu
   r.el.style.transform='translate3d('+(mid+r.c-d.iw/2).toFixed(2)+'px,0,0) perspective(900px) rotateY('+(r.a*(1-.5*h)).toFixed(2)+'deg) scale('+(r.s*(1+HOVER*h)).toFixed(4)+')';
   r.el.style.zIndex=Math.round(r.e*10)+(h>.01?20:0);
  });
 }
 function loop(t){var dt=last?Math.min(.1,(t-last)/1000):0;last=t;draw(dt);raf=requestAnimationFrame(loop)}
 document.addEventListener('visibilitychange',function(){last=0});
 var rt=0,lw=innerWidth;addEventListener('resize',function(){if(innerWidth===lw)return;lw=innerWidth;clearTimeout(rt);rt=setTimeout(build,200)});
 if(typeof renderCatalog==='function'){var before=renderCatalog;renderCatalog=function(){before.apply(this,arguments);build()}}
 build();
})();
