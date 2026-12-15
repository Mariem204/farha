// Téléphone entier visible sans défiler : sa hauteur s'adapte à l'écran (520 à 740 px), le formulaire prend la même hauteur et défile.
(function(){
 var view=document.getElementById('custom');if(!view)return;
 var phone=view.querySelector('.phone'),panel=view.querySelector('.custom-layout>.panel'),cap=view.querySelector('.sticky p');if(!phone||!panel)return;
 var RATIO=.485; // proportions d'un iPhone récent (15 / 17)
 // Habillage du téléphone : Dynamic Island et barre d'accueil.
 var wrap=document.createElement('div');wrap.className='fi-wrap';phone.before(wrap);wrap.append(phone);
 phone.insertAdjacentHTML('beforeend','<span class="fi-island" aria-hidden="true"></span><span class="fi-home" aria-hidden="true"></span>');
 function fit(){
  var f=phone.querySelector('iframe');phone.style.height='';phone.style.width='';panel.style.maxHeight='';
  if(f){f.style.width='';f.style.height='';f.style.maxWidth='';f.style.transform=''}
  if(innerWidth<=800||!view.classList.contains('active'))return;
  var r=phone.getBoundingClientRect(),z=r.height/phone.offsetHeight||1,pz=panel.getBoundingClientRect().height/panel.offsetHeight||1;
  var capH=cap?cap.getBoundingClientRect().height+18:30;
  var vis=Math.max(560,Math.min(800,innerHeight-(r.top+scrollY)-capH-14));
  phone.style.height=(vis/z)+'px';phone.style.width=(vis*RATIO/z)+'px';panel.style.maxHeight=(vis/pz)+'px';
  // l'invitation est affichée en largeur de vrai téléphone (390 px) puis réduite : rien n'est coupé sur les côtés
  if(f){var iw=phone.clientWidth,ih=phone.clientHeight,sc=iw/390;if(iw>0&&sc<1){f.style.width='390px';f.style.height=(ih/sc)+'px';f.style.maxWidth='none';f.style.transformOrigin='0 0';f.style.transform='scale('+sc+')'}}
 }
 var t;addEventListener('resize',function(){clearTimeout(t);t=setTimeout(fit,100)});
 new MutationObserver(function(){requestAnimationFrame(fit)}).observe(view,{attributes:true,attributeFilter:['class']});
 fit();
})();
