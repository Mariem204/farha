(function(){
 if(typeof farhaCustomDefaults!=='function')return;
 // Libellés des clés connues ; les autres textes simples du CONFIG reçoivent un libellé tiré de leur nom.
 var LABELS={suite:'Phrase sous l’heure (facultatif)',prog1Title:'Programme · 1er moment (titre)',prog1Time:'Programme · 1er moment (heure)',prog2Title:'Programme · 2e moment (titre, facultatif)',prog2Time:'Programme · 2e moment (heure, facultatif)',prog3Title:'Programme · 3e moment (titre, facultatif)',prog3Time:'Programme · 3e moment (heure, facultatif)',prog4Title:'Programme · 4e moment (titre, facultatif)',prog4Time:'Programme · 4e moment (heure, facultatif)',prog5Title:'Programme · 5e moment (titre, facultatif)',prog5Time:'Programme · 5e moment (heure, facultatif)',progManucure:'Programme · manucure & cocktails (heure)',progToast:'Programme · toast à la mariée (heure)',progJeux:'Programme · jeux & confidences (heure)',progDanse:'Programme · danse (heure)',endTime:'Heure de fin (facultatif)',families:'Les familles (facultatif)',familyBride:'Famille de la mariée (facultatif)',familyGroom:'Famille du marié (facultatif)',invitText:'Texte de l’invitation',reception:'Lieu de la réception (dîner)',progAccueil:'Programme · accueil des invités (heure)',progBagues:'Programme · échange des bagues (heure)',progCocktail:'Programme · cocktail (heure)',progDiner:'Programme · dîner & soirée (heure)',school:'École / université',family:'La famille',signature:'Signature en bas (ex. عائلة بن علي, facultatif)',degree:'Diplôme obtenu',year:'Année (promotion)',verse:'Verset / citation',verseAr:'Verset en arabe (facultatif)',verseRef:'Référence du verset (facultatif)',prog1Desc:'Programme · 1er moment (description, facultatif)',prog2Desc:'Programme · 2e moment (description, facultatif)',prog3Desc:'Programme · 3e moment (description, facultatif)',prog4Desc:'Programme · 4e moment (description, facultatif)',prog5Desc:'Programme · 5e moment (description, facultatif)',story1Year:'Notre histoire · 1er souvenir (année)',story1Title:'Notre histoire · 1er souvenir (titre)',story1Text:'Notre histoire · 1er souvenir (texte)',story2Year:'Notre histoire · 2e souvenir (année)',story2Title:'Notre histoire · 2e souvenir (titre)',story2Text:'Notre histoire · 2e souvenir (texte)',story3Year:'Notre histoire · 3e souvenir (année)',story3Title:'Notre histoire · 3e souvenir (titre)',story3Text:'Notre histoire · 3e souvenir (texte)',whatsapp:'WhatsApp pour les réponses (ex. 21612345678)',
  title:'Titre',subtitle:'Sous-titre',host:'Invité par',parents:'Les parents',quote:'Citation',hashtag:'Hashtag',dressNote:'Indication Dress Code',childName:'Prénom de l’enfant',age:'Âge',city:'Ville',tagline:'Phrase d’accroche',story:'Notre histoire',venueType:'Type de lieu',brideAr:'Prénom de la mariée en arabe',mapLabel:'Texte sur la carte',dressTheme:'Thème de la tenue',rsvpBy:'Répondre avant le',groomAr:'Prénom du marié en arabe',dressCode:'Code vestimentaire',
  timeNote:'Fin de la fête (texte sous l’heure)',parent1Label:'Parent 1 · nom affiché',parent1Phone:'Parent 1 · téléphone',parent2Label:'Parent 2 · nom affiché (facultatif)',parent2Phone:'Parent 2 · téléphone (facultatif)',
  gateKicker:'Enveloppe · petit titre',gateTitle:'Enveloppe · titre',gateButton:'Enveloppe · bouton',gateHint:'Enveloppe · indication',alert:'Bandeau d’alerte',quote:'Phrase de la bulle',
  missionTitle:'Mission · titre',missionIntro:'Mission · texte',countTitle:'Titre du compte à rebours',dressTitle:'Dress code · titre',dressText:'Dress code · texte',
  rsvpTitle:'Confirmation · titre',yes:'Bouton « oui »',no:'Bouton « non »',footer:'Phrase de fin',footerSmall:'Petite phrase de fin'};
 var SKIP=['bride','groom','name','date','venue','venueShort','address','mapQuery','mapImage','mapLink','music','city','whatsapp','dressNote'];
 var DEFAULT_PROFILE={photos:[{sel:'#photo',mode:'bg',label:'Photo'},{sel:'img[data-photo]',mode:'img',label:'Photo encadrée'}],dress:'#swatches .swatch, #swatches span'};
 FARHA_PROFILES.custom=DEFAULT_PROFILE;
 // Emplacements photo nommés dans le modèle : <img data-farha-photo="Photo 1 du photomaton"> ou <div data-farha-photo="Photo de fond">
 function profileFor(html){var re=/<(\w+)[^>]*\sdata-farha-photo="([^"]+)"/g,m,ph=[];
  while((m=re.exec(html)))ph.push({sel:'[data-farha-photo="'+m[2].replace(/"/g,'')+'"]',mode:m[1].toLowerCase()==='img'?'img':'bg',label:m[2]});
  return ph.length?{photos:ph,dress:DEFAULT_PROFILE.dress}:DEFAULT_PROFILE}
 function useProfile(t){FARHA_PROFILES.custom=(t&&t.custom&&t.defaults&&t.defaults.profile)||DEFAULT_PROFILE}
 var bd=buildDoc;buildDoc=function(t){useProfile(t);return bd.apply(this,arguments)};
 var before=farhaCustomDefaults;
 farhaCustomDefaults=function(html){
  var d=before(html),m=html.match(/\nconst CONFIG = \{[\s\S]*?\n\};/),extras=[];
  if(m){var re=/\n  ([A-Za-z][A-Za-z0-9_]{0,29})\s*:\s*"([^"\n]*)"/g,x;
   while((x=re.exec(m[0]))){var k=x[1];if(SKIP.indexOf(k)>=0||k===d.second)continue;
    extras.push({key:k,def:x[2],label:LABELS[k]||k.replace(/([A-Z])/g,' $1').replace(/^./,function(c){return c.toUpperCase()})})}}
  d.profile=profileFor(html);d.extras=extras;d.hasMessage=!m||/\n  message\s*:/.test(m[0]);return d;
 };
 // Les modèles déjà chargés sont relus avec le nouveau calcul.
 if(typeof FARHA_CUSTOM_HTML==='object'&&typeof templates!=='undefined')templates.forEach(function(t){if(t.custom&&FARHA_CUSTOM_HTML[t.id])t.defaults=farhaCustomDefaults(FARHA_CUSTOM_HTML[t.id])});
 farhaState.extra=farhaState.extra||{};
 // Modèles intégrés : champs en plus des 4 champs habituels.
 var BUILTIN={diplome:[{key:'thesis',label:'Sujet de la soutenance',def:'Étude de l’effet des extraits de romarin sur la résistance bactérienne'}]};
 function extrasOf(t){return !t?[]:t.custom?(t.defaults&&t.defaults.extras||[]):(BUILTIN[t.id]||[])}
 // Zone des champs, juste après le lien Google Maps.
 var host=document.createElement('div');host.id='farhaExtra';var map=document.getElementById('map');if(map)map.after(host);
 function renderExtra(){
  var t=chosen,list=extrasOf(t),vals=farhaState.extra[t&&t.id]||{};
  // Programme facultatif (Portes de Pivoines) : champs vides au départ ; rien de rempli = pas de section programme.
  var EMPTY_PROG=['mariage-pivoines'],emptyProg=!!(t&&EMPTY_PROG.indexOf(t.id)>=0);
  if(emptyProg){var ex=farhaState.extra[t.id]=farhaState.extra[t.id]||{},init=false;
   list.forEach(function(e){if(/^prog\d/.test(e.key)&&ex[e.key]==null){ex[e.key]='';init=true}});vals=ex;
   if(init&&t.custom&&typeof farhaCustomSync==='function')setTimeout(farhaCustomSync,0)}
  // Mêmes champs déjà affichés (simple rafraîchissement de l'aperçu) : on ne les recrée pas,
  // sinon le champ en cours de saisie perd le focus (sur mobile on ne pouvait plus écrire).
  var sig=(t&&t.id)+'|'+list.map(function(e){return e.key}).join(',');
  if(host.dataset.sig===sig&&host.children.length){[].forEach.call(host.querySelectorAll('[data-key]'),function(inp){if(inp!==document.activeElement&&vals[inp.dataset.key]!=null)inp.value=vals[inp.dataset.key]});return}
  host.dataset.sig=sig;
  // Message personnalisé masqué si le modèle importé ne l'utilise pas.
  var msg=document.getElementById('message'),ml=document.querySelector('label[for="message"]'),hide=!!(t&&t.custom&&t.defaults&&t.defaults.hasMessage===false);
  if(msg)msg.hidden=hide;if(ml)ml.hidden=hide;
  host.replaceChildren.apply(host,[].concat.apply([],list.map(function(e){
   var id='fx_'+e.key,lb=document.createElement('label'),inp=document.createElement(e.def.length>70?'textarea':'input');
   lb.htmlFor=id;lb.textContent=emptyProg&&/^prog\d/.test(e.key)&&!/facultatif/.test(e.label)?e.label.replace(/\)$/,', facultatif)'):e.label;inp.id=id;inp.maxLength=e.def.length>150?800:200;inp.value=vals[e.key]!=null?vals[e.key]:e.def;inp.dataset.key=e.key;if(emptyProg&&!inp.value&&e.def&&/^prog\d+Title$/.test(e.key))inp.placeholder='ex. '+e.def;
   if(/[؀-ۿ]/.test(e.def))inp.dir='auto';
   // Heures du programme (« 20:00 ») : chiffres seulement, « : » posé tout seul, format 00:00.
   if(/^\d{1,2}:\d{2}$/.test(e.def)||(/^prog\w*Time$/.test(e.key)&&!e.def)){inp.inputMode='numeric';inp.placeholder='00:00';inp.maxLength=5;inp.autocomplete='off';inp.classList.add('fx-time');
    inp.addEventListener('input',function(ev){var d=inp.value.replace(/\D/g,'').slice(0,4);
     if(d.length&&+d[0]>2)d=('0'+d).slice(0,4);var h=d.slice(0,2),m=d.slice(2);if(+h>23)h='23';if(m.length===2&&+m>59)m='59';
     inp.value=d.length>2?h+':'+m:(d.length===2&&ev.inputType!=='deleteContentBackward'?h+':':h)},true);
    inp.addEventListener('blur',function(){var v=inp.value;if(/^\d{1,2}:$/.test(v)||/^\d{1,2}$/.test(v))v=('0'+v.replace(':','')).slice(-2)+':00';else if(/^\d:\d{2}$/.test(v))v='0'+v;else if(/^\d{2}:\d$/.test(v))v=v+'0';if(v!==inp.value){inp.value=v;inp.dispatchEvent(new Event('input'))}})}
   inp.addEventListener('input',function(){(farhaState.extra[t.id]=farhaState.extra[t.id]||{})[e.key]=inp.value;if(t.custom){if(typeof farhaCustomSync==='function')farhaCustomSync()}else if(typeof farhaSync==='function')farhaSync()});
   return[lb,inp]})));
 }
 var rc=farhaRenderControls;farhaRenderControls=function(){useProfile(chosen);rc.apply(this,arguments);try{renderExtra()}catch(e){}};
 // Les valeurs suivent le formulaire : aperçu, lien invité, commande.
 var rd=readData;readData=function(){var d=rd.apply(this,arguments);if(extrasOf(chosen).length){var v=farhaState.extra[chosen.id];if(v)d.extra=Object.assign({},v)}return d};
 var cl=farhaClean;farhaClean=function(d,t){var o=cl.apply(this,arguments);
  if(extrasOf(t).length&&d&&d.extra&&typeof d.extra==='object'){var keys=extrasOf(t).map(function(e){return e.key}),x={};
   Object.keys(d.extra).forEach(function(k){if(keys.indexOf(k)>=0)x[k]=String(d.extra[k]==null?'':d.extra[k]).replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g,' ').trim().slice(0,800)});o.extra=x}
  return o};
 var tp=farhaTextPatch;farhaTextPatch=function(t,d){var p=tp.apply(this,arguments);
  if(extrasOf(t).length&&d&&d.extra)Object.keys(d.extra).forEach(function(k){if(d.extra[k]!=null)p[k]=d.extra[k]});return p};
})();
