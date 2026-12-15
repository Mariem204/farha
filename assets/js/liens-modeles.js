(function(){
 if(typeof openDetail!=='function'||typeof show!=='function')return;
 var isInvite=function(){return /^#i=/.test(location.hash)};
 function setHash(h){if(isInvite())return;try{history.replaceState(null,'',location.pathname+location.search+(h||''))}catch(e){}}
 function ready(){requestAnimationFrame(function(){document.documentElement.classList.remove('farha-routing')})}
 var od=openDetail;openDetail=function(id){var r=od.apply(this,arguments);if(id)setHash('#m='+encodeURIComponent(id));ready();return r};
 if(typeof customize==='function'){var cz=customize;customize=function(){var r=cz.apply(this,arguments);if(typeof chosen!=='undefined'&&chosen)setHash('#p='+encodeURIComponent(chosen.id));return r}}
 if(typeof farhaOpenCollection==='function'){var oc=farhaOpenCollection;farhaOpenCollection=function(name){var r=oc.apply(this,arguments);setHash(name?'#c='+encodeURIComponent(name):'');ready();return r}}
 var sh=show;show=function(v){var r=sh.apply(this,arguments);if(v==='home'||(v==='inspirations'&&/^#[mp]=/.test(location.hash)))setHash('');if(v==='detail'&&/^#p=/.test(location.hash)&&typeof chosen!=='undefined'&&chosen)setHash('#m='+encodeURIComponent(chosen.id));return r};
 // position dans l'accueil, gardée pour un rafraîchissement
 var saveT=0;addEventListener('scroll',function(){if(saveT)return;saveT=setTimeout(function(){saveT=0;try{if(!location.hash&&document.getElementById('home')&&document.getElementById('home').classList.contains('active'))sessionStorage.setItem('farha-y',String(scrollY))}catch(e){}},250)},{passive:true});
 var reload=false;try{var nv=performance.getEntriesByType('navigation')[0];reload=nv?nv.type==='reload':false}catch(e){}
 var m=location.hash.match(/^#([mpc])=([^&]+)/);
 if(!m){if(reload&&!location.hash){var y=0;try{y=+sessionStorage.getItem('farha-y')||0}catch(e){}if(y>0){var n=0;(function back(){scrollTo(0,y);if(Math.abs(scrollY-y)>4&&++n<25)setTimeout(back,200)})()}}return}
 // à l'ouverture d'un lien (ou d'un rafraîchissement) : attendre que le modèle soit chargé (modèles en fichiers), puis l'afficher
 var key=decodeURIComponent(m[2]),t0=Date.now();
 (function go(){
  if(m[1]==='m'||m[1]==='p'){var t=typeof templates!=='undefined'&&templates.find(function(x){return x.id===key});
   if(t){openDetail(key);if(m[1]==='p'&&typeof customize==='function')customize();return}
   if(Date.now()-t0<10000)return setTimeout(go,200);setHash('');ready();return}
  if(typeof farhaOpenCollection==='function'&&typeof templates!=='undefined'&&(key==='Tous'||templates.some(function(x){return x.category===key}))){show('inspirations');farhaOpenCollection(key);return}
  if(Date.now()-t0<10000)return setTimeout(go,200);setHash('');ready();
 })();
})();
