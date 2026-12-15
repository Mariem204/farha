(function(){
 if(typeof farhaApplyLabels!=='function')return;
 var base=farhaApplyLabels;
 farhaApplyLabels=function(t){
  base.apply(this,arguments);
  var d=t&&t.custom&&t.defaults,solo=!!(d&&d.mode==='name'&&!d.second),g=document.getElementById('groom'),gl=document.querySelector('label[for="groom"]');
  if(g)g.hidden=solo;if(gl)gl.hidden=solo;
  // Mariage : le prénom du marié vient en premier dans le formulaire (ailleurs : la mariée d'abord)
  var bb=document.getElementById('bride'),bdv=bb&&bb.parentElement,gdv=g&&g.parentElement;
  if(bdv&&gdv&&bdv.parentNode===gdv.parentNode){var groomFirst=!solo&&!!t; /* toutes les invitations à deux prénoms : l'homme d'abord */if(groomFirst&&bdv.nextElementSibling===gdv)bdv.parentNode.insertBefore(gdv,bdv);else if(!groomFirst&&gdv.nextElementSibling===bdv)gdv.parentNode.insertBefore(bdv,gdv)}
  if(d&&d.mode==='couple'&&t.category==='Fiançailles'){
   var F={bride:'Prénom de la fiancée',groom:'Prénom du fiancé',date:'Date des fiançailles',place:'Lieu des fiançailles'};
   Object.keys(F).forEach(function(k){var l=document.querySelector('label[for="'+k+'"]');if(l)l.textContent=F[k]});
  }
  if(d&&d.mode==='couple'&&t.category==='Baby shower'){
   var B={bride:'Prénom de la future maman',groom:'Prénom du futur papa',date:'Date du baby shower',place:'Lieu du baby shower'};
   Object.keys(B).forEach(function(k){var l=document.querySelector('label[for="'+k+'"]');if(l)l.textContent=B[k]});
  }
  if(solo&&t.category==='7enna'){
   var K={bride:t.id==='henna-sultan'?'Prénom du marié':'Prénom de la mariée',date:'Date de la henna',place:'Salle / lieu de la henna'};
   Object.keys(K).forEach(function(k){var l=document.querySelector('label[for="'+k+'"]');if(l)l.textContent=K[k]});
  }
  if(solo&&t.category==='Wteya'){
   var W={bride:'Prénom de la mariée',date:'Date de la wtiya',place:'Salle / lieu de la wtiya'};
   Object.keys(W).forEach(function(k){var l=document.querySelector('label[for="'+k+'"]');if(l)l.textContent=W[k]});
  }
  if(solo&&t.category==='7amem'){
   var M={bride:'Prénom de la mariée',date:'Date du hammam',place:'Hammam / lieu'};
   Object.keys(M).forEach(function(k){var l=document.querySelector('label[for="'+k+'"]');if(l)l.textContent=M[k]});
  }
  if(solo&&t.category==='Tahara'){
   var T={bride:'Prénom de l’enfant',date:'Date de la tahara',place:'Salle / lieu de la fête'};
   Object.keys(T).forEach(function(k){var l=document.querySelector('label[for="'+k+'"]');if(l)l.textContent=T[k]});
  }
  if(solo&&t.category==='Bridal party'){
   var P={bride:'Prénom de la mariée',date:'Date de la soirée',place:'Nom du lieu de la soirée'};
   Object.keys(P).forEach(function(k){var l=document.querySelector('label[for="'+k+'"]');if(l)l.textContent=P[k]});
  }
  if(solo&&t.category==='Anniversaire'){
   var L={bride:t.id==='neon-coast'?'Prénom de la star du jour':'Prénom de l’enfant',date:'Date de la fête',place:'Lieu de la fête'};
   Object.keys(L).forEach(function(k){var l=document.querySelector('label[for="'+k+'"]');if(l)l.textContent=L[k]});
  }
 };
})();
