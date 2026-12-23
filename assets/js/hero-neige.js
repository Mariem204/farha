/* Thème hiver : neige qui tombe dans le hero de la page d'accueil.
   Pour l'enlever après l'hiver : supprimer la balise <script> de ce fichier dans index.html. */
(function(){
 var hero=document.querySelector('#home .landing-hero');if(!hero)return;
 if(/[#&]i=/.test(location.hash))return; // jamais sur les liens d'invitation
 var calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
 var layer=document.createElement('div');layer.className='sky-deco fsn-layer';layer.setAttribute('aria-hidden','true');
 var cv=document.createElement('canvas');layer.append(cv);hero.append(layer);
 var ctx=cv.getContext('2d'),W=0,H=0,DPR=Math.min(2,window.devicePixelRatio||1);
 // Sprites dessinés une fois : flocon rond doux (3 niveaux de flou) et cristal à six branches.
 // Un léger contour rosé garde la neige visible sur le bas beige du ciel.
 var S=64;
 function dot(blur){var c=document.createElement('canvas');c.width=c.height=S;var g=c.getContext('2d'),r=S/2;
  var gr=g.createRadialGradient(r,r,0,r,r,r);
  if(blur===0){gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.42,'rgba(255,255,255,.95)');gr.addColorStop(.55,'rgba(222,196,206,.55)');gr.addColorStop(1,'rgba(255,255,255,0)')}
  else if(blur===1){gr.addColorStop(0,'rgba(255,255,255,.95)');gr.addColorStop(.5,'rgba(255,250,252,.6)');gr.addColorStop(1,'rgba(255,255,255,0)')}
  else{gr.addColorStop(0,'rgba(255,255,255,.55)');gr.addColorStop(.6,'rgba(255,255,255,.22)');gr.addColorStop(1,'rgba(255,255,255,0)')}
  g.fillStyle=gr;g.fillRect(0,0,S,S);return c}
 function crystal(){var c=document.createElement('canvas');c.width=c.height=S;var g=c.getContext('2d');g.translate(S/2,S/2);
  g.lineCap='round';
  [['rgba(190,150,165,.45)',4.2],['#ffffff',2.2]].forEach(function(st){g.strokeStyle=st[0];g.lineWidth=st[1];
   for(var k=0;k<6;k++){g.save();g.rotate(k*Math.PI/3);g.beginPath();
    g.moveTo(0,0);g.lineTo(0,-S*.42);
    g.moveTo(0,-S*.18);g.lineTo(-S*.09,-S*.27);g.moveTo(0,-S*.18);g.lineTo(S*.09,-S*.27);
    g.moveTo(0,-S*.3);g.lineTo(-S*.06,-S*.36);g.moveTo(0,-S*.3);g.lineTo(S*.06,-S*.36);
    g.stroke();g.restore()}});
  return c}
 var SP=[dot(0),dot(1),dot(2),crystal()];
 var mobile=innerWidth<700,N=calm?(mobile?18:30):(mobile?70:140),P=[],wind=0,windT=Math.random()*100;
 function rnd(a,b){return a+Math.random()*(b-a)}
 function spawn(p,anywhere){var z=Math.random(); // profondeur : 0 loin, 1 proche
  p.z=z;
  if(z>.9&&Math.random()<.55){p.sp=3;p.size=(mobile?.8:1)*rnd(16,26)}           // quelques beaux cristaux
  else{p.sp=z<.3?1:z<.94?0:2;p.size=(mobile?.9:1)*(z<.3?rnd(4,6):z<.94?rnd(6,12):rnd(18,30))}
  p.x=rnd(-.05,1.05)*W;p.y=anywhere?rnd(-.05,1)*H:-p.size-rnd(0,40);
  p.vy=rnd(.35,.7)*(.5+z*1.1);p.sway=rnd(0,6.28);p.vs=rnd(.008,.025);p.amp=rnd(.3,.9);
  p.rot=rnd(0,6.28);p.vr=rnd(-.01,.01);p.alpha=rnd(.7,1);return p}
 function size(){var r=layer.getBoundingClientRect();W=r.width;H=r.height;cv.width=Math.round(W*DPR);cv.height=Math.round(H*DPR)}
 size();for(var i=0;i<N;i++)P.push(spawn({},true));
 var rt;addEventListener('resize',function(){clearTimeout(rt);rt=setTimeout(size,150)});
 function draw(p){var sp=SP[p.sp];ctx.save();ctx.globalAlpha=p.alpha;ctx.translate(p.x,p.y);if(p.sp===3)ctx.rotate(p.rot);
  ctx.drawImage(sp,-p.size/2,-p.size/2,p.size,p.size);ctx.restore()}
 if(calm){ctx.setTransform(DPR,0,0,DPR,0,0);P.forEach(draw);return} // mouvement réduit : neige immobile
 var last=0,visible=true;
 function frame(t){requestAnimationFrame(frame);if(!visible||document.hidden){last=0;return}
  var dt=last?Math.min(3,(t-last)/16.7):1;last=t;
  windT+=.003*dt;wind=Math.sin(windT)*.35+Math.sin(windT*2.3)*.15;
  ctx.setTransform(DPR,0,0,DPR,0,0);ctx.clearRect(0,0,W,H);
  P.forEach(function(p){p.sway+=p.vs*dt;p.rot+=p.vr*dt;
   p.x+=(Math.sin(p.sway)*p.amp*.5+wind*(.4+p.z))*dt;p.y+=p.vy*dt;
   if(p.y>H+p.size)spawn(p,false);
   if(p.x>W+30)p.x=-20;else if(p.x<-30)p.x=W+20;
   draw(p)});
 }
 if('IntersectionObserver' in window)new IntersectionObserver(function(e){visible=e[0].isIntersecting}).observe(layer);
 requestAnimationFrame(frame);
})();
