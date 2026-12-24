// Farha · modèles « vitrine » (readonly:true dans modeles-site.js) : créations sur mesure montrées en exemple.
// On peut les regarder (carte, aperçu, plein écran) mais pas les personnaliser ni les commander :
// pas de prix, pas de bouton « Personnaliser », et customize() / toPayment() ne font rien pour eux.
(function(){
 if(typeof farhaTemplateCard!=='function'||typeof show!=='function')return;
 var LABEL='Création sur mesure',NOTE='Création réalisée sur mesure pour un client. Elle est présentée en exemple : ce modèle ne peut pas être personnalisé ni commandé.';
 function ro(t){return !!(t&&t.readonly)}
 if(typeof FARHA_COLLECTION_TAGLINES==='object'&&!FARHA_COLLECTION_TAGLINES.Business)FARHA_COLLECTION_TAGLINES.Business='Lancements, signatures et événements pro';
 if(typeof FARHA_COLLECTION_TAGLINES==='object'&&!FARHA_COLLECTION_TAGLINES['Fin d’année'])FARHA_COLLECTION_TAGLINES['Fin d’année']='Réveillons et soirées du Nouvel An';

 // cartes : « Création sur mesure » à la place du prix
 var card=farhaTemplateCard;
 farhaTemplateCard=function(t){var c=card.apply(this,arguments);if(ro(t)){var p=c.querySelector('.template-price');if(p){p.textContent=LABEL;p.classList.add('farha-ro-price')}}return c};
 // collections : pas de « dès … DT » si toute la collection est en vitrine
 if(typeof farhaCollectionCard==='function'){var cc=farhaCollectionCard;farhaCollectionCard=function(c){var el=cc.apply(this,arguments);
  if(c&&c.list&&c.list.length&&c.list.every(ro)){var p=el.querySelector('.col-price');if(p)p.textContent='Créations sur mesure'}return el}}

 // fiche du modèle : aperçu seulement
 var detail=document.getElementById('detail'),intro=detail&&detail.querySelector('.showcase-intro p'),introText=intro?intro.textContent:'';
 function sync(){var on=typeof chosen!=='undefined'&&ro(chosen);document.documentElement.classList.toggle('farha-vitrine',on);
  if(intro)intro.textContent=on?NOTE:introText}
 var sh=show;show=function(v){if(v==='custom'&&typeof chosen!=='undefined'&&ro(chosen))v='detail';var r=sh.apply(this,arguments);sync();return r};
 if(typeof customize==='function'){var cz=customize;customize=function(){if(typeof chosen!=='undefined'&&ro(chosen)){sync();return}return cz.apply(this,arguments)}}
 if(typeof toPayment==='function'){var tp=toPayment;toPayment=function(){if(typeof chosen!=='undefined'&&ro(chosen))return;return tp.apply(this,arguments)}}
 var st=document.createElement('style');
 st.textContent='html.farha-vitrine #detail .actions>button:first-child,html.farha-vitrine #detail .heading .sectionlabel,html.farha-vitrine #farhaFS .fs-custom{display:none!important}'+
  '.template-price.farha-ro-price{font-size:.78em;letter-spacing:.02em;white-space:nowrap}';
 document.head.appendChild(st);
 sync();
})();
