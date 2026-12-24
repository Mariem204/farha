(function(){
  var $=function(id){return document.getElementById(id)};
  /* ---------- avis réels (back-office → /api/reviews) ---------- */
  var sec=$('avis'), track=$('reviewsTrack'), dots=$('reviewsDots');
  function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
  function stars(n){return '★★★★★'.slice(0,n)+'☆☆☆☆☆'.slice(0,5-n)}
  function render(j){
    var list=(j.reviews||[]).filter(function(r){return r.message||(r.tags&&r.tags.length)});
    var avg=j.average||5, n=j.count||list.length;
    document.querySelectorAll('[data-rv-avg]').forEach(function(e){e.textContent=String(avg).replace('.',',')});
    document.querySelectorAll('[data-rv-count]').forEach(function(e){e.textContent=n});
    if(!sec||!track||!list.length)return;
    if(dots)dots.remove();
    sec.classList.add('fr-reviews');
    var head=sec.querySelector('#reviewsTitle');
    var sum=document.createElement('div');sum.className='rv-sum';
    sum.innerHTML='<span class="big"><span data-rv-avg>'+esc(String(avg).replace('.',','))+'</span>/5</span><span><span class="st">★★★★★</span><small><span data-rv-count>'+n+'</span> <span>avis de nos clients</span></small></span><a href="/avis">Voir tous les avis</a>';
    head.after(sum);
    function card(r){
      var msg=r.message?'<p dir="auto">'+esc(r.message)+'</p>':'';
      var tags=(r.tags||[]).length?'<div class="tags">'+r.tags.map(function(t){return '<span>'+esc(t)+'</span>'}).join('')+'</div>':'';
      var ini=esc((r.name||'F').charAt(0).toUpperCase());
      return '<figure class="rv-card" style="margin:0"><span class="st" aria-label="'+r.rating+' sur 5">'+stars(r.rating||5)+'</span>'+msg+tags+'<figcaption class="who"><i>'+ini+'</i><span>'+esc(r.name)+(r.model?'<small>'+esc(r.model)+'</small>':'')+'</span></figcaption></figure>';
    }
    var cards=list.map(card).join(''), reps=Math.max(1,Math.ceil(8/list.length));
    var once='';for(var k=0;k<reps;k++)once+=cards;
    var mq=document.createElement('div');mq.className='rv-mq';
    mq.innerHTML='<div class="rv-row" style="--d:'+Math.max(30,list.length*reps*7)+'s">'+once+once.replace(/<figure /g,'<figure aria-hidden="true" ')+'</div>';
    track.replaceWith(mq);
    sec.hidden=false;
    if(window.farhaApplyLang)window.farhaApplyLang();
  }
  fetch('/api/reviews').then(function(r){return r.ok?r.json():Promise.reject()}).then(render).catch(function(){});

  /* ---------- langue : Français / تونسي (page d'accueil) ---------- */
  var TN={
"Accueil":"الرئيسية","Thèmes":"الموديلات","L'Exception":"علاش فرحة","Tarifs":"الأسوام","Vos avis":"آراء الحرفاء",
"✦ FARHA · INVITATIONS DIGITALES ✦":"✦ فرحة · دعوات ديجيتال ✦","Créez votre":"اعمل دعوتك","invitation":"\u2060","inoubliable.":"اللي ما تتنساش.",
"Une invitation qui s’ouvre comme une lettre d’amour, s’anime au fil du scroll et raconte votre histoire. Personnalisez-la en quelques minutes.":"دعوة تتحلّ كيف جواب حب، تتحرّك وانت تسكرولي وتحكي حكايتكم. بدّلها على كيفك في دقايق.",
"Choisir un template ↗":"اختار موديل ↗","Personnaliser mon invitation ✦":"خصّص دعوتي ✦",
"avis de nos clients":"رأي من حرفاءنا","avis clients":"رأي حرفاء","Liens valables à vie":"الرابط صالح مدى الحياة","Paiement local en Tunisie":"خلاص محلي في تونس","Designs tunisiens":"تصاميم تونسية",
"PLUS QU'UNE INVITATION":"أكثر من دعوة","Votre invitation en seulement":"دعوتك في","3 étapes !":"3 مراحل برك!",
"I — PERSONNALISEZ":"I — خصّص","Remplissez vos informations":"عمّر المعلومات متاعك","Prénoms, date et lieu : votre invitation prend forme en direct.":"الأسامي، التاريخ والبلاصة: الدعوة تتكوّن قدّام عينيك.",
"II — CONFIRMEZ":"II — أكّد","Effectuez votre paiement":"اعمل الخلاص","Payez facilement, en quelques clics.":"خلّص بالساهل، في زوز كليكات.",
"III — PROFITEZ !":"III — استمتع!","Recevez votre invitation":"استلم دعوتك","Votre lien personnalisé est prêt à être partagé avec vos invités. Vous aurez aussi accès à votre espace privé pour suivre les confirmations et découvrir leurs petits mots !":"الرابط متاعك حاضر باش تبعثو للمعازيم. وزيد عندك فضاء خاص تتبّع فيه شكون جاي وتقرا كلامهم الحلو!",
"UNE SEULE INVITATION":"دعوة وحدة","Tout dans un seul lien !":"كل شي في رابط واحد!",
"Musique":"الموسيقى","La musique se lance dès que votre invité ouvre l’invitation.":"الموسيقى تبدا كيف المعزوم يحلّ الدعوة.",
"Chaque soirée à son adresse":"كل سهرة ببلاصتها","Le henné et le mariage peuvent avoir des lieux différents, chacun avec sa propre carte.":"الحنّة والعرس ينجمو يكونو في بلايص مختلفة، كل وحدة بخريطتها.",
"Compte à rebours":"العدّ التنازلي","Les jours et les heures restants avant le grand jour.":"الأيام والسوايع اللي قعدت للنهار الكبير.",
"Confirmation de présence":"تأكيد الحضور","Vos invités indiquent s’ils seront présents.":"المعازيم يقولولك كانهم جايين ولا لا.",
"Dress code":"الدريس كود","Les couleurs de votre thème, pour que vos invités s’accordent à la fête.":"ألوان الثيم متاعك، باش المعازيم يتماشاو مع الفرحة.",
"Un petit mot pour les mariés":"كلمة حلوة للعرسان","Chaque invité peut vous laisser un message et ses vœux de bonheur.":"كل معزوم ينجم يخلّيلكم ميساج ودعوة بالخير.",
"Nos nouveautés":"الجديد متاعنا","Les derniers modèles arrivés chez Farha : découvrez leur mini-site animé, puis personnalisez-le.":"آخر الموديلات اللي وصلت لفرحة: شوف الميني-سيت المتحرّك متاعها، ومن بعد خصّصو على كيفك.",
"Voir tous les modèles →":"شوف الموديلات الكل ←","Choisissez votre collection":"اختار الكوليكسيون متاعك","Parcourez chaque collection : les nouveaux modèles apparaissent en premier, à découvrir puis à personnaliser.":"دور في كل كوليكسيون: الموديلات الجديدة يطلعو الأوّلين، شوفهم ومن بعد خصّصهم.","Toutes les collections":"الكوليكسيونات الكل",
"ILS ONT CHOISI FARHA":"اختارو فرحة","Ce que disent nos clients":"شنوّة قالو حرفاءنا","Voir tous les avis":"شوف الآراء الكل",
"✦ FARHA · NOS FORMULES ✦":"✦ فرحة · العروض متاعنا ✦","À chaque fête, sa formule.":"لكل فرحة، العرض متاعها.","Une jolie invitation pour chaque fête, du modèle animé à la création pensée spécialement pour vous.":"دعوة مزيانة لكل فرحة، من الموديل المتحرّك للتصميم اللي نخمّمو فيه ليك انت بالذات.",
"01 · Essentiel":"01 · الأساسي","Votre invitation":"دعوتك","À partir de":"ابتداءً من","Choisissez un modèle animé et personnalisez vos informations.":"اختار موديل متحرّك وعمّر المعلومات متاعك.",
"Modèles animés au choix (mariage, wteya…)":"موديلات متحرّكة على كيفك (عرس، وطية…)","Prénoms et informations des mariés":"أسامي العرسان والمعلومات متاعهم","Date, heure et lieu de l’événement":"التاريخ، الوقت والبلاصة","Compte à rebours jusqu’au jour J":"عدّ تنازلي حتى للنهار الكبير","Lien Google Maps interactif":"رابط Google Maps","Photos personnalisées":"تصاور متاعكم","Musique d’ambiance au choix":"موسيقى على كيفك","Animations et transitions élégantes":"حركات وانتقالات أنيقة","Confirmation de présence (RSVP)":"تأكيد الحضور (RSVP)","Formulaire de messages aux mariés":"ميساجات للعرسان","Une seule langue (français)":"لغة وحدة (فرنسية)","Activation instantanée après la confirmation de paiement":"تتفعّل طول كيف يتأكّد الخلاص","Lien digital à partager avec vos invités":"رابط ديجيتال تبعثو للمعازيم","Lien valable à vie":"الرابط صالح مدى الحياة",
"Découvrir les thèmes":"شوف الموديلات","02 · Sur mesure":"02 · على القياس","Votre univers":"العالم متاعك","Création unique":"تصميم فريد","Une création unique imaginée spécialement pour vous.":"تصميم فريد نخمّمو فيه ليك انت بالذات.","Tout ce qui est inclus dans l’offre Essentiel, et bien plus encore :":"كل شي موجود في العرض الأساسي، وأكثر برشا:",
"Création entièrement sur mesure":"تصميم على القياس من الأوّل للآخر","Design unique imaginé pour vous":"ديزاين فريد معمول ليك","Inspiration à partir de vos photos":"نستلهمو من تصاوركم","Votre thème, vos couleurs, votre ambiance":"الثيم متاعك، الألوان متاعك، الجو متاعك","Typographies et illustrations personnalisées":"خطوط ورسومات خاصّة بيك","Animations créées selon vos envies":"حركات على ذوقك","Mise en page adaptée à votre histoire":"تنسيق يحكي حكايتكم","Liberté créative sur chaque détail":"حرّية كاملة في كل تفصيلة","Échange personnalisé autour de vos idées":"نحكيو معاك على أفكارك","Imaginons votre invitation":"يزّينا نتخيّلو دعوتك",
"Les prix des modèles varient selon le type d'événement. Les paiements et la publication individuelle des invitations ne sont pas encore automatisés.":"أسوام الموديلات تتبدّل حسب نوع المناسبة.",
"PAIEMENT":"الخلاص","Payez comme vous voulez":"خلّص كيف تحب","Après la commande, écrivez-nous sur WhatsApp : nous vous envoyons les détails de paiement. Votre invitation est activée dès réception de la photo du reçu.":"بعد الكوموند، ابعثلنا على الواتساب ونبعثولك تفاصيل الخلاص. الدعوة تتفعّل طول كيف توصلنا تصويرة الوصل.",
"Votre lien reste valable à vie":"الرابط متاعك يقعد صالح مدى الحياة","Pas d’abonnement, pas de date d’expiration : vos invités et vous gardez l’invitation pour toujours.":"لا اشتراك، لا تاريخ انتهاء: انت والمعازيم تقعدو بالدعوة ديما.",
"Banque Zitouna":"بنك الزيتونة","Mandat Minute":"مندا مينوت","Paiement mobile":"خلاص بالتليفون","Transfert d’argent":"تحويل فلوس","Virement bancaire":"تحويل بنكي","La Poste":"البريد التونسي",
"Coming soon":"قريبًا","✦ FARHA · PARTENAIRES":"✦ فرحة · الشركاء","Devenir partenaire ?":"تحب تولّي شريك؟","Bientôt chez Farha.":"قريب في فرحة.","Wedding planners, salles des fêtes, photographes, pâtissiers, boutiques de robes… Notre programme partenaires arrive bientôt pour proposer les invitations digitales Farha à vos clients.":"ويدينغ بلانرز، قاعات أفراح، مصوّرين، حلوانية، محلّات روب… برنامج الشركاء جاي قريب باش تقترحو دعوات فرحة الديجيتال على حرفاءكم.","✧ Restez à l’écoute":"✧ ابقاو معانا",
"QUESTIONS FRÉQUENTES":"أسئلة متكرّرة","Tout savoir sur Farha":"كل شي على فرحة","Quelques réponses avant de créer votre invitation.":"شوية أجوبة قبل ما تعمل دعوتك.",
"Puis-je personnaliser les couleurs et la musique ?":"نجم نبدّل الألوان والموسيقى؟","Oui. Vous pouvez choisir une couleur principale, une musique de démonstration ou un fichier audio pour l'aperçu. L'hébergement définitif des fichiers audio sera disponible avec la version en ligne.":"إيه. تنجم تختار لون رئيسي وموسيقى للدعوة متاعك.",
"Les invitations fonctionnent-elles sur téléphone ?":"الدعوات تخدم على التليفون؟","Oui, chaque invitation est conçue comme un mini-site mobile, avec des animations interactives et des sections à découvrir en faisant défiler l'écran.":"إيه، كل دعوة معمولة كيف ميني-سيت للتليفون، فيها حركات وأقسام تكتشفهم وانت تسكرولي.",
"Peut-on ajouter un lien Google Maps ?":"نجمو نزيدو رابط Google Maps؟","Oui, vous pouvez indiquer le lieu de votre événement et ajouter un lien Google Maps pendant la personnalisation.":"إيه، تنجم تكتب بلاصة المناسبة وتزيد رابط Google Maps وانت تخصّص الدعوة.",
"Comment partager mon invitation ?":"كيفاش نبعث دعوتي؟","Le partage via une URL publique personnalisée sera activé après la mise en place de l'hébergement et de la publication des commandes.":"تاخو رابط خاص بيك، تبعثو للمعازيم على الواتساب، الميسنجر ولا وين تحب.",
"UNE INVITATION. MILLE ÉMOTIONS.":"دعوة وحدة. ألف إحساس.","Votre histoire mérite":"حكايتكم تستاهل","une belle entrée.":"دخلة مزيانة.","Un souvenir digital qui commence bien avant le jour J. Une expérience à votre image, créée en quelques instants.":"ذكرى ديجيتال تبدا قبل النهار الكبير بياسر. تجربة تشبهلكم، تتعمل في دقايق.",
"✦ Modèles animés":"✦ موديلات متحرّكة","✦ Création sur mesure":"✦ تصميم على القياس","✦ Animations interactives":"✦ حركات تفاعلية","✦ Musique & personnalisation":"✦ موسيقى وتخصيص","✦ Conçu pour mobile":"✦ معمول للتليفون","Explorer les invitations ↗":"اكتشف الدعوات ↗",
"← Retour":"→ رجوع","Rechercher un thème…":"لوّج على موديل…","Tous nos modèles":"الموديلات الكل","Filtrez par événement, ouvrez la démo de chaque modèle, puis personnalisez-le.":"اختار المناسبة، حلّ الديمو متاع كل موديل، ومن بعد خصّصو على كيفك.","Budget":"الميزانية","Jusqu’à 20 DT":"حتى لـ 20 د","21 à 40 DT":"من 21 لـ 40 د","Plus de 40 DT":"أكثر من 40 د","Filtres":"الفلاتر","Événement":"المناسبة","Tous":"الكل","Wteya":"وطية","Fiançailles":"خطوبة","Bridal party":"بريدال بارتي","7enna":"حنّة","Baby shower":"بيبي شاور","Diplôme":"تخرّج","Business":"بيزنس","Fin d’année":"راس العام","Réveillons et soirées du Nouvel An":"سهريات راس العام","Lancements, signatures et événements pro":"إطلاقات، توقيعات و مناسبات مهنية","Création sur mesure":"تصميم على الطلب","Créations sur mesure":"تصاميم على الطلب","Réinitialiser les filtres":"نحّي الفلاتر","Voir tous les modèles":"شوف الموديلات الكل","Best-seller":"الأكثر طلبًا","◉ CLIQUEZ ICI":"◉ اضغط هنا","Nouveau modèle (preview)":"موديل جديد",
"← Tous les modèles":"→ الموديلات الكل","✦ Une histoire à raconter ✦":"✦ حكاية تتحكى ✦","Découvrez votre invitation comme vos invités la verront. Touchez l'écran, ouvrez l'enveloppe et faites défiler la magie.":"شوف دعوتك كيف باش يشوفوها المعازيم. المس الشاشة، حلّ الظرف وسكرولي.","Personnaliser mon invitation ↗":"خصّص دعوتي ↗","↻ Rejouer l'animation":"↻ عاود الحركة","▶ Voir l'invitation":"▶ شوف الدعوة","✧ Faites défiler l'écran du téléphone pour découvrir l'invitation ✧":"✧ سكرولي في شاشة التليفون باش تكتشف الدعوة ✧","Henna & Wteya":"حنّة ووطية","Baby shower":"بيبي شاور",
"Contact informations":"اتصل بينا","Invitations":"الدعوات","Mariage":"عرس","Anniversaire":"عيد ميلاد","Tahara":"طهارة","Aide":"مساعدة","Nous écrire":"ابعثلنا","Follow us":"تابعنا","Politique de confidentialité":"سياسة الخصوصية","Gestion des cookies":"الكوكيز"
  };
  var RX=[[/^(\d+) thèmes · (\d+)–(\d+) affichés$/,'$1 موديل · من $2 لـ $3'],[/^(\d+) thèmes?$/,'$1 موديل'],[/^Étape (\d) \/ 3 · Aperçu$/,'المرحلة $1 / 3 · المعاينة']];
  function tr(k){if(TN[k])return TN[k];for(var i=0;i<RX.length;i++)if(RX[i][0].test(k))return k.replace(RX[i][0],RX[i][1]);return null}
  var ROOTS=function(){return [document.querySelector('.farha-header'),$('home'),$('inspirations'),$('detail')].filter(Boolean)};
  var SKIP='#hmTrack,#hcRows,.hc-track,#catalog,.nv-carousel,.rv-row,script,style,svg,.ul-screen,.lang-sw';
  var ORIG=[];
  function lang(){try{return localStorage.getItem('farhaLang')==='tn'?'tn':'fr'}catch(e){return 'fr'}}
  function loadFonts(){if($('farhaTnFonts'))return;var l=document.createElement('link');l.id='farhaTnFonts';l.rel='stylesheet';l.href='https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Tajawal:wght@400;500;700&display=swap';document.head.appendChild(l)}
  function toTn(){
    loadFonts();
    ROOTS().forEach(function(r){var w=document.createTreeWalker(r,NodeFilter.SHOW_TEXT),n,todo=[];while((n=w.nextNode())){if(n.parentElement.closest(SKIP))continue;var k=n.textContent.replace(/\s+/g,' ').trim();if(k&&!n.__tn&&tr(k))todo.push([n,k])}
      r.querySelectorAll('[placeholder]').forEach(function(e){var k=e.getAttribute('placeholder');if(TN[k]){ORIG.push([e,k,1]);e.setAttribute('placeholder',TN[k])}});
      todo.forEach(function(x){var n=x[0],t=n.textContent,lead=t.match(/^\s*/)[0],tail=t.match(/\s*$/)[0];ORIG.push([n,t]);n.__tn=1;n.textContent=lead+tr(x[1])+tail;var p=n.parentElement;if(!p.hasAttribute('data-tn')){p.setAttribute('data-tn','');p.setAttribute('dir','rtl')}})});
  }
  function toFr(){ORIG.forEach(function(x){if(x[2]){x[0].setAttribute('placeholder',x[1]);return}x[0].__tn=0;x[0].textContent=x[1]});ORIG=[];document.querySelectorAll('[data-tn]').forEach(function(e){e.removeAttribute('data-tn');e.removeAttribute('dir')})}
  function apply(){var l=lang();toFr();document.documentElement.classList.toggle('lang-tn',l==='tn');if(l==='tn')toTn();
    document.querySelectorAll('.lang-sw span').forEach(function(s){s.classList.toggle('on',s.getAttribute('data-l')===l)});}
  window.farhaApplyLang=apply;
  var mo=new MutationObserver(function(){if(lang()!=='tn'||mo.busy)return;mo.busy=1;requestAnimationFrame(function(){toTn();mo.busy=0})});
  ['inspirations','detail','home'].forEach(function(id){var e=$(id);if(e)mo.observe(e,{childList:true,subtree:true,characterData:true})});
  function sw(where,cls){if(!where)return;var b=document.createElement('button');b.type='button';b.className='lang-sw '+cls;b.setAttribute('aria-label','Langue du site : Français ou تونسي');
    b.innerHTML='<span data-l="fr" lang="fr">FR</span><span data-l="tn" lang="ar">تونسي</span>';
    b.onclick=function(){var nl=lang()==='tn'?'fr':'tn';try{localStorage.setItem('farhaLang',nl)}catch(e){}apply()};where.appendChild(b);return b}
  sw(document.querySelector('.farha-header'),'ls-nav');
  var hc=document.querySelector('#home .hero-copy');if(hc){var w=document.createElement('div');w.className='ls-hero-wrap';hc.insertBefore(w,hc.firstChild);sw(w,'ls-hero')}
  apply();
})();
