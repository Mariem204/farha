(function(){
 if(/^(www\.)?(farha-bay\.vercel\.app|farha\.tn|invitation-digitale\.tn)$/i.test(location.hostname))return; // jamais en prod
 if(typeof templates==='undefined'||typeof farhaRegisterCustom!=='function')return;
 var NEW=[
  {id:'lotus-wedding',name:'Mariage · Lotus',category:'Mariage',color:'#c96d84',file:'templates/lotus-wedding.html'}
 ];
 var ready={};
 function ensure(){NEW.forEach(function(n){if(!ready[n.id])return;if(!templates.some(function(t){return t.id===n.id}))templates.unshift(ready[n.id])})}
 if(typeof renderCatalog==='function'){var rc=renderCatalog;renderCatalog=function(){ensure();return rc.apply(this,arguments)}}
 if(typeof farhaRenderInspirations==='function'){var ri=farhaRenderInspirations;farhaRenderInspirations=function(){ensure();return ri.apply(this,arguments)}}
 NEW.forEach(function(n){
  fetch(n.file,{cache:'no-store'}).then(function(r){return r.ok?r.text():Promise.reject(r.status)}).then(function(html){
   var t={id:n.id,name:n.name,category:n.category,color:n.color,style:'editorial',base:'editorial',createdAt:new Date().toISOString(),description:n.description||'Nouveau modèle (preview)'};
   farhaRegisterCustom(t,html);ready[n.id]=t;ensure();renderCatalog();if(window.farhaGuestPending)farhaGuestPending();
   if(document.getElementById('inspirations')&&document.getElementById('inspirations').classList.contains('active'))farhaRenderInspirations();
  }).catch(function(e){console.warn('Farha : modèle preview indisponible',n.file,e)});
 });
})();
