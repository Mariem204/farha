// Prix barrés (promotion) : ancien prix par collection, affiché barré à côté du prix actuel
(function(){
 if(typeof farhaTemplateCard!=='function'||typeof farhaPrice!=='function')return;
 var FIXED={'Mariage':86,'Anniversaire':24,'7enna':36,'Wteya':86,'7amem':37,'Baby shower':36,'Fiançailles':30,'Bridal party':36},pr=farhaPrice;
 var OLD={'Anniversaire':29,'Mariage':116,'7enna':45,'Wteya':116,'7amem':57,'Baby shower':41,'Bridal party':45,'Fiançailles':50,'Diplôme':28,'Tahara':28},base=farhaTemplateCard;
 // Promo Happy Friday : -66 % sur le prix d'origine (barré), du 20 au 27 novembre 2026 inclus, heure de Tunis.
 // Même calcul côté serveur (api/orders.js). Sur une preview, ?promo=1 l'active pour tester.
 var PROMO={start:Date.UTC(2026,10,19,23,0,0),end:Date.UTC(2026,10,27,23,0,0),keep:.34};
 window.farhaPromoOn=function(){var n=Date.now();return (n>=PROMO.start&&n<PROMO.end)||(document.documentElement.classList.contains('farha-preview')&&/[?&]promo=1/.test(location.search))};
 window.farhaPromoEnd=PROMO.end;
 function regular(t){var f=t&&FIXED[t.category];return f!=null?f:pr.apply(this,[t])}
 function original(t){return (t&&OLD[t.category])||regular(t)}
 farhaPrice=function(t){return farhaPromoOn()?Math.round(original(t)*PROMO.keep):regular(t)};
 farhaTemplateCard=function(t){var card=base.apply(this,arguments),el=card.querySelector('.template-price');
  if(el&&t){var now=farhaPrice(t),old=farhaPromoOn()?original(t):OLD[t.category];el.textContent='';
   var a=document.createElement('span');a.className='pr-now';a.textContent=now+' DT';el.appendChild(a);
   if(old&&old>now){var b=document.createElement('s');b.className='pr-old';b.textContent=old+' DT';b.setAttribute('aria-label','au lieu de '+old+' DT');el.appendChild(b)}}
  return card};
 if(typeof renderCatalog==='function')renderCatalog();
 if(document.getElementById('inspirations')&&document.getElementById('inspirations').classList.contains('active')&&typeof farhaRenderInspirations==='function')farhaRenderInspirations();
})();
