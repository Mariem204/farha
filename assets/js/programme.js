(function(){
 if(typeof farhaTextPatch!=='function'||typeof readData!=='function')return;
 var N=4;
 farhaState.program=farhaState.program||{};
 function hhmm(t){t=String(t||'').trim();var m=t.match(/^(\d{1,2})\s*[:hH]\s*(\d{2})?/);if(!m)return '';var h=+m[1],mi=m[2]?+m[2]:0;return (h<10?'0':'')+h+':'+(mi<10?'0':'')+mi}
 // programme d'origine de chaque modèle
 function origProgram(t){
  if(!t)return null;var key=farhaKey(t),html='';
  if(t.custom&&typeof FARHA_CUSTOM_HTML==='object')html=FARHA_CUSTOM_HTML[t.id]||'';
  else if(typeof SOURCES==='object')html=SOURCES[key]||SOURCES[t.id]||'';
  // Huntrix · Concert : setlist [emoji, heure, titre, description]
  if(key==='huntrixConcert'&&typeof FARHA_HUNTRIX_CONCERT_ORIGINAL==='string'){var hs=FARHA_HUNTRIX_CONCERT_ORIGINAL.match(/\nset:(\[\[[\s\S]*?\]\])\}/);
   if(hs){try{var hl=JSON.parse(hs[1]).map(function(r){return [r[1],r[2],r[3]||'',r[0]]});hl.desc=true;hl.huntShift=true;return hl}catch(e){}}}
  if(!html)return null;
  var list=[],m;
  var st=html.search(/\b(program|events)\s*:\s*\[/),body='';
  if(st>=0){var i=html.indexOf('[',st),dep=0,j=i;for(;j<html.length;j++){var c=html[j];if(c==='[')dep++;else if(c===']'){dep--;if(!dep)break}}body=html.slice(i+1,j)}
  if(body){var re=/\[\s*["']([^"']*)["']\s*,\s*["']([^"']*)["'](?:\s*,\s*["']([^"']*)["'])?/g;while((m=re.exec(body)))list.push([m[1],m[2],m[3]||''])}
  if(!list.length){var re2=/<li>\s*<time>([^<]*)<\/time>\s*<span>([^<]*)<\/span>\s*<\/li>/g;while((m=re2.exec(html)))list.push([m[1],m[2].replace(/&amp;/g,'&'),'']);if(list.length)list.static=true}
  return list.length?list:null;
 }
 var cache={};function orig(t){if(!t)return null;if(!(t.id in cache)||!cache[t.id])cache[t.id]=origProgram(t);return cache[t.id]}
 function current(t){var o=orig(t);if(!o)return null;var v=farhaState.program[t.id];
  var sh=0;if(o.huntShift){var tv=String((document.getElementById('time')||{}).value||'16:00').match(/^(\d{2}):(\d{2})/);if(tv)sh=(+tv[1]*60+ +tv[2])-16*60}
  var mv=function(x){if(!sh||!x)return x;var n=((+x.slice(0,2)*60+ +x.slice(3)+sh)%1440+1440)%1440,h=Math.floor(n/60),mi=n%60;return (h<10?'0':'')+h+':'+(mi<10?'0':'')+mi};
  return Array.from({length:N},function(_,i){var r=(v&&v[i])||[],b=o[i]||['','',''];return [r[0]!=null?r[0]:mv(hhmm(b[0])),r[1]!=null?r[1]:b[1],r[2]!=null?r[2]:(b[2]||'')]})}
 // ---- formulaire
 var host=document.createElement('div');host.id='farhaProg';host.hidden=true;
 var anchor=document.getElementById('farhaDress');if(anchor)anchor.before(host);else return;
 var timer=0;
 function changed(){clearTimeout(timer);timer=setTimeout(function(){if(chosen&&chosen.custom&&typeof farhaCustomSync==='function')farhaCustomSync();else refreshCustom()},450)}
 function render(){
  var t=chosen,cur=current(t);host.hidden=!cur;if(!cur){host.replaceChildren();return}
  var lb=document.createElement('label');lb.textContent=farhaKey(t)==='huntrixConcert'?'La setlist (4 créneaux)':'Programme (4 créneaux)';var rows=[lb];
  cur.forEach(function(r,i){var row=document.createElement('div');row.className='pg-row';
   var a=document.createElement('input');a.type='time';a.value=r[0];a.setAttribute('aria-label','Heure du créneau '+(i+1));
   var b=document.createElement('input');b.value=r[1];b.maxLength=60;b.placeholder='Titre du créneau '+(i+1);b.setAttribute('aria-label','Titre du créneau '+(i+1));
   [a,b].forEach(function(inp,k){inp.addEventListener('input',function(){var v=farhaState.program[t.id]=current(t);v[i][k]=inp.value;changed()})});
   row.append(a,b);
   if(orig(t).desc){var c=document.createElement('input');c.className='pg-desc';c.value=r[2]||'';c.maxLength=80;c.placeholder='Description du créneau '+(i+1);c.setAttribute('aria-label','Description du créneau '+(i+1));
    c.addEventListener('input',function(){var v=farhaState.program[t.id]=current(t);v[i][2]=c.value;changed()});row.append(c)}
   rows.push(row)});
  host.replaceChildren.apply(host,rows);
 }
 var tm=document.getElementById('time');if(tm)tm.addEventListener('input',function(){if(chosen&&orig(chosen)&&orig(chosen).huntShift&&!farhaState.program[chosen.id])try{render()}catch(e){}});
 var rc=farhaRenderControls;farhaRenderControls=function(){rc.apply(this,arguments);try{render()}catch(e){console.warn('Farha : programme',e)}};
 // ---- données
 var rd=readData;readData=function(){var d=rd.apply(this,arguments);if(chosen&&farhaState.program[chosen.id])d.program=current(chosen);return d};
 var cl=farhaClean;farhaClean=function(d,t){var o=cl.apply(this,arguments);
  if(d&&Array.isArray(d.program))o.program=d.program.slice(0,N).map(function(r){r=Array.isArray(r)?r:[];return [/^\d{2}:\d{2}$/.test(r[0]||'')?r[0]:'',String(r[1]==null?'':r[1]).replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,60),String(r[2]==null?'':r[2]).replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,80)]});
  return o};
 function full(t,prog){var o=orig(t)||[];return prog.filter(function(r){return r[0]||r[1]}).map(function(r,i){return [r[0],r[1],o.desc&&r[2]!=null?r[2]:((o[i]&&o[i][2])||'')]})}
 var tp=farhaTextPatch;farhaTextPatch=function(t,d){var p=tp.apply(this,arguments);
  var prog=(d&&d.program)||(orig(t)?current(t):null); // toujours 4 créneaux maximum
  if(prog&&p&&typeof p==='object'){var f=full(t,prog);
   if(t.custom)p.program=f;else if(farhaKey(t)==='sidi')p.events=f;
   else if(farhaKey(t)==='huntrixConcert'){var oo=orig(t)||[],k=0;p.set=prog.map(function(r,i){return [r,i]}).filter(function(x){return x[0][0]||x[0][1]}).map(function(x){var r=x[0];return [(oo[x[1]]&&oo[x[1]][3])||'✨',r[0]?r[0].replace(':','h'):'',r[1],r[2]||'']})}}
  return p};
 // modèle à programme écrit en dur dans la page (Jardin des Oliviers)
 var bd=buildDoc;buildDoc=function(t,data){var html=bd.apply(this,arguments);
  try{var o=orig(t);if(!o||!o.static)return html;var d=farhaClean(data,t),prog=d.program||current(t);
   var esc=function(x){return String(x).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})};
   var li=full(t,prog).map(function(r){var m=r[0].match(/^(\d{2}):(\d{2})$/),tt=m?(+m[1])+'h'+(m[2]==='00'?'':m[2]):esc(r[0]);return '<li><time>'+tt+'</time><span>'+esc(r[1])+'</span></li>'}).join('\n    ');
   return html.replace(/(<ul class="timeline[^"]*">)[\s\S]*?(<\/ul>)/,'$1\n    '+li+'\n  $2');
  }catch(e){return html}};
})();
