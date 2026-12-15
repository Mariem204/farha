(function(){
 var root=document.getElementById('custom');if(!root)return;
 var btn=[].slice.call(root.querySelectorAll('button')).find(function(b){return /toPayment\(\)/.test(b.getAttribute('onclick')||'')});if(!btn)return;
 btn.classList.add('farha-confirm');
 var hint=document.createElement('p');hint.className='farha-req-hint';hint.hidden=true;hint.setAttribute('role','status');
 (btn.parentElement||root).after(hint);
 var touched=false;
 function visible(el){return !!(el.offsetWidth||el.offsetHeight||el.getClientRects().length)&&!el.closest('[hidden]')}
 function labelOf(el){var l=el.id&&root.querySelector('label[for="'+el.id+'"]');return (l&&l.textContent)||el.getAttribute('aria-label')||el.placeholder||''}
 function optional(el){if(el.id==='message'){try{var dm=farhaDefaults(chosen).message;if(!String(dm||'').trim())return true}catch(e){}}return el.id==='map'||/optionnel|facultatif/i.test(labelOf(el)+' '+(el.closest('label')?el.closest('label').textContent:''))}
 // champs à vérifier : textes, nombres, heures, zones de texte, et la date (champ caché + champ affiché)
 function fields(){
  return [].slice.call(root.querySelectorAll('.panel input,.panel textarea')).filter(function(el){
   if(el.type==='date')return false;
   if(el.classList.contains('fdp-field'))return visible(el)&&!optional(el);
   if(/^(file|hidden|checkbox|radio|color|range|button|submit)$/.test(el.type))return false;
   return visible(el)&&!el.disabled&&!el.readOnly&&!optional(el);
  });
 }
 function empty(el){
  if(el.classList.contains('fdp-field')){var d=el.previousElementSibling;return !(d&&d.type==='date'&&d.value)}
  return !String(el.value||'').trim();
 }
 function check(){
  var miss=fields().filter(empty);
  root.querySelectorAll('.farha-req-missing').forEach(function(el){if(miss.indexOf(el)<0)el.classList.remove('farha-req-missing')});
  if(touched)miss.forEach(function(el){el.classList.add('farha-req-missing')});
  btn.classList.toggle('is-disabled',miss.length>0);btn.setAttribute('aria-disabled',miss.length?'true':'false');
  hint.hidden=!miss.length;
  hint.textContent=miss.length?(miss.length===1?'Remplissez le champ en rouge pour continuer.':'Remplissez les '+miss.length+' champs en rouge pour continuer.'):'';
  if(!touched&&miss.length)hint.textContent='Remplissez tous les champs pour continuer.';
  return !miss.length;
 }
 var q=0;function later(){if(!q)q=requestAnimationFrame(function(){q=0;check()})}
 root.addEventListener('input',function(e){if(e.target.matches('input,textarea'))touched=true;later()},true);
 root.addEventListener('change',later,true);
 root.addEventListener('focusout',function(e){if(e.target.matches('input,textarea')){touched=true;later()}},true);
 if(typeof toPayment==='function'){var tp=toPayment;toPayment=function(){touched=true;if(!check()){var f=root.querySelector('.farha-req-missing');if(f){f.scrollIntoView({block:'center',behavior:'smooth'});f.focus({preventScroll:true})}return}return tp.apply(this,arguments)}}
 if(typeof customize==='function'){var cz=customize;customize=function(){touched=false;var r=cz.apply(this,arguments);later();return r}}
 new MutationObserver(later).observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
 later();
})();
