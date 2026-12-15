(function(){
 var sec=document.getElementById('un-lien');if(!sec)return;
 var items=[].slice.call(sec.querySelectorAll('.ul-item')),scr=[].slice.call(sec.querySelectorAll('.ul-scr')),dotsBox=sec.querySelector('.ul-dots'),cur=0,timer=0,paused=false;
 items.forEach(function(){dotsBox.appendChild(document.createElement('i'))});var dots=[].slice.call(dotsBox.children);
 function go(i){cur=(i+items.length)%items.length;var k=items[cur].dataset.k;
  items.forEach(function(b,j){b.classList.toggle('on',j===cur);b.setAttribute('aria-pressed',j===cur?'true':'false')});
  scr.forEach(function(s){var on=s.dataset.k===k;if(on&&!s.classList.contains('on')){s.classList.remove('on');void s.offsetWidth}s.classList.toggle('on',on)});
  dots.forEach(function(d,j){d.classList.toggle('on',j===cur)})}
 function auto(){clearInterval(timer);timer=setInterval(function(){if(!paused&&visible)go(cur+1)},3800)}
 items.forEach(function(b,j){b.addEventListener('click',function(){go(j);auto()});b.addEventListener('mouseenter',function(){go(j);paused=true});b.addEventListener('mouseleave',function(){paused=false;auto()});b.addEventListener('focus',function(){go(j)})});
 var visible=true;try{new IntersectionObserver(function(e){visible=e[0].isIntersecting}).observe(sec)}catch(e){}
 // compte à rebours vivant (jusqu'à une date d'exemple)
 var t=Date.now()+124*864e5+8*36e5+15*6e4,cd={};sec.querySelectorAll('[data-cd]').forEach(function(el){cd[el.dataset.cd]=el});
 var p=function(n){return (n<10?'0':'')+n};
 setInterval(function(){var d=Math.max(0,t-Date.now());cd.d.textContent=Math.floor(d/864e5);cd.h.textContent=p(Math.floor(d/36e5)%24);cd.m.textContent=p(Math.floor(d/6e4)%60);cd.s.textContent=p(Math.floor(d/1e3)%60)},1000);
 go(0);auto();
})();
