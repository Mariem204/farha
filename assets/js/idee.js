(function(){
 var WA='21692891770';
 var f=document.getElementById('ideaForm');if(!f)return;
 var errC=document.getElementById('ideaColorsErr');
 // date : le calendrier Farha cache le vrai champ ; l'obligation passe sur le champ affiché (jj/mm/aaaa)
 function fixDate(){var d=f.elements.date;if(d&&d.__fdp){d.required=false;d.__fdp.required=true;d.__fdp.name='dateShown'}}
 fixDate();setTimeout(fixDate,0);
 if(typeof openIdeaForm==='function'){var oi=openIdeaForm;window.openIdeaForm=function(){fixDate();return oi.apply(this,arguments)}}
 f.addEventListener('change',function(e){if(e.target.name==='colors'||e.target.name==='customColor')errC.hidden=true});
 function tn8(v){var d=String(v||'').replace(/\D/g,'');if(/^00216\d{8}$/.test(d))d=d.slice(5);else if(/^216\d{8}$/.test(d))d=d.slice(3);return /^\d{8}$/.test(d)?d:''}
 var waIn=f.elements.whatsapp;
 function checkWa(){waIn.setCustomValidity(waIn.value.trim()&&!tn8(waIn.value)?'Le numéro WhatsApp doit contenir 8 chiffres (ex. 22 123 456).':'')}
 if(waIn){waIn.addEventListener('input',checkWa);waIn.addEventListener('blur',function(){checkWa();var n=tn8(waIn.value);if(n)waIn.value=n.replace(/^(\d{2})(\d{3})(\d{3})$/,'$1 $2 $3')})}
 function colorsOf(d){var c=d.getAll('colors'),cu=String(d.get('customColor')||'');if(cu&&cu.toLowerCase()!=='#c9a14a')c.push('Autre : '+cu);return c}
 function fmtDate(v){var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v||'');return m?m[3]+'/'+m[2]+'/'+m[1]:v}
 // images : réduites dans le navigateur (JPEG, 1600 px max) avant l'envoi
 function shrink(file){return new Promise(function(ok){
  if(!/^image\//.test(file.type)){ok(null);return}
  var url=URL.createObjectURL(file),img=new Image();
  img.onload=function(){var k=Math.min(1,1600/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);
   var x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);
   var data=c.toDataURL('image/jpeg',.82);ok(data.length*.75<=1200*1024?{name:file.name,data:data}:null)};
  img.onerror=function(){URL.revokeObjectURL(url);ok(null)};img.src=url})}
 window.sendIdea=function(e){
  e.preventDefault();
  checkWa();if(!f.reportValidity())return;
  var d=new FormData(f),v=function(k){return String(d.get(k)||'').trim()};
  var colors=colorsOf(d);
  if(!colors.length){errC.hidden=false;errC.scrollIntoView({block:'center',behavior:'smooth'});return}
  var st=document.getElementById('ideaStatus'),btn=f.querySelector('.idea-submit');
  var files=Array.prototype.slice.call(f.elements.images.files||[]).slice(0,4);
  var data={client:v('client'),email:v('email'),whatsapp:'+216 '+tn8(v('whatsapp')).replace(/^(\d{2})(\d{3})(\d{3})$/,'$1 $2 $3'),event:v('event'),names:v('names'),date:fmtDate(v('date')),place:v('place'),colors:colors.join(', '),ambiance:v('ambiance'),idea:v('idea')};
  var recap=['✦ Nouvelle demande Farha · Personnaliser mon invitation ✦','',
   'Nom : '+data.client,'E-mail : '+data.email,'WhatsApp : '+data.whatsapp,'',
   'Événement : '+data.event,'Prénoms : '+data.names,'Date : '+data.date,'Lieu : '+data.place,'Couleurs : '+data.colors,'Ambiance : '+data.ambiance,'',
   'Mon idée :',data.idea,'',
   'Images d’inspiration : '+(files.length?files.length+' (envoyées par e-mail)':'aucune')].join('\n');
  // le serveur envoie le résumé à l'équipe Farha par e-mail (avec les images) et sur WhatsApp, automatiquement
  var waUrl='https://wa.me/'+WA+'?text='+encodeURIComponent(recap),sent={whatsapp:false};
  btn.disabled=true;st.textContent='Envoi de votre demande…';
  Promise.all(files.map(shrink)).then(function(imgs){
   data.images=imgs.filter(Boolean);
   return fetch('/api/idea',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}).then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.json().then(function(j){sent.whatsapp=!!(j&&j.whatsapp)},function(){})});
  }).catch(function(err){
   // secours : récapitulatif sans images
   console.warn('Farha : demande via le serveur impossible ('+(err&&err.message||err)+'), secours FormSubmit.');
   return fetch('https://formsubmit.co/ajax/farhacontact0@gmail.com',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},
    body:JSON.stringify({_subject:'Farha · Nouvelle demande — '+data.names+' ('+data.event+')',_template:'table',_captcha:'false',_replyto:data.email,
     Nom:data.client,'E-mail':data.email,WhatsApp:data.whatsapp,'Événement':data.event,'Prénoms':data.names,Date:data.date,Lieu:data.place,Couleurs:data.colors,Ambiance:data.ambiance,'Idée':data.idea,'Images':files.length?files.length+' (non jointes, à demander au client)':'aucune'})})
    .then(function(r){if(!r.ok)throw new Error('HTTP '+r.status)});
  }).then(function(){
   st.innerHTML='';st.append('Merci ! Votre demande nous a bien été envoyée. Nous vous recontactons très vite sur WhatsApp ✦');
   if(!sent.whatsapp){st.append(' ');var a=document.createElement('a');a.className='idea-wa-link';a.href=waUrl;a.target='_blank';a.rel='noopener';a.textContent='Nous écrire aussi sur WhatsApp ↗';st.append(a)}
   f.reset();var pv=document.getElementById('ideaPreviews');if(pv)pv.innerHTML='';
  },function(){
   st.innerHTML='';st.append('L’envoi par e-mail a échoué. ');
   var a=document.createElement('a');a.className='idea-wa-link';a.href=waUrl;a.target='_blank';a.rel='noopener';a.textContent='Envoyez votre demande sur WhatsApp ↗';st.append(a);
  }).then(function(){btn.disabled=false});
 };
})();
