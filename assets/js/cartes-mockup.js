(function(){
 if(typeof farhaTemplateCard!=='function')return;
 var base=farhaTemplateCard;
 var SUITE=['fiancailles-roses','henna-rideau-rouge','save-the-date-olive','lotus-wedding','sidi','sarah','sand','huntrix','huntrixConcert','diplome','tahara','tahara-khitan','anniversaire-dino','anniversaire-super-heros','baby-shower','enchanted-garden','bord-de-mer','henna-sultan','perla','carthage','outeya-gold','forest-wedding','jacaranda','orchid-wedding','neon-coast','anniversaire-vahine','anniversaire-blocs','mariage-pivoines','mariage-ivoire','mariage-verdure','mariage-medaillon','mariage-olive-encre','mariage-sentier','mariage-journal','mariage-rose-perles','fiancailles-cle','wteya-roses','hammam-arousa','fiancailles-vert','fiancailles-voilee','single-bye-bye'];
 function fitFrames(box){box.querySelectorAll('iframe.card-frame').forEach(function(f){var p=f.parentElement,w=p.clientWidth;if(w)f.style.transform='scale('+(w/390)+')'})}
 farhaTemplateCard=function(t){
  var card=base.apply(this,arguments),art=card.querySelector('.template-artwork');if(!art)return card;
  var btn=art.querySelector('.demo-cta');var html=(typeof previewMarkup!=='undefined'&&(previewMarkup[t.id]||previewMarkup.royal))||'';
  art.classList.add('mk');art.innerHTML='';
  var st=document.createElement('div');st.className='mk-stage';
  var ph=document.createElement('div');ph.className='mk-phone';ph.innerHTML='<div class="scr">'+html+'</div>';
  var cd=document.createElement('div');cd.className='mk-card';
  // la carte montre une autre partie de l'invitation (capture « suite »)
  if(SUITE.indexOf(t.id)>-1)cd.innerHTML='<img class="mk-suite" alt="" loading="lazy" src="templates/apercus/'+t.id+'-suite.jpg">';
  else{cd.innerHTML=html;var fr=cd.querySelector('iframe[srcdoc]');if(fr)fr.setAttribute('srcdoc',fr.getAttribute('srcdoc').replace(/<\/body>/i,'<script>addEventListener("load",function(){setTimeout(function(){scrollTo(0,innerHeight*1.15)},400)})<\/script></body>'));}
  st.append(ph,cd);art.append(st);if(btn)art.append(btn);
  requestAnimationFrame(function(){fitFrames(art)});
  return card;
 };
 addEventListener('resize',function(){document.querySelectorAll('.template-artwork.mk').forEach(fitFrames)});
 if(typeof renderCatalog==='function')renderCatalog();
 if(document.getElementById('inspirations')&&document.getElementById('inspirations').classList.contains('active')&&typeof farhaRenderInspirations==='function')farhaRenderInspirations();
})();
