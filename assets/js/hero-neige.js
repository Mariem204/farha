/* Thème hiver : flocons de neige en cristal qui tombent dans le hero de la page d'accueil.
   Pour l'enlever après l'hiver : supprimer la balise <script> de ce fichier dans index.html. */
(function(){
 var hero=document.querySelector('#home .landing-hero');if(!hero)return;
 if(/[#&]i=/.test(location.hash))return; // jamais sur les liens d'invitation
 var calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
 var layer=document.createElement('div');layer.className='sky-deco fsn-layer';layer.setAttribute('aria-hidden','true');
 var cv=document.createElement('canvas');layer.append(cv);hero.append(layer);
 var ctx=cv.getContext('2d'),W=0,H=0,DPR=Math.min(2,window.devicePixelRatio||1);
 var S=96; // taille des sprites dessinés une fois

 // Une branche de flocon, dessinée vers le haut ; elle est répétée 6 fois.
 var ARMS=[
  function(g){ // fougère : 3 paires de rameaux
   g.moveTo(0,0);g.lineTo(0,-.44);
   [[.14,.08],[.25,.1],[.35,.07]].forEach(function(b){g.moveTo(0,-b[0]);g.lineTo(-b[1],-b[0]-b[1]);g.moveTo(0,-b[0]);g.lineTo(b[1],-b[0]-b[1])})},
  function(g){ // rameaux + losange au bout
   g.moveTo(0,0);g.lineTo(0,-.34);
   g.moveTo(0,-.18);g.lineTo(-.11,-.26);g.moveTo(0,-.18);g.lineTo(.11,-.26);
   g.moveTo(0,-.34);g.lineTo(-.05,-.40);g.lineTo(0,-.46);g.lineTo(.05,-.40);g.lineTo(0,-.34)},
  function(g){ // étoile : rameaux en V et petit cercle central
   g.moveTo(0,-.08);g.lineTo(0,-.44);
   g.moveTo(0,-.22);g.lineTo(-.09,-.33);g.moveTo(0,-.22);g.lineTo(.09,-.33);
   g.moveTo(-.05,-.10);g.lineTo(0,-.15);g.lineTo(.05,-.10)},
  function(g){ // dendrite : rameaux en cascade
   g.moveTo(0,0);g.lineTo(0,-.45);
   [[.1,.06],[.18,.09],[.26,.12],[.34,.08]].forEach(function(b){g.moveTo(0,-b[0]);g.lineTo(-b[1]*.8,-b[0]-b[1]*.6);g.moveTo(0,-b[0]);g.lineTo(b[1]*.8,-b[0]-b[1]*.6)})}
 ];
 function crystal(k,thin){var c=document.createElement('canvas');c.width=c.height=S;var g=c.getContext('2d');
  g.translate(S/2,S/2);g.scale(S,S);g.lineCap='round';g.lineJoin='round';
  function path(){g.beginPath();for(var i=0;i<6;i++){g.save();g.rotate(i*Math.PI/3);ARMS[k](g);g.restore()}}
  // halo doux pour la lisibilité sur le bas beige du ciel, puis le trait blanc
  path();g.strokeStyle='rgba(150,110,128,.28)';g.lineWidth=(thin?.06:.075);g.stroke();
  path();g.strokeStyle='#fff';g.lineWidth=(thin?.032:.04);g.stroke();
  if(k===2){g.beginPath();g.arc(0,0,.07,0,6.3);g.strokeStyle='#fff';g.lineWidth=.025;g.stroke()}
  return c}
 function dot(){var c=document.createElement('canvas');c.width=c.height=S;var g=c.getContext('2d'),r=S/2;
  var gr=g.createRadialGradient(r,r,0,r,r,r);gr.addColorStop(0,'#fff');gr.addColorStop(.38,'rgba(255,255,255,.95)');gr.addColorStop(.52,'rgba(200,170,185,.35)');gr.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle=gr;g.fillRect(0,0,S,S);return c}
 var CR=[0,1,2,3].map(function(k){return crystal(k,false)}),CRT=[0,1,2,3].map(function(k){return crystal(k,true)}),DOT=dot();

 var mobile=innerWidth<700,N=calm?(mobile?20:36):(mobile?55:110),P=[],wind=0,windT=Math.random()*100;
 var M=mobile?.8:1;
 function rnd(a,b){return a+Math.random()*(b-a)}
 function spawn(p,anywhere){var r=Math.random();
  // mélange proche de l'image de référence : beaucoup de petits, des moyens, quelques grands
  if(r<.22){p.img=DOT;p.size=M*rnd(5,9);p.z=.2}
  else if(r<.62){p.img=CRT[(Math.random()*4)|0];p.size=M*rnd(12,18);p.z=.4}
  else if(r<.92){p.img=CR[(Math.random()*4)|0];p.size=M*rnd(20,30);p.z=.7}
  else{p.img=CR[(Math.random()*4)|0];p.size=M*rnd(32,44);p.z=1}
  p.x=rnd(-.05,1.05)*W;p.y=anywhere?rnd(-.05,1)*H:-p.size-rnd(0,60);
  p.vy=rnd(.3,.55)*(.55+p.z);p.sway=rnd(0,6.28);p.vs=rnd(.008,.022);p.amp=rnd(.25,.7);
  p.rot=rnd(0,1.05);p.vr=rnd(-.006,.006);p.alpha=rnd(.82,1);return p}
 function size(){var r=layer.getBoundingClientRect();W=r.width;H=r.height;cv.width=Math.round(W*DPR);cv.height=Math.round(H*DPR)}
 size();for(var i=0;i<N;i++)P.push(spawn({},true));
 var rt;addEventListener('resize',function(){clearTimeout(rt);rt=setTimeout(size,150)});
 function draw(p){ctx.save();ctx.globalAlpha=p.alpha;ctx.translate(p.x,p.y);ctx.rotate(p.rot);
  ctx.drawImage(p.img,-p.size/2,-p.size/2,p.size,p.size);ctx.restore()}
 if(calm){ctx.setTransform(DPR,0,0,DPR,0,0);P.forEach(draw);return} // mouvement réduit : neige immobile
 var last=0,visible=true;
 function frame(t){requestAnimationFrame(frame);if(!visible||document.hidden){last=0;return}
  var dt=last?Math.min(3,(t-last)/16.7):1;last=t;
  windT+=.003*dt;wind=Math.sin(windT)*.3+Math.sin(windT*2.3)*.12;
  ctx.setTransform(DPR,0,0,DPR,0,0);ctx.clearRect(0,0,W,H);
  P.forEach(function(p){p.sway+=p.vs*dt;p.rot+=p.vr*dt;
   p.x+=(Math.sin(p.sway)*p.amp*.5+wind*(.4+p.z))*dt;p.y+=p.vy*dt;
   if(p.y>H+p.size)spawn(p,false);
   if(p.x>W+40)p.x=-30;else if(p.x<-40)p.x=W+30;
   draw(p)});
 }
 if('IntersectionObserver' in window)new IntersectionObserver(function(e){visible=e[0].isIntersecting}).observe(layer);
 requestAnimationFrame(frame);
})();
