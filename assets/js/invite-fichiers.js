(function(){
 var m=location.hash.match(/^#i=([A-Za-z0-9_-]+)/);if(!m)return;
 var o=null;try{var bin=atob(m[1].replace(/-/g,'+').replace(/_/g,'/'));o=JSON.parse(new TextDecoder().decode(Uint8Array.from(bin,function(c){return c.charCodeAt(0)})))}catch(e){return}
 if(!o||!o.d||typeof o.t!=='string')return;
 var busy=false;
 // version à afficher : celle gardée dans le lien, sinon celle qui était en ligne quand le lien a été créé
 function wanted(){
  if(typeof o.v==='string'&&/^[0-9a-f]{12}$/.test(o.v))return o.v;
  var H=(window.FARHA_TPL_HISTORY||{})[o.t];if(!H||!H.length)return null;
  var d=window.FARHA_LINK_CREATED||window.FARHA_TPL_SINCE||'',pick=H[0][1];
  H.forEach(function(e){if(e[0]&&d&&Date.parse(e[0])<=Date.parse(d))pick=e[1]});return pick;
 }
 window.farhaGuestPending=function(){
  if(busy||document.querySelector('iframe[title="Invitation"]'))return; // déjà affichée
  if(typeof templates==='undefined')return;var t=templates.find(function(x){return x.id===o.t});if(!t)return;
  var want=wanted(),H=(window.FARHA_TPL_HISTORY||{})[o.t],cur=H&&H.length?H[H.length-1][1]:null;
  if(t.custom&&want&&want!==cur){
   busy=true;
   fetch('templates/v/'+o.t+'/'+want+'.html').then(function(r){return r.ok?r.text():Promise.reject(r.status)}).then(function(html){
    FARHA_CUSTOM_HTML[t.id]=html;t.defaults=farhaCustomDefaults(html);t.vhash=want;
   }).catch(function(){}).then(function(){busy=false;show(t)});
   return;
  }
  show(t);
 };
 function show(t){
  if(document.querySelector('iframe[title="Invitation"]'))return;
  var f=document.createElement('iframe');f.title='Invitation';f.setAttribute('allow','autoplay');
  f.style.cssText='position:fixed;inset:0;width:100%;height:100%;border:0;z-index:2147483647;background:#fff';
  if(typeof o.r==='string'&&/^[a-z0-9-]{2,80}$/.test(o.r))f.dataset.rsvpKey=o.r;
  f.srcdoc=buildDoc(t,o.d);document.body.style.overflow='hidden';document.body.append(f);
 }
 farhaGuestPending();
})();
