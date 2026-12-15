// FARHA-DATEPICKER : calendrier Farha pour toutes les dates d'événement.
// Les jours avant aujourd'hui sont grisés et non cliquables ; le champ date d'origine
// reste dans le formulaire (caché) et garde sa valeur AAAA-MM-JJ.
(function(){
 var MONTHS=['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
 var desc=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');
 var pop=null,cur=null,view=null;
 function pad(n){return String(n).padStart(2,'0')}
 function iso(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
 function today(){var d=new Date();d.setHours(0,0,0,0);return d}
 // Jour J : aujourd'hui, date par défaut du formulaire de personnalisation
 function jourJ(el){return el.id==='date'?iso(today()):''}
 function parse(v){var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v||'');return m?new Date(+m[1],m[2]-1,+m[3]):null}
 function label(v){var d=parse(v);return d?pad(d.getDate())+'/'+pad(d.getMonth()+1)+'/'+d.getFullYear():''}
 function set(el,v){desc.set.call(el,v);el.__fdp.value=label(v);
  el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))}
 function close(){if(pop){pop.remove();pop=null;if(cur)cur.__fdp.setAttribute('aria-expanded','false');cur=null}}
 function render(){
  var t=today(),y=view.getFullYear(),m=view.getMonth(),sel=desc.get.call(cur);
  var first=(new Date(y,m,1).getDay()+6)%7,dim=new Date(y,m+1,0).getDate();
  var h='<div class="fdp-head"><button type="button" class="fdp-nav" data-n="-1" aria-label="Mois précédent"'+(y*12+m<=t.getFullYear()*12+t.getMonth()?' disabled':'')+'>‹</button><b>'+MONTHS[m]+' '+y+'</b><button type="button" class="fdp-nav" data-n="1" aria-label="Mois suivant">›</button></div><div class="fdp-grid">';
  ['L','M','M','J','V','S','D'].forEach(function(d){h+='<i>'+d+'</i>'});
  for(var i=0;i<first;i++)h+='<span></span>';
  for(var d=1;d<=dim;d++){var dt=new Date(y,m,d),v=iso(dt);
   h+='<button type="button" class="fdp-day'+(v===iso(t)?' today':'')+(v===sel?' on':'')+'" data-v="'+v+'"'+(dt<t?' disabled aria-disabled="true"':'')+' aria-label="'+d+' '+MONTHS[m]+' '+y+'">'+d+'</button>'}
  var jj=jourJ(cur);
  pop.innerHTML=h+'</div><div class="fdp-foot"><button type="button" class="fdp-act" data-v="">Effacer</button>'+(jj?'<button type="button" class="fdp-act today-btn" data-v="'+jj+'">Jour J</button>':'<button type="button" class="fdp-act today-btn" data-v="'+iso(t)+'">Aujourd’hui</button>')+'</div>';
 }
 function place(){if(!pop)return;var r=cur.__fdp.getBoundingClientRect(),w=pop.offsetWidth,ht=pop.offsetHeight;
  var x=Math.max(8,Math.min(r.left,innerWidth-w-8)),y=r.bottom+6;if(y+ht>innerHeight-8&&r.top-ht-6>8)y=r.top-ht-6;
  y=Math.max(8,y);pop.style.left=x+'px';pop.style.top=y+'px';
  // dans une fenêtre (dialog) le repère n'est pas l'écran : on corrige l'écart mesuré
  var rr=pop.getBoundingClientRect(),dx=rr.left-x,dy=rr.top-y;if(Math.abs(dx)>.5||Math.abs(dy)>.5){pop.style.left=(x-dx)+'px';pop.style.top=(y-dy)+'px'}}
 function open(el){close();cur=el;var t=today(),s=parse(desc.get.call(el))||parse(jourJ(el));view=new Date((s&&s>=t?s:t).getFullYear(),(s&&s>=t?s:t).getMonth(),1);
  pop=document.createElement('div');pop.className='fdp';pop.setAttribute('role','dialog');pop.setAttribute('aria-label','Choisir une date');
  pop.addEventListener('mousedown',function(e){e.preventDefault()});
  pop.addEventListener('click',function(e){var b=e.target.closest('button');if(!b||b.disabled)return;
   if(b.dataset.n){view=new Date(view.getFullYear(),view.getMonth()+ +b.dataset.n,1);render();place();return}
   var f=cur.__fdp;set(cur,b.dataset.v);close();f.focus()});
  (el.closest('dialog[open]')||document.body).appendChild(pop);el.__fdp.setAttribute('aria-expanded','true');render();place();
  var on=pop.querySelector('.fdp-day.on')||pop.querySelector('.fdp-day.today')||pop.querySelector('.fdp-day:not(:disabled)');if(on&&matchMedia('(pointer:fine)').matches&&document.activeElement!==el.__fdp)on.focus({preventScroll:true})}
 function arm(el){if(el.__fdp)return;
  var f=document.createElement('input');f.type='text';f.inputMode='numeric';f.autocomplete='off';f.className=(el.className+' fdp-field').trim();
  f.placeholder='jj/mm/aaaa';f.setAttribute('aria-haspopup','dialog');f.setAttribute('aria-expanded','false');
  f.setAttribute('aria-label',(el.closest('label')||{}).textContent||el.getAttribute('aria-label')||'Date');
  el.__fdp=f;el.min=iso(today());el.style.display='none';el.setAttribute('tabindex','-1');el.insertAdjacentElement('afterend',f);
  Object.defineProperty(el,'value',{configurable:true,get:function(){return desc.get.call(el)},set:function(v){desc.set.call(el,v);f.value=label(v)}});
  var v=desc.get.call(el);if(v&&parse(v)<today()){desc.set.call(el,'')}f.value=label(desc.get.call(el));
  f.addEventListener('click',function(){if(!(pop&&cur===el))open(el)});
  // saisie directe : jj/mm/aaaa (les / s'ajoutent tout seuls)
  function typed(){var m=/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(f.value);if(!m)return null;var d=new Date(+m[3],m[2]-1,+m[1]);
   return d.getDate()===+m[1]&&d.getMonth()===m[2]-1&&d>=today()?iso(d):null}
  // au clic / focus : toute la date est sélectionnée, on tape directement par-dessus
  f.addEventListener('focus',function(){try{f.select()}catch(e){}});
  f.addEventListener('mouseup',function(e){if(f.__sel){f.__sel=false;e.preventDefault()}});
  f.addEventListener('mousedown',function(){f.__sel=document.activeElement!==f});
  f.addEventListener('input',function(e){
   var raw=f.value,pos=f.selectionStart==null?raw.length:f.selectionStart,del=!!(e.inputType&&e.inputType.indexOf('delete')===0);
   // jour / mois / année restent chacun dans leur case (pas de décalage des chiffres)
   var out='',seg=0,len=[0,0,0],max=[2,2,4],caret=0;
   for(var k=0;k<raw.length;k++){var ch=raw[k];
    if(/\d/.test(ch)){if(len[seg]>=max[seg]){if(seg<2&&raw.indexOf('/',k)<0){out+='/';seg++;if(k<pos)caret++}else continue}
     out+=ch;len[seg]++;if(k<pos)caret++}
    else if(ch==='/'&&seg<2){out+='/';seg++;if(k<pos)caret++}}
   if(!del&&pos>=raw.length&&seg<2&&len[seg]===max[seg]){out+='/';caret++}
   if(f.value!==out){f.value=out;try{f.setSelectionRange(caret,caret)}catch(x){}}
   var v=typed();f.setAttribute('aria-invalid',f.value.length===10&&!v?'true':'false');
   if(v){desc.set.call(el,v);el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));
    if(pop&&cur===el){var d=parse(v);view=new Date(d.getFullYear(),d.getMonth(),1);render();place()}}});
  // date incomplète ou invalide : on remet la dernière date valide
  f.addEventListener('blur',function(){if(!typed()){f.value=label(desc.get.call(el));f.setAttribute('aria-invalid','false')}});
  f.addEventListener('keydown',function(e){if(e.key==='ArrowDown'){e.preventDefault();open(el)}
   else if(e.key==='Enter'){e.preventDefault();pop&&cur===el?close():open(el)}else if(e.key==='Escape'&&pop){e.preventDefault();close()}});
 }
 function scan(){document.querySelectorAll('input[type="date"]').forEach(arm)}
 document.addEventListener('mousedown',function(e){if(pop&&!pop.contains(e.target)&&e.target!==cur.__fdp)close()});
 document.addEventListener('keydown',function(e){if(e.key==='Escape'&&pop){e.preventDefault();var f=cur.__fdp;close();f.focus()}});
 addEventListener('resize',place);addEventListener('scroll',place,true);
 document.addEventListener('reset',function(e){setTimeout(function(){e.target.querySelectorAll('input[type="date"]').forEach(function(el){if(el.__fdp)el.__fdp.value=label(desc.get.call(el))})})},true);
 var q=0;scan();new MutationObserver(function(){if(!q)q=requestAnimationFrame(function(){q=0;scan()})}).observe(document.body,{childList:true,subtree:true});
})();
