(function(){
 if(typeof buildDoc!=='function')return;
 var bd=buildDoc;
 buildDoc=function(t,data){
  var html=bd.apply(this,arguments);
  try{
   var d=typeof farhaClean==='function'?farhaClean(data,t):data||{};
   if(!/^\d{4}-\d{2}-\d{2}$/.test(d.date||''))return html;
   var tm=/^\d{2}:\d{2}$/.test(d.time||'')?d.time:'19:00';
   var title=(typeof farhaOrderNames==='function'?farhaOrderNames(d):'').replace(/^Invitation\s*:\s*/,'')||'Notre fête';
   var cal={title:title.charAt(0).toUpperCase()+title.slice(1),date:d.date,time:tm,place:d.place||''};
   var code='('+function(cal){
    function go(){
     if(document.querySelector('a[href*="calendar.google.com"],.farha-cal'))return;
     var links=[].slice.call(document.querySelectorAll('a,button'));if(links.some(function(a){return /calendrier|calendar/i.test(a.textContent)}))return;
     var c=document.querySelector('#count,#cd,#countdown,.countdown,.count');if(!c)return;
     var p=function(n){return String(n).padStart(2,'0')},s=new Date(cal.date+'T'+cal.time+':00'),e=new Date(s.getTime()+4*3600e3);
     var f=function(x){return x.getFullYear()+p(x.getMonth()+1)+p(x.getDate())+'T'+p(x.getHours())+p(x.getMinutes())+'00'};
     var a=document.createElement('a');a.className='farha-cal';a.target='_blank';a.rel='noopener';a.textContent='📅 Ajouter au calendrier';
     a.href='https://calendar.google.com/calendar/render?action=TEMPLATE&text='+encodeURIComponent(cal.title)+'&dates='+f(s)+'/'+f(e)+'&ctz=Africa/Tunis&location='+encodeURIComponent(cal.place);
     a.style.cssText='display:table;margin:1.1rem auto 0;padding:.7rem 1.4rem;border:1.5px solid currentColor;border-radius:999px;color:inherit;text-decoration:none;font:inherit;font-size:.8rem;letter-spacing:.12em;text-transform:uppercase;background:transparent;position:relative;z-index:5';
     var host=c;while(host.parentElement&&host.parentElement.children.length===1&&host.parentElement!==document.body)host=host.parentElement;
     host.insertAdjacentElement('afterend',a);
    }
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();
    setTimeout(go,600);
   }+')('+JSON.stringify(cal)+');';
   var tag='<script>'+code.replace(/<\/script/gi,'<\\/script')+'<\/script>';
   var i=html.lastIndexOf('</body>');return i<0?html+tag:html.slice(0,i)+tag+html.slice(i);
  }catch(e){return html}
 };
})();
