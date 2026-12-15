(function(){
 if(typeof resetPreview!=='function'||typeof buildDoc!=='function')return;
 var mq=matchMedia('(max-width:700px)');
 var box=document.createElement('div');box.id='farhaFS';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label','Aperçu de l’invitation');
 box.innerHTML='<iframe title="Aperçu de l’invitation" allow="autoplay"></iframe>'+
  '<button type="button" class="fs-close" aria-label="Fermer l’aperçu">✕</button>'+
  '<div class="fs-bar"><button type="button" class="fs-replay">↻ Rejouer</button><button type="button" class="fs-custom">Personnaliser ✦</button></div>';
 document.body.appendChild(box);
 var frame=box.querySelector('iframe'),bar=box.querySelector('.fs-bar'),hideT=0,prevOverflow='';
 function doc(){return buildDoc(chosen,Object.assign({map:'',message:''},farhaDefaults(chosen)))}
 function play(){frame.srcdoc=doc()}
 function open(){
  if(typeof chosen==='undefined'||!chosen)return;
  if(!box.classList.contains('on')){prevOverflow=document.documentElement.style.overflow;document.documentElement.style.overflow='hidden';box.classList.add('on')}
  play();try{box.querySelector('.fs-close').focus({preventScroll:true})}catch(e){}
 }
 function close(){if(!box.classList.contains('on'))return;box.classList.remove('on');frame.srcdoc='';document.documentElement.style.overflow=prevOverflow}
 box.querySelector('.fs-close').addEventListener('click',close);
 box.querySelector('.fs-replay').addEventListener('click',play);
 box.querySelector('.fs-custom').addEventListener('click',function(){close();if(typeof customize==='function')customize()});
 document.addEventListener('keydown',function(e){if(e.key==='Escape'&&box.classList.contains('on'))close()});
 mq.addEventListener&&mq.addEventListener('change',function(){if(!mq.matches)close()});
 window.farhaFullscreen={open:open,close:close};
 // sur téléphone : « Live preview », clic sur une carte et « Rejouer » ouvrent le plein écran au lieu du cadre de téléphone
 var rp=resetPreview;
 resetPreview=function(){
  if(!mq.matches)return rp.apply(this,arguments);
  try{var f=document.getElementById('detailFrame');if(f)f.srcdoc=''}catch(e){}
  open();
 };
 // quitter la page de détail ferme le plein écran
 if(typeof show==='function'){var sh=show;show=function(id){if(id!=='detail')close();return sh.apply(this,arguments)}}
})();
