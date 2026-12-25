/* 比學比修｜網頁版・手機版共用程式
   功能：情境學法、隨緣一抽（轉盤／九宮格）、經文檢索、每日一推、學法足跡、蓋章謝謝師父 */
(function(){
'use strict';
var VER = document.body.getAttribute('data-ver') || 'web';
var REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
var OFFICIAL_SEARCH = 'https://search.falundafa.org/searchjw/big5hkscs/';
var $ = function(s,r){return (r||document).querySelector(s)};
var $$ = function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
var esc = function(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')};
var phone = function(){return innerWidth<=768};
var slow = function(){var c=navigator.connection;return !!(c&&(c.saveData||/2g/.test(c.effectiveType||'')))};
var store = {get:function(k){try{return localStorage.getItem(k)}catch(e){return null}},set:function(k,v){try{localStorage.setItem(k,v)}catch(e){}},del:function(k){try{localStorage.removeItem(k)}catch(e){}}};
var loadSet = function(k){try{return new Set(JSON.parse(store.get(k)||'[]'))}catch(e){return new Set()}};
var DATA = window.BXBX_DATA;
var stamped = loadSet('bxbx-stamped');
var readScen = loadSet('bxbx-read');
var pad = function(n){return (n<10?'0':'')+n};

/* ---------- 個人雲端鑰匙（免註冊・掃一次 QR 終身自動同步） ---------- */
var SYNC_API = (location.hostname === 'event.bymyway.com' ? '' : 'https://event.bymyway.com') + '/api/bxbx/sync';
var KEY_STORE = 'bxbx-cloud-key';
var KEY_RE = /^[A-Za-z0-9_-]{16,48}$/;
var cloudKey = (function(){var k=(store.get(KEY_STORE)||'').trim();return KEY_RE.test(k)?k:''})();
var cloudState = {status: cloudKey ? 'syncing' : 'ready', updatedAt:'', lastSyncMs:0, syncing:false};
var syncTimer = null;
var syncSeq = 0;

var PAGES = {
  scen:  {title:'情境學法', lead:'遇到哪一種處境，就點那個情境，讀師父在經書裡的相關講法。'},
  random:{title:'隨緣一抽', lead:'不知道先讀哪一段，就交給緣分：轉盤轉出情境，或翻一張牌揭曉經文。'},
  search:{title:'經文檢索', lead:'打一小段字，立刻在本庫收錄的經文裡找到命中的段落。'},
  daily: {title:'每日一推', lead:'每天一段，今天大家讀到同一段，明天自動換下一段。'},
  foot:  {title:'學法足跡', lead:'讀過的情境、蓋過章的經文，都在這裡逐一點亮。'}
};
var ORDER = ['scen','random','search','daily','foot'];

/* ---------- 資料小工具 ---------- */
function segsOf(n){return DATA.segments.filter(function(s){return s.scen===n})}
function srcName(s){var x=s.source||{};return x.verified&&x.display?x.display:s.label}
function bookNames(){var m={};DATA.segments.forEach(function(s){var t=s.source&&s.source.title;if(t)m[t]=(m[t]||0)+1});return Object.keys(m).sort(function(a,b){return m[b]-m[a]})}
function scenStamped(n){return segsOf(n).some(function(s){return stamped.has(s.id)})}
function getTihuStamps(){return Math.max(0,parseInt(store.get('bxbx-tihu-stamps')||'0',10)||0)}
function save(skipCloud){
  store.set('bxbx-stamped',JSON.stringify(Array.from(stamped)));
  store.set('bxbx-read',JSON.stringify(Array.from(readScen)));
  if(!skipCloud)scheduleCloudSync();
}

/* ---------- ⑥ 經文卡（內容由資料產生）＋㊵ 長文自動收合＋㉝ 蓋章 ---------- */
function cardHTML(seg,opts){
  opts=opts||{};
  var long=seg.text.length>260&&!opts.full;
  var body=esc(seg.text);
  if(opts.keyword){var kw=esc(opts.keyword).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');body=body.replace(new RegExp(kw,'g'),function(m){return '<mark>'+m+'</mark>'})}
  var st=stamped.has(seg.id),s=seg.source||{};
  var origin='出處：'+esc(srcName(seg));
  if(s.title&&s.display&&s.display.indexOf(s.title.replace(/[《》〈〉]/g,''))<0)origin+='<br>'+esc(s.title);
  return '<article class="card" data-id="'+esc(seg.id)+'">'
    +'<div class="seal'+(st?' on':'')+'" aria-hidden="true"><span>謝謝<br>師父</span></div>'
    +'<div class="card-top"><span class="chip-src">'+esc(srcName(seg))+'</span>'+(opts.noTag?'':'<span class="scen-tag">'+esc(seg.label)+'</span>')+'</div>'
    +'<div class="quote'+(long?' clamp':'')+'">'+body+'</div>'
    +'<div class="card-acts">'
      +(long?'<button class="btn btn-line act-expand" type="button" aria-expanded="false">展開全文</button>':'')
      +'<button class="btn btn-navy act-origin" type="button" aria-expanded="false">出處何處</button>'
      +'<button class="btn btn-gold act-thanks" type="button"'+(st?' disabled':'')+'>'+(st?'已蓋章，謝謝師父':'謝謝師父，得到啟發')+'</button>'
      +(opts.goScen?'<a class="btn btn-line" href="#scen-'+seg.scen+'" data-go="scen-'+seg.scen+'">讀這個情境的全部經文</a>':'')
    +'</div>'
    +'<div class="origin" hidden>'+origin+'</div>'
  +'</article>';
}
document.addEventListener('click',function(e){
  var b=e.target.closest&&e.target.closest('.act-expand,.act-origin,.act-thanks');if(!b)return;
  var card=b.closest('.card');
  if(b.classList.contains('act-expand')){var q=$('.quote',card),open=q.classList.toggle('clamp');b.textContent=open?'展開全文':'收起';b.setAttribute('aria-expanded',!open);
    if(open){var top=card.getBoundingClientRect().top;if(top<0)scrollBy({top:top-headH()-16,behavior:REDUCE?'auto':'smooth'})}}
  else if(b.classList.contains('act-origin')){var o=$('.origin',card);o.hidden=!o.hidden;b.setAttribute('aria-expanded',!o.hidden)}
  else{
    var id=card.dataset.id;stamped.add(id);save();
    $$('.card[data-id="'+id+'"]').forEach(function(c){var sl=$('.seal',c);sl.classList.add('on');if(c===card&&!REDUCE)sl.classList.add('pop');
      var t=$('.act-thanks',c);t.disabled=true;t.textContent='已蓋章，謝謝師父'});
    burstConfetti(b);refreshMarks();
  }
});

/* ---------- 頁面：情境 ---------- */
function photo(src,w,h,alt,c,pos){return '<figure class="pg-photo" style="--c:'+c+'"><img class="fade" src="images/'+src+'" width="'+w+'" height="'+h+'"'+(pos?' style="object-position:'+pos+'"':'')+' loading="lazy" decoding="async" alt="'+alt+'"></figure>'}
function renderScenHome(){
  var p=$('#page-scen');
  var cards=DATA.scenarios.map(function(name,i){var n=i+1,c=segsOf(n).length;
    return '<li data-k="'+esc(name)+'"><button class="scen-card" type="button" data-go="scen-'+n+'"><span class="no">第 '+pad(n)+' 情境</span><span class="name">'+esc(name)+'</span>'
      +'<span class="meta"><span><b>'+c+'</b> 段經文</span><i class="lit'+(scenStamped(n)?' on':'')+'" title="蓋過章會亮起"></i></span></button></li>'}).join('');
  p.innerHTML='<div class="pg-head grid-min">'+photo('meditate-lawn.webp',631,600,'草地上盤腿打坐的煉功人','#7f9a6a')
    +'<div><p class="eyebrow rise">'+DATA.scenarios.length+' 個情境</p><h2 class="h2 rise">你現在遇到<em>什麼情境</em>？</h2>'
    +'<p class="lead">點一個情境，看師父在經書裡怎麼指導。情境會慢慢增加，最多到 108 種。</p>'
    +'<div class="finder"><label class="sr-only" for="scenFind">找情境</label><input id="scenFind" type="search" placeholder="找情境，例如：家人" autocomplete="off"><output id="scenOut">共 '+DATA.scenarios.length+' 個</output></div></div></div>'
    +'<ol class="scen-grid" id="scenGrid">'+cards+'<li class="none" hidden>找不到這個情境，換個字試試看，或用「經文檢索」找經文裡的字。</li></ol>';
  var inp=$('#scenFind');
  inp.addEventListener('input',function(){var q=inp.value.trim(),n=0;
    $$('#scenGrid li[data-k]').forEach(function(li){var hit=!q||li.dataset.k.indexOf(q)>-1;li.hidden=!hit;if(hit)n++});
    $('#scenGrid .none').hidden=n>0;$('#scenOut').textContent=q?'找到 '+n+' 個':'共 '+DATA.scenarios.length+' 個'});
  after(p);
}
function renderScenList(n){
  var p=$('#page-scen'),list=segsOf(n),N=DATA.scenarios.length;
  readScen.add(n);save();
  var prev=n>1?n-1:N,next=n<N?n+1:1;
  p.innerHTML='<button class="btn btn-line back-btn" type="button" data-go="scen">‹ 回情境列表</button>'
    +'<div class="list-head grid-min"><div><p class="eyebrow">第 '+pad(n)+' 情境・收錄 '+list.length+' 段經文</p><h2 class="h2 rise">'+esc(DATA.scenarios[n-1])+'</h2></div>'
    +'<div class="pn"><button class="btn btn-line" type="button" data-go="scen-'+prev+'">‹ 上一個</button><button class="btn btn-line" type="button" data-go="scen-'+next+'">下一個 ›</button></div></div>'
    +list.map(function(s){return cardHTML(s,{noTag:true})}).join('');
  after(p);refreshMarks();
}

/* ---------- 頁面：隨緣一抽 ---------- */
var wheelScens=[],wheelAngle=0,spinning=false,flipN=0;
var SPIN_SVG='<svg class="ul-i ul-spin spin-ico" viewBox="0 0 24 24" aria-hidden="true"><circle class="ring" cx="12" cy="12" r="9"/><circle class="petal" cx="12" cy="12" r="3"/></svg>';
function renderRandom(){
  var p=$('#page-random');
  p.innerHTML='<div class="pg-head grid-min">'+photo('hands-lotus.webp',676,600,'雙手結印、閉目靜心的煉功人','#6b7f5b')
    +'<div><p class="eyebrow rise">隨緣一抽</p><h2 class="h2 rise">交給<em>緣分</em>，讀一段</h2><p class="lead">心裡有事、不知從何讀起，就轉一轉，或翻一張牌。</p></div></div>'
    +'<div class="toggle-row" role="group" aria-label="抽法"><button class="btn on" type="button" id="tgWheel" aria-pressed="true">幸運大轉盤</button><button class="btn btn-line" type="button" id="tgNine" aria-pressed="false">九宮格翻牌</button></div>'
    +'<div class="rand-stage" id="randWheel"><div class="wheel-wrap"><div class="wheel-pointer"></div><button class="wheel-center" type="button" id="wheelCenter" aria-label="按中間比學比修，轉一轉"><span>比學<br>比修</span></button><canvas id="wheel" width="680" height="680" role="img" aria-label="幸運大轉盤：十二個情境"></canvas></div>'
      +'<div class="spin-row"><button class="btn btn-gold pulse-cta" type="button" id="spinBtn">'+SPIN_SVG+'<span>轉一轉</span></button><button class="btn btn-ghost" type="button" id="reWheel">換一組情境</button></div></div>'
    +'<div class="rand-stage" id="randNine" hidden><div class="nine" id="nineGrid"></div><p class="flip-count" aria-live="polite">已翻 <b id="flipN">0</b>／9 張</p>'
      +'<div class="spin-row"><button class="btn btn-gold" type="button" id="nineReset">重新洗牌</button></div></div>'
    +'<div id="randResult" class="search-out" aria-live="polite"></div>';
  $('#tgWheel').onclick=function(){switchRand(true)};$('#tgNine').onclick=function(){switchRand(false)};
  $('#spinBtn').onclick=spinWheel;$('#wheelCenter').onclick=spinWheel;$('#reWheel').onclick=function(){if(!spinning){pickWheel();drawWheel()}};$('#nineReset').onclick=buildNine;
  pickWheel();drawWheel();
  if(document.fonts&&document.fonts.load)document.fonts.load('700 30px "Noto Serif TC"','比學比修情境').then(drawWheel,function(){});
  buildNine();after(p);
}
function switchRand(w){
  $('#randWheel').hidden=!w;$('#randNine').hidden=w;
  [['#tgWheel',w],['#tgNine',!w]].forEach(function(x){var b=$(x[0]);b.classList.toggle('on',x[1]);b.classList.toggle('btn-line',!x[1]);b.setAttribute('aria-pressed',x[1])});
}
function pickWheel(){var idx=DATA.scenarios.map(function(_,i){return i+1});for(var i=idx.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=idx[i];idx[i]=idx[j];idx[j]=t}wheelScens=idx.slice(0,12)}
function drawWheel(){
  var cv=$('#wheel');if(!cv)return;var c=cv.getContext('2d'),R=340,cx=R,cy=R;
  var fills=['#0b1d47','#f3cf7a','#13306e','#e2ae55'],texts=['#f3cf7a','#0b1d47','#fbe7b8','#2a1a03'];
  c.clearRect(0,0,680,680);
  c.beginPath();c.arc(cx,cy,R-2,0,Math.PI*2);c.fillStyle='#06112e';c.fill();
  c.lineWidth=6;c.strokeStyle='#d1a577';c.stroke();
  wheelScens.forEach(function(n,i){
    var a0=i*Math.PI/6-Math.PI/2,a1=a0+Math.PI/6;
    c.beginPath();c.moveTo(cx,cy);c.arc(cx,cy,R-26,a0,a1);c.closePath();c.fillStyle=fills[i%4];c.fill();
    c.strokeStyle='rgba(255,250,240,.85)';c.lineWidth=2;c.stroke();
    var mid=a0+Math.PI/12,norm=(mid+Math.PI*2)%(Math.PI*2),left=norm>Math.PI/2&&norm<Math.PI*1.5;
    c.save();c.translate(cx,cy);c.rotate(left?mid+Math.PI:mid);c.fillStyle=texts[i%4];
    c.font='700 27px "Noto Serif TC","Songti TC",serif';c.textAlign=left?'left':'right';c.textBaseline='middle';
    var name=DATA.scenarios[n-1].split(/[、，]/)[0];if(name.length>6)name=name.slice(0,6)+'…';c.fillText(name,left?-(R-48):R-48,0);c.restore();
  });
  for(var k=0;k<24;k++){var a=k*Math.PI/12;c.beginPath();c.arc(cx+Math.cos(a)*(R-13),cy+Math.sin(a)*(R-13),4.5,0,7);c.fillStyle=k%2?'#fff3c4':'#e8a93f';c.fill()}
  var g=c.createRadialGradient(cx,cy-20,6,cx,cy,84);g.addColorStop(0,'#244f9e');g.addColorStop(1,'#06112e');
  c.beginPath();c.arc(cx,cy,82,0,Math.PI*2);c.fillStyle=g;c.fill();c.lineWidth=5;c.strokeStyle='#f3cf7a';c.stroke();
  c.fillStyle='#f3cf7a';c.font='900 40px "Noto Serif TC","Songti TC",serif';c.textAlign='center';c.textBaseline='middle';
  c.fillText('比學',cx,cy-23);c.fillText('比修',cx,cy+25);
}
function spinWheel(){
  if(spinning)return;spinning=true;var btn=$('#spinBtn');btn.classList.add('spinning');btn.lastChild.textContent='轉動中';
  $('#randResult').innerHTML='';
  var pick=Math.floor(Math.random()*12);
  var target=Math.ceil(wheelAngle/360)*360+(REDUCE?0:360*6)+(360-(pick*30+15));
  wheelAngle=target;$('#wheel').style.transform='rotate('+wheelAngle+'deg)';
  setTimeout(function(){
    spinning=false;btn.classList.remove('spinning');btn.lastChild.textContent='再轉一次';
    var n=wheelScens[pick],list=segsOf(n),seg=list[Math.floor(Math.random()*list.length)];
    showResult('轉到了情境：'+DATA.scenarios[n-1],seg);
  },REDUCE?100:4700);
}
function buildNine(){
  var g=$('#nineGrid');if(!g)return;$('#randResult').innerHTML='';flipN=0;$('#flipN').textContent='0';
  var all=DATA.segments.slice();for(var i=all.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=all[i];all[i]=all[j];all[j]=t}
  var picks=all.slice(0,9);
  g.innerHTML=picks.map(function(s,i){return '<button class="tile" type="button" data-i="'+i+'" aria-label="第 '+(i+1)+' 張牌，點一下翻開"><span class="tile-inner">'
    +'<span class="tile-face tile-front"><span><b>'+(i+1)+'</b>點我翻牌</span></span>'
    +'<span class="tile-face tile-back">'+esc(s.label)+'</span></span></button>'}).join('');
  $$('.tile',g).forEach(function(t){t.onclick=function(){
    var seg=picks[+t.dataset.i];
    if(!t.classList.contains('flipped')){t.classList.add('flipped');flipN++;$('#flipN').textContent=flipN}
    setTimeout(function(){showResult('翻到這一段：'+seg.label,seg)},REDUCE?0:650);
  }});
}
function showResult(title,seg){
  var r=$('#randResult');
  r.innerHTML='<p class="result-count">'+esc(title)+'</p>'+cardHTML(seg,{goScen:true});
  after(r);goTo(r,true);
}

/* ---------- 頁面：經文檢索（⑯ 關鍵字記在網址＋常用詞自動長出） ---------- */
var HOT=['向內找','心性','執著','學法','煉功','矛盾','業力','救人','提高','善','忍','慈悲','精進','消業','正念','病業'];
var searchTimer=null;
function hits(kw){return DATA.segments.filter(function(s){return s.text.indexOf(kw)>-1||s.label.indexOf(kw)>-1||(s.source&&s.source.display&&s.source.display.indexOf(kw)>-1)})}
/* 困難輸入拆關鍵詞：去虛詞贅字，取核心詞與雙字詞計分比對（例：我被騙了→被騙） */
function coreTerms(kw){
  var s=String(kw).replace(/[\s，。！？、；：「」『』（）()…·,.!?;:'"\-—]/g,'');
  s=s.replace(/^(我|我們|自己|現在|最近|真的|覺得|感覺|想要|應該|怎麼|怎麼辦|為什麼|請問)+/,'');
  var stop='我了的嗎呢吧啊呀喔哦就都也很還又再把讓給跟和與在是有沒這那個們他她它你您會能要想去來到說講看聽做事時候問題困難遇到碰到';
  var clean=s.split('').filter(function(c){return stop.indexOf(c)<0}).join('');
  var terms=[],seen={};
  function add(x){if(x&&x.length>=2&&!seen[x]){seen[x]=1;terms.push(x)}}
  if(clean.length>=2&&clean.length<=6)add(clean);
  for(var i=0;i+1<clean.length;i++)add(clean.substr(i,2));
  for(var j=0;j+2<clean.length;j++)add(clean.substr(j,3));
  if(!terms.length&&s.length>=2)add(s);
  return {core:clean||s,terms:terms};
}
function scoredHits(kw){
  var ct=coreTerms(kw);
  if(kw.length<=4){var exact=hits(kw);if(exact.length)return{list:exact,core:kw,terms:[kw],exact:true}}
  var scored=DATA.segments.map(function(s){
    var score=0;
    ct.terms.forEach(function(term){
      if(s.label.indexOf(term)>-1)score+=12;
      if(s.source&&s.source.display&&s.source.display.indexOf(term)>-1)score+=3;
      var idx=0,cnt=0;while((idx=s.text.indexOf(term,idx))>-1&&cnt<5){cnt++;idx+=term.length}
      score+=cnt*2;
    });
    if(s.text.indexOf(kw)>-1)score+=50;
    return{s:s,score:score};
  }).filter(function(x){return x.score>=4}).sort(function(a,b){return b.score-a.score});
  return{list:scored.slice(0,30).map(function(x){return x.s}),core:ct.core,terms:ct.terms,exact:false,total:scored.length};
}
function renderSearch(){
  var p=$('#page-search');
  var hot=HOT.map(function(k){return [k,hits(k).length]}).filter(function(x){return x[1]>0}).sort(function(a,b){return b[1]-a[1]}).slice(0,12);
  p.innerHTML='<div class="pg-head grid-min">'+photo('books-sky.webp',960,300,'藍天白雲上的《轉法輪》','#9cc2ea','90% 50%')
    +'<div><p class="eyebrow rise">經文檢索</p><h2 class="h2 rise">打幾個字，<em>找到那一段</em></h2>'
    +'<p class="lead">在本庫收錄的 '+DATA.segments.length+' 段經文裡找；查全部經書，請到官網經書檢索。</p></div></div>'
    +'<div class="search-box"><label class="sr-only" for="kw">輸入關鍵字</label><input class="search-in" id="kw" type="search" placeholder="輸入關鍵字，或寫下困難，例如：我被騙了" autocomplete="off"></div>'
    +'<div class="hot" id="hot"><span>常用詞</span>'+hot.map(function(x){return '<button type="button" data-kw="'+esc(x[0])+'">'+esc(x[0])+'<i>'+x[1]+'</i></button>'}).join('')+'</div>'
    +'<a class="btn btn-navy official" href="'+OFFICIAL_SEARCH+'" target="_blank" rel="noopener">到官網經書檢索，查全部經書 ↗</a>'
    +'<div class="search-out" id="searchOut" aria-live="polite"></div>';
  var inp=$('#kw');
  inp.addEventListener('input',function(){runSearch(inp.value.trim(),true)});
  $$('#hot button').forEach(function(b){b.onclick=function(){inp.value=b.dataset.kw;runSearch(b.dataset.kw,false)}});
  after(p);
}
function runSearch(kw,typed){
  clearTimeout(searchTimer);var out=$('#searchOut');
  $$('#hot button').forEach(function(b){b.classList.toggle('on',b.dataset.kw===kw)});
  history.replaceState(null,'',kw?'#search='+encodeURIComponent(kw):'#search');
  if(!kw){out.innerHTML='';return}
  out.innerHTML=skel();
  searchTimer=setTimeout(function(){doSearch(kw)},typed?380:120);
}
function skel(){var h='';for(var i=0;i<2;i++)h+='<div class="skel" aria-hidden="true"><div class="bar" style="width:42%"></div><div class="bar"></div><div class="bar" style="width:88%"></div><div class="bar" style="width:64%"></div></div>';return h}
function doSearch(kw){
  var r=scoredHits(kw),hs=r.list,out=$('#searchOut');
  var coreTip=(!r.exact&&r.core&&r.core!==kw&&r.core.length<=6)?'已拆出關鍵詞「'+esc(r.core)+'」。':'';
  if(!hs.length){out.innerHTML='<p class="result-count">本庫 '+DATA.segments.length+' 段經文裡，沒有找到「'+esc(kw)+'」。'+coreTip+'</p><p class="note">本庫是同修節錄的段落；請到官網經書檢索，用關鍵詞「'+esc(r.core||kw)+'」搜尋全部經書。</p><a class="btn btn-navy official" href="'+OFFICIAL_SEARCH+'" target="_blank" rel="noopener">到官網經書檢索，用「'+esc(r.core||kw)+'」查 ↗</a>';after(out);return}
  var shown=r.exact?hs.length:(r.total||hs.length);
  out.innerHTML='<p class="result-count">'+coreTip+'找到 '+shown+' 段相關經文'+(shown>hs.length?'，先顯示最相關的 '+hs.length+' 段':'')+'</p>'+hs.map(function(s){return cardHTML(s,{keyword:r.exact?kw:r.core,goScen:true})}).join('');
  after(out);
}

/* ---------- 頁面：每日一推（㉞，與首頁同一套算法） ---------- */
function todaySeg(){var now=new Date(),seed=now.getFullYear()*372+(now.getMonth()+1)*31+now.getDate();return DATA.segments[seed%DATA.segments.length]}
function renderDaily(){
  var now=new Date(),week='日一二三四五六'[now.getDay()],seg=todaySeg();
  $('#page-daily').innerHTML='<div class="pg-head grid-min">'+photo('meditate-sea.webp',506,600,'海邊岩石上打坐的學員','#7aa6cf')
    +'<div><p class="eyebrow rise">每日一推</p><h2 class="h2 rise">今天的<em>這一段</em></h2><p class="lead">同一天打開首頁、網頁版或手機版，讀到的都是同一段；明天自動換下一段。</p></div></div>'
    +'<div class="daily-stage" id="dailyStage"><canvas class="fx" id="horizon" aria-hidden="true"></canvas>'
    +'<div class="daily-date"><b>'+now.getDate()+'</b><span>'+now.getFullYear()+' 年 '+(now.getMonth()+1)+' 月・星期'+week+'</span></div>'
    +cardHTML(seg,{full:true,goScen:true})+'</div>';
  after($('#page-daily'));
}

/* ---------- 頁面：學法足跡 ---------- */
function renderFoot(){
  var p=$('#page-foot');
  var dots=DATA.scenarios.map(function(name,i){var n=i+1;
    return '<li><button class="dot-cell" type="button" data-go="scen-'+n+'" data-n="'+n+'" title="'+esc(name)+'" aria-label="第 '+n+' 情境：'+esc(name)+'"><span class="dot"></span><span class="dl">'+pad(n)+'</span></button></li>'}).join('');
  var books=bookNames(),one=books.map(function(n){return '<span>'+esc(n)+'</span>'}).join('');
  p.innerHTML='<div class="pg-head grid-min">'+photo('meditate-rock.webp',638,600,'林間岩石上打坐的煉功人','#8b8f7a')
    +'<div><p class="eyebrow rise">學法足跡</p><h2 class="h2 rise">讀過的，<em>都會亮起來</em></h2><p class="lead">點開一個情境就點亮一格藍色；為一段經文蓋章，那一格就亮成金色。</p></div></div>'
    +'<div class="stat-row" id="footStats"></div>'
    +'<h3 class="h2" style="font-size:32px">情境足跡點陣</h3>'
    +'<div class="legend"><span><i class="dot lit"></i>蓋過章</span><span><i class="dot read"></i>讀過</span><span><i class="dot"></i>還沒讀</span></div>'
    +'<ol class="dot-grid" id="dotGrid">'+dots+'</ol>'
    +'<p class="note" id="footCloudNote" data-no-nw>個人雲端鑰匙已啟用自動同步；免註冊、不留個資，手機掃一次 QR Code 就能跨裝置終身同步。</p>'
    +'<section class="passport ck-box" aria-label="個人雲端鑰匙">'
    +'<div class="ck-head"><h3>個人雲端鑰匙<small>免註冊・掃一次終身同步</small></h3>'
    +'<span class="ck-pill" id="ckStatus" data-no-nw>準備中…</span></div>'
    +'<p>每個人的學法進度獨立存放在專屬雲端置物櫃，<strong>免填姓名、免留電話、免設密碼</strong>。拿另一支手機掃一次下方 QR Code，或把同步連結傳到自己的另一台電腦點開，兩邊就會永久綁定；之後在哪一台讀經文、蓋章，另一台打開自動合併同步。</p>'
    +'<div class="pp-qr ck-qr-wrap">'
      +'<canvas id="ppQr" width="440" height="440" aria-label="個人雲端鑰匙同步 QR code"></canvas>'
      +'<div class="ck-qr-side">'
        +'<p class="pp-qr-note"><strong>掃一次，終身同步：</strong>用手機相機直接掃這個 QR Code 打開網頁，就會自動接上您的個人雲端鑰匙並合併足跡，以後換頁或重開都會自動同步，不必再貼文字。</p>'
        +'<div class="pp-row ck-acts">'
          +'<button class="btn btn-gold" type="button" id="ckCopyUrl">複製同步連結</button>'
          +'<button class="btn btn-navy" type="button" id="ppQrDl">下載 QR 圖片</button>'
          +'<button class="btn btn-line" type="button" id="ckSyncBtn">立即同步</button>'
        +'</div>'
        +'<p class="ck-key-line" data-no-nw>我的鑰匙編號：<code id="ckKeyText">啟用中…</code></p>'
        +'<p class="ck-warn">這組連結與 QR Code 就是您專屬置物櫃的鑰匙，請只留給自己跨裝置使用，勿公開分享給他人。</p>'
      +'</div>'
    +'</div>'
    +'<div class="ck-bind">'
      +'<label class="pp-label" for="ppIn">已有其他裝置的同步連結、鑰匙編號，或舊版學習護照碼？</label>'
      +'<textarea class="pp-code" id="ppIn" rows="2" placeholder="貼上同步連結（https://...?bxbx_key=...）、鑰匙編號（bxbx_...），或舊版學習護照碼（BXBX1....）"></textarea>'
      +'<div class="pp-row"><button class="btn btn-navy" type="button" id="ppImport">綁定並無損合併</button><span class="pp-msg" id="ppMsg" role="status" data-no-nw></span></div>'
    +'</div>'
    +'<details class="ck-adv"><summary>進階備份與鑰匙管理（離線護照碼／換新鑰匙）</summary>'
      +'<div class="ck-adv-in">'
        +'<p>如果還想額外存一份純文字離線護照碼，或想幫這台裝置換一把全新空白鑰匙，可以在這裡操作：</p>'
        +'<div class="pp-row">'
          +'<button class="btn btn-line" type="button" id="ckCopyKey">複製純鑰匙編號</button>'
          +'<button class="btn btn-line" type="button" id="ppCopy">複製離線護照碼（BXBX1）</button>'
          +'<button class="btn btn-line ck-danger" type="button" id="ckResetKey">換一把全新鑰匙</button>'
        +'</div>'
        +'<textarea class="pp-code" id="ppCode" rows="2" readonly aria-label="離線護照碼" style="margin-top:12px"></textarea>'
      +'</div>'
    +'</details>'
    +'</section>'
    +'<div class="foot-sources"><div class="sh"><b>'+books.length+'</b>處經文出處</div><div class="marquee" id="marquee"><div class="marquee-track">'+one+one.replace(/<span>/g,'<span aria-hidden="true">')+'</div></div></div>'
    +'<figure class="foot-photo"><img class="fade" src="images/taipei-formation.webp" width="901" height="600" loading="lazy" decoding="async" alt="學員在廣場排出「法輪大法好」字樣"><figcaption>排字「法輪大法好」</figcaption></figure>';
  after(p);refreshMarks();initMarquee();initPassport();
}
function refreshMarks(){
  var el=$('#footStats');
  if(el){
    var vals=[[DATA.segments.length,'收錄經文段'],[DATA.scenarios.length,'情境'],[readScen.size,'讀過的情境'],[stamped.size,'已蓋章']];
    el.innerHTML=vals.map(function(v){return '<div class="stat"><div class="v" data-n="'+v[0]+'">'+v[0]+'</div><div class="k">'+v[1]+'</div></div>'}).join('');
    $$('.v',el).forEach(countUp);
  }
  $$('#dotGrid .dot-cell').forEach(function(b){var n=+b.dataset.n,d=$('.dot',b);d.classList.toggle('lit',scenStamped(n));d.classList.toggle('read',!scenStamped(n)&&readScen.has(n))});
  $$('#scenGrid .scen-card').forEach(function(b){var n=+b.dataset.go.slice(5);$('.lit',b).classList.toggle('on',scenStamped(n))});
  $$('#sideList .side-item').forEach(function(b){b.classList.toggle('done',scenStamped(+b.dataset.scen))});
}

/* ③ 數字跳動 */
function countUp(el){
  if(REDUCE)return;var end=+el.dataset.n;
  new IntersectionObserver(function(es,o){if(!es[0].isIntersecting)return;o.disconnect();var t0=performance.now();
    (function f(now){var k=Math.min(1,(now-t0)/1100);el.textContent=Math.round(end*(1-Math.pow(1-k,3)));if(k<1)requestAnimationFrame(f);else el.textContent=end})(t0);
  },{threshold:.3}).observe(el);
}
/* ⑩ 跑馬燈：進畫面才跑 */
function initMarquee(){var m=$('#marquee');if(!m||REDUCE)return;var t=m.firstElementChild;new IntersectionObserver(function(es){var on=es[0].isIntersecting;if(on&&t.scrollWidth)t.style.animationDuration=Math.round(t.scrollWidth/2/50)+'s';m.classList.toggle('run',on)}).observe(m)}

/* ---------- 每次產生內容後：不斷詞、文字升起、圖片淡入 ---------- */
function after(root){nwRun(root);initRise(root);initImgs(root)}
function initRise(root){
  var els=$$('.rise',root);if(REDUCE||!('IntersectionObserver' in window)){els.forEach(function(e){e.classList.add('in')});return}
  var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}})},{threshold:0,rootMargin:'0px 0px -6% 0px'});
  els.forEach(function(e){io.observe(e)});
}
function initImgs(root){$$('img.fade',root).forEach(function(im){var ok=function(){im.classList.add('ok')};if(im.complete&&im.naturalWidth)ok();else{im.addEventListener('load',ok);im.addEventListener('error',ok)}})}

/* ---------- 側欄（網頁版） ---------- */
function nwName(name){return name.split(/(?<=[、，])/).map(function(x){return '<span class="nw">'+esc(x)+'</span>'}).join('<wbr>')}
function renderSide(){
  var side=$('#sideList');if(!side)return;
  side.innerHTML=DATA.scenarios.map(function(name,i){return '<button class="side-item" type="button" data-go="scen-'+(i+1)+'" data-scen="'+(i+1)+'" data-k="'+esc(name)+'"><span class="side-no">'+pad(i+1)+'</span><span class="side-name">'+nwName(name)+'</span><span class="side-num">'+segsOf(i+1).length+'</span></button>'}).join('');
  var f=$('#sideFind');if(f&&!f.dataset.on){f.dataset.on=1;f.addEventListener('input',function(){var q=f.value.trim();$$('#sideList .side-item').forEach(function(b){b.hidden=q&&b.dataset.k.indexOf(q)<0})})}
}

/* ---------- 路由：#scen、#scen-3、#random、#search=字、#daily、#foot ---------- */
var current={page:null,scen:0};
function parse(h){h=h.replace(/^#/,'');try{h=decodeURIComponent(h)}catch(e){}var m;
  if((m=h.match(/^scen-(\d+)$/))&&+m[1]>=1&&+m[1]<=DATA.scenarios.length)return{page:'scen',scen:+m[1]};
  if((m=h.match(/^search=(.+)$/)))return{page:'search',q:m[1]};
  if(PAGES[h])return{page:h};return{page:'scen'}}
function route(r,opt){
  opt=opt||{};
  if(r.page==='scen'){if(r.scen)renderScenList(r.scen);else if(current.page!=='scen'||current.scen||opt.force)renderScenHome()}
  $$('.page').forEach(function(pg){pg.classList.toggle('active',pg.id==='page-'+r.page)});
  if(r.page==='search'&&r.q!=null){var inp=$('#kw');if(inp&&inp.value!==r.q){inp.value=r.q;runSearch(r.q,false)}}
  if(r.page==='random')drawWheel();
  if(r.page==='foot'&&!cloudKey)cloudSyncNow({ensureKey:true,silent:true});
  current={page:r.page,scen:r.scen||0};
  document.body.setAttribute('data-page',r.page+(r.scen?'-list':''));
  $$('[data-tab]').forEach(function(a){var on=a.getAttribute('data-tab')===r.page;a.classList.toggle('on',on);if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
  $$('#sideList .side-item').forEach(function(b){b.classList.toggle('on',+b.dataset.scen===r.scen)});
  var P=PAGES[r.page],t=$('#bandTitle'),l=$('#bandLead');
  if(t&&t.textContent!==P.title){t.textContent=P.title;if(!REDUCE&&!opt.first&&t.animate)t.animate([{opacity:0,transform:'translateY(22px)',clipPath:'inset(0 0 100%)'},{opacity:1,transform:'none',clipPath:'inset(0 0 -10%)'}],{duration:700,easing:'cubic-bezier(.16,1,.3,1)'})}
  if(l)l.textContent=P.lead;
  document.title=(r.scen?DATA.scenarios[r.scen-1]+'｜':P.title+'｜')+'比學比修（'+(VER==='mobile'?'手機版':'網頁版')+'）';
  moveInd();
  if(!opt.first||r.scen)scrollToContent(opt.first);
}
function scrollToContent(instant){
  var c=$('#content');if(!c)return;
  var top=VER==='mobile'?0:Math.max(0,c.getBoundingClientRect().top+scrollY-headH()-20);
  if(VER==='mobile'||scrollY>top-4||current.scen)scrollTo({top:top,behavior:instant||REDUCE?'auto':'smooth'});
}
function go(hash,curtain){
  if(location.hash!=='#'+hash)history.pushState(null,'','#'+hash);
  var r=parse(hash);
  if(curtain&&!REDUCE)curtainRun(function(){route(r)});else route(r);
}
document.addEventListener('click',function(e){
  if(e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  var a=e.target.closest&&e.target.closest('[data-go]');if(!a)return;
  e.preventDefault();closeMenu();
  go(a.getAttribute('data-go'),a.hasAttribute('data-curtain'));
});
addEventListener('popstate',function(){route(parse(location.hash))});

/* ⑫ 簾幕轉場 */
var ctoken=0;
function curtainRun(fn){
  var c=$('#curtain');if(!c||!c.animate){fn();return}c.style.visibility='visible';
  var my=++ctoken,ez='cubic-bezier(.645,.045,.355,1)';
  c.animate([{transform:'translateY(100%)'},{transform:'translateY(0)'}],{duration:380,easing:ez,fill:'forwards'}).finished.then(function(){
    if(my!==ctoken)return;fn();
    c.animate([{transform:'translateY(0)'},{transform:'translateY(-100%)'}],{duration:420,easing:ez,fill:'forwards'}).finished.then(function(){if(my===ctoken)c.style.visibility='hidden'});
  });
}

/* ---------- 表頭：回頂、變色、漢堡 ---------- */
var menu,burger,head;
function headH(){return head?head.offsetHeight:78}
function closeMenu(){if(!menu)return;menu.classList.remove('open');burger.setAttribute('aria-expanded','false');burger.setAttribute('aria-label','開啟選單');onScrollHead()}
function onScrollHead(){var band=$('#band');head.classList.toggle('solid',menu.classList.contains('open')||!band||scrollY>band.offsetHeight-headH()-10)}
function initHeader(){
  head=$('#siteHead');menu=$('#menu');burger=$('#burger');
  onScrollHead();addEventListener('scroll',onScrollHead,{passive:true});
  $('#brandTop').addEventListener('click',function(e){e.preventDefault();closeMenu();scrollTo({top:0,behavior:REDUCE?'auto':'smooth'});
    setTimeout(function(){if(scrollY>2)scrollTo({top:0,behavior:'instant'})},700)});
  burger.addEventListener('click',function(){var o=menu.classList.toggle('open');burger.setAttribute('aria-expanded',o);burger.setAttribute('aria-label',o?'關閉選單':'開啟選單');onScrollHead()});
  $$('a',menu).forEach(function(a){a.addEventListener('click',closeMenu)});
  addEventListener('keydown',function(e){if(e.key==='Escape')closeMenu()});
}

/* ---------- 手機版底部導覽：金色指示條滑到目前那一格 ---------- */
function moveInd(){
  var ind=$('#tabInd'),on=$('#tabbar .on');if(!ind||!on)return;
  ind.style.transform='translateX('+(on.offsetLeft+on.offsetWidth/2-ind.offsetWidth/2)+'px)';ind.style.opacity=1;
}
addEventListener('resize',moveInd);

/* ---------- ⑤ 簡報筆模式（網頁版）：← → 切換五個頁面 ---------- */
function initPresenter(){
  if(VER!=='web')return;
  addEventListener('keydown',function(e){
    var t=e.target;if(t&&(t.isContentEditable||/INPUT|TEXTAREA|SELECT/.test(t.tagName)))return;
    if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;
    var i=ORDER.indexOf(current.page),n=(i+(e.key==='ArrowRight'?1:ORDER.length-1))%ORDER.length;
    e.preventDefault();go(ORDER[n],true);
  });
}


/* ---------- 個人雲端鑰匙：QR 自動同步＋向下相容舊版學習護照 ---------- */
function ppEncode(){
  var data={v:1,read:Array.from(readScen),stamped:Array.from(stamped),tihu:getTihuStamps()};
  return 'BXBX1.'+btoa(unescape(encodeURIComponent(JSON.stringify(data))));
}
function ckBaseDir(){
  return location.origin + location.pathname.replace(/[^/]*$/,'');
}
function ckQrUrl(){
  if(!cloudKey)return '';
  return ckBaseDir()+'mobile.html?bxbx_key='+encodeURIComponent(cloudKey)+'#foot';
}
function ckShareUrl(){
  if(!cloudKey)return '';
  var file=VER==='mobile'?'mobile.html':'web.html';
  return ckBaseDir()+file+'?bxbx_key='+encodeURIComponent(cloudKey)+'#foot';
}
function ckExtractKey(raw){
  var s=String(raw||'').trim();
  if(!s)return null;
  if(KEY_RE.test(s))return s;
  var m=s.match(/[?&#](?:bxbx_key|key)=([A-Za-z0-9_-]{16,48})/);
  if(m&&KEY_RE.test(m[1]))return m[1];
  return null;
}
function ckReadUrlKey(){
  var k=null;
  try{
    var sp=new URLSearchParams(location.search);
    var cand=(sp.get('bxbx_key')||sp.get('key')||'').trim();
    if(KEY_RE.test(cand)){
      k=cand;
      sp.delete('bxbx_key');sp.delete('key');
      var qs=sp.toString();
      var clean=location.pathname+(qs?'?'+qs:'')+location.hash;
      history.replaceState(null,'',clean);
    }
  }catch(e){}
  return k;
}
function ckCopyText(text,onDone){
  if(navigator.clipboard&&navigator.clipboard.writeText){
    navigator.clipboard.writeText(text).then(onDone,function(){ckCopyFallback(text,onDone)});
  }else ckCopyFallback(text,onDone);
}
function ckCopyFallback(text,onDone){
  var ta=document.createElement('textarea');ta.value=text;ta.style.cssText='position:fixed;opacity:0;top:0;left:0';
  document.body.appendChild(ta);ta.select();try{document.execCommand('copy')}catch(e){}
  document.body.removeChild(ta);if(onDone)onDone();
}
function ckShowToast(text){
  var t=$('#ckToast');
  if(!t){
    t=document.createElement('div');t.id='ckToast';t.className='ck-toast';t.setAttribute('role','status');
    t.addEventListener('click',function(){t.classList.remove('on')});
    document.body.appendChild(t);
  }
  t.textContent=text;
  requestAnimationFrame(function(){t.classList.add('on')});
  clearTimeout(t._tm);
  t._tm=setTimeout(function(){t.classList.remove('on')},5800);
}
function ckSyncCardsOnPage(){
  $$('.card[data-id]').forEach(function(c){
    if(stamped.has(c.dataset.id)){
      var sl=$('.seal',c);if(sl)sl.classList.add('on');
      var btn=$('.act-thanks',c);if(btn){btn.disabled=true;btn.textContent='已蓋章，謝謝師父'}
    }
  });
}
function ckApplyServerData(d){
  if(!d||!d.ok)return false;
  var changed=false;
  if(!cloudKey&&d.key&&KEY_RE.test(d.key)){
    cloudKey=d.key;store.set(KEY_STORE,cloudKey);changed=true;
  }
  (d.read||[]).forEach(function(n){var v=+n;if(v>=1&&!readScen.has(v)){readScen.add(v);changed=true}});
  (d.stamped||[]).forEach(function(id){if(id&&!stamped.has(id)){stamped.add(id);changed=true}});
  var tSrv=+(d.tihu||0),tLoc=getTihuStamps();
  if(tSrv>tLoc){store.set('bxbx-tihu-stamps',String(tSrv));changed=true}
  save(true);
  if(changed){refreshMarks();ckSyncCardsOnPage()}
  return changed;
}
function ckUpdateUI(){
  var st=$('#ckStatus'),kt=$('#ckKeyText'),code=$('#ppCode'),note=$('#footCloudNote');
  if(code)code.value=ppEncode();
  if(kt)kt.textContent=cloudKey||'尚未啟用（點開情境或按立即同步即自動配發）';
  if(st){
    st.classList.remove('is-ok','is-wait','is-off');
    if(cloudState.status==='synced'){
      var hhmm=cloudState.updatedAt?cloudState.updatedAt.slice(11,16):'';
      st.textContent='● 雲端已自動同步'+(hhmm?'（'+hhmm+'）':'');
      st.classList.add('is-ok');
    }else if(cloudState.status==='syncing'){
      st.textContent='● 正在與雲端同步…';
      st.classList.add('is-wait');
    }else if(cloudState.status==='offline'){
      st.textContent='● 暫存本機（連網後自動同步）';
      st.classList.add('is-off');
    }else{
      st.textContent='● 點開任意情境即啟用雲端同步';
      st.classList.add('is-wait');
    }
  }
  if(note){
    if(cloudState.status==='synced'){
      note.textContent='已連接個人雲端鑰匙，目前讀過 '+readScen.size+' 個情境、蓋章 '+stamped.size+' 段，換手機或電腦打開都會自動同步。';
    }else if(cloudState.status==='offline'){
      note.textContent='目前無法連上雲端，足跡已安全保存在這台裝置，連上網路後會自動合併同步。';
    }
  }
  ppDrawQr();
}
function scheduleCloudSync(){
  clearTimeout(syncTimer);
  syncTimer=setTimeout(function(){cloudSyncNow({ensureKey:true,silent:true})},650);
}
function cloudSyncNow(opts){
  opts=opts||{};
  if(!window.fetch)return Promise.resolve(null);
  var hasLocal=readScen.size>0||stamped.size>0||getTihuStamps()>0;
  if(!cloudKey&&!opts.ensureKey&&!hasLocal){
    cloudState.status='ready';ckUpdateUI();return Promise.resolve(null);
  }
  if(cloudState.syncing&&!opts.force)return Promise.resolve(null);
  var mySeq=++syncSeq;
  cloudState.syncing=true;
  cloudState.status='syncing';
  ckUpdateUI();
  var payload={
    key:cloudKey||'',
    read:Array.from(readScen),
    stamped:Array.from(stamped),
    tihu:getTihuStamps()
  };
  return fetch(SYNC_API,{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify(payload)
  }).then(function(r){return r.json().then(function(j){if(!r.ok||!j.ok)throw new Error(j.error||'sync failed');return j})})
    .then(function(d){
      if(mySeq!==syncSeq)return d;
      cloudState.syncing=false;
      cloudState.status='synced';
      cloudState.updatedAt=d.updated_at||'';
      cloudState.lastSyncMs=Date.now();
      ckApplyServerData(d);
      ckUpdateUI();
      if(opts.boundToast){
        ckShowToast('已綁定個人雲端鑰匙！已同步讀過 '+readScen.size+' 個情境、蓋章 '+stamped.size+' 段，以後免再掃描。');
      }
      if(opts.onMsg){
        opts.onMsg('同步完成：讀過 '+readScen.size+' 個情境、蓋章 '+stamped.size+' 段。');
      }
      return d;
    }).catch(function(err){
      if(mySeq!==syncSeq)return null;
      cloudState.syncing=false;
      cloudState.status='offline';
      ckUpdateUI();
      if(opts.onErr)opts.onErr(err&&err.message?err.message:'暫時無法連上雲端，已先保存在本機。');
      return null;
    });
}
function initCloudSync(){
  if(cloudKey||readScen.size>0||stamped.size>0||getTihuStamps()>0){
    cloudSyncNow({ensureKey:true,silent:true});
  }
}

/* QR 產生程式：qrcode-generator by Kazuhiko Arase (MIT) */
var qrcode=function(){var t=function(t,r){var e=t,n=g[r],o=null,i=0,a=null,u=[],f={},c=function(t,r){o=function(t){for(var r=new Array(t),e=0;e<t;e+=1){r[e]=new Array(t);for(var n=0;n<t;n+=1)r[e][n]=null}return r}(i=4*e+17),l(0,0),l(i-7,0),l(0,i-7),s(),h(),d(t,r),e>=7&&v(t),null==a&&(a=p(e,n,u)),w(a,r)},l=function(t,r){for(var e=-1;e<=7;e+=1)if(!(t+e<=-1||i<=t+e))for(var n=-1;n<=7;n+=1)r+n<=-1||i<=r+n||(o[t+e][r+n]=0<=e&&e<=6&&(0==n||6==n)||0<=n&&n<=6&&(0==e||6==e)||2<=e&&e<=4&&2<=n&&n<=4)},h=function(){for(var t=8;t<i-8;t+=1)null==o[t][6]&&(o[t][6]=t%2==0);for(var r=8;r<i-8;r+=1)null==o[6][r]&&(o[6][r]=r%2==0)},s=function(){for(var t=B.getPatternPosition(e),r=0;r<t.length;r+=1)for(var n=0;n<t.length;n+=1){var i=t[r],a=t[n];if(null==o[i][a])for(var u=-2;u<=2;u+=1)for(var f=-2;f<=2;f+=1)o[i+u][a+f]=-2==u||2==u||-2==f||2==f||0==u&&0==f}},v=function(t){for(var r=B.getBCHTypeNumber(e),n=0;n<18;n+=1){var a=!t&&1==(r>>n&1);o[Math.floor(n/3)][n%3+i-8-3]=a}for(n=0;n<18;n+=1){a=!t&&1==(r>>n&1);o[n%3+i-8-3][Math.floor(n/3)]=a}},d=function(t,r){for(var e=n<<3|r,a=B.getBCHTypeInfo(e),u=0;u<15;u+=1){var f=!t&&1==(a>>u&1);u<6?o[u][8]=f:u<8?o[u+1][8]=f:o[i-15+u][8]=f}for(u=0;u<15;u+=1){f=!t&&1==(a>>u&1);u<8?o[8][i-u-1]=f:u<9?o[8][15-u-1+1]=f:o[8][15-u-1]=f}o[i-8][8]=!t},w=function(t,r){for(var e=-1,n=i-1,a=7,u=0,f=B.getMaskFunction(r),c=i-1;c>0;c-=2)for(6==c&&(c-=1);;){for(var g=0;g<2;g+=1)if(null==o[n][c-g]){var l=!1;u<t.length&&(l=1==(t[u]>>>a&1)),f(n,c-g)&&(l=!l),o[n][c-g]=l,-1==(a-=1)&&(u+=1,a=7)}if((n+=e)<0||i<=n){n-=e,e=-e;break}}},p=function(t,r,e){for(var n=A.getRSBlocks(t,r),o=b(),i=0;i<e.length;i+=1){var a=e[i];o.put(a.getMode(),4),o.put(a.getLength(),B.getLengthInBits(a.getMode(),t)),a.write(o)}var u=0;for(i=0;i<n.length;i+=1)u+=n[i].dataCount;if(o.getLengthInBits()>8*u)throw"code length overflow. ("+o.getLengthInBits()+">"+8*u+")";for(o.getLengthInBits()+4<=8*u&&o.put(0,4);o.getLengthInBits()%8!=0;)o.putBit(!1);for(;!(o.getLengthInBits()>=8*u||(o.put(236,8),o.getLengthInBits()>=8*u));)o.put(17,8);return function(t,r){for(var e=0,n=0,o=0,i=new Array(r.length),a=new Array(r.length),u=0;u<r.length;u+=1){var f=r[u].dataCount,c=r[u].totalCount-f;n=Math.max(n,f),o=Math.max(o,c),i[u]=new Array(f);for(var g=0;g<i[u].length;g+=1)i[u][g]=255&t.getBuffer()[g+e];e+=f;var l=B.getErrorCorrectPolynomial(c),h=k(i[u],l.getLength()-1).mod(l);for(a[u]=new Array(l.getLength()-1),g=0;g<a[u].length;g+=1){var s=g+h.getLength()-a[u].length;a[u][g]=s>=0?h.getAt(s):0}}var v=0;for(g=0;g<r.length;g+=1)v+=r[g].totalCount;var d=new Array(v),w=0;for(g=0;g<n;g+=1)for(u=0;u<r.length;u+=1)g<i[u].length&&(d[w]=i[u][g],w+=1);for(g=0;g<o;g+=1)for(u=0;u<r.length;u+=1)g<a[u].length&&(d[w]=a[u][g],w+=1);return d}(o,n)};f.addData=function(t,r){var e=null;switch(r=r||"Byte"){case"Numeric":e=M(t);break;case"Alphanumeric":e=x(t);break;case"Byte":e=m(t);break;case"Kanji":e=L(t);break;default:throw"mode:"+r}u.push(e),a=null},f.isDark=function(t,r){if(t<0||i<=t||r<0||i<=r)throw t+","+r;return o[t][r]},f.getModuleCount=function(){return i},f.make=function(){if(e<1){for(var t=1;t<40;t++){for(var r=A.getRSBlocks(t,n),o=b(),i=0;i<u.length;i++){var a=u[i];o.put(a.getMode(),4),o.put(a.getLength(),B.getLengthInBits(a.getMode(),t)),a.write(o)}var g=0;for(i=0;i<r.length;i++)g+=r[i].dataCount;if(o.getLengthInBits()<=8*g)break}e=t}c(!1,function(){for(var t=0,r=0,e=0;e<8;e+=1){c(!0,e);var n=B.getLostPoint(f);(0==e||t>n)&&(t=n,r=e)}return r}())},f.createTableTag=function(t,r){t=t||2;var e="";e+='<table style="',e+=" border-width: 0px; border-style: none;",e+=" border-collapse: collapse;",e+=" padding: 0px; margin: "+(r=void 0===r?4*t:r)+"px;",e+='">',e+="<tbody>";for(var n=0;n<f.getModuleCount();n+=1){e+="<tr>";for(var o=0;o<f.getModuleCount();o+=1)e+='<td style="',e+=" border-width: 0px; border-style: none;",e+=" border-collapse: collapse;",e+=" padding: 0px; margin: 0px;",e+=" width: "+t+"px;",e+=" height: "+t+"px;",e+=" background-color: ",e+=f.isDark(n,o)?"#000000":"#ffffff",e+=";",e+='"/>';e+="</tr>"}return e+="</tbody>",e+="</table>"},f.createSvgTag=function(t,r,e,n){var o={};"object"==typeof arguments[0]&&(t=(o=arguments[0]).cellSize,r=o.margin,e=o.alt,n=o.title),t=t||2,r=void 0===r?4*t:r,(e="string"==typeof e?{text:e}:e||{}).text=e.text||null,e.id=e.text?e.id||"qrcode-description":null,(n="string"==typeof n?{text:n}:n||{}).text=n.text||null,n.id=n.text?n.id||"qrcode-title":null;var i,a,u,c,g=f.getModuleCount()*t+2*r,l="";for(c="l"+t+",0 0,"+t+" -"+t+",0 0,-"+t+"z ",l+='<svg version="1.1" xmlns="http://www.w3.org/2000/svg"',l+=o.scalable?"":' width="'+g+'px" height="'+g+'px"',l+=' viewBox="0 0 '+g+" "+g+'" ',l+=' preserveAspectRatio="xMinYMin meet"',l+=n.text||e.text?' role="img" aria-labelledby="'+y([n.id,e.id].join(" ").trim())+'"':"",l+=">",l+=n.text?'<title id="'+y(n.id)+'">'+y(n.text)+"</title>":"",l+=e.text?'<description id="'+y(e.id)+'">'+y(e.text)+"</description>":"",l+='<rect width="100%" height="100%" fill="white" cx="0" cy="0"/>',l+='<path d="',a=0;a<f.getModuleCount();a+=1)for(u=a*t+r,i=0;i<f.getModuleCount();i+=1)f.isDark(a,i)&&(l+="M"+(i*t+r)+","+u+c);return l+='" stroke="transparent" fill="black"/>',l+="</svg>"},f.createDataURL=function(t,r){t=t||2,r=void 0===r?4*t:r;var e=f.getModuleCount()*t+2*r,n=r,o=e-r;return I(e,e,(function(r,e){if(n<=r&&r<o&&n<=e&&e<o){var i=Math.floor((r-n)/t),a=Math.floor((e-n)/t);return f.isDark(a,i)?0:1}return 1}))},f.createImgTag=function(t,r,e){t=t||2,r=void 0===r?4*t:r;var n=f.getModuleCount()*t+2*r,o="";return o+="<img",o+=' src="',o+=f.createDataURL(t,r),o+='"',o+=' width="',o+=n,o+='"',o+=' height="',o+=n,o+='"',e&&(o+=' alt="',o+=y(e),o+='"'),o+="/>"};var y=function(t){for(var r="",e=0;e<t.length;e+=1){var n=t.charAt(e);switch(n){case"<":r+="&lt;";break;case">":r+="&gt;";break;case"&":r+="&amp;";break;case'"':r+="&quot;";break;default:r+=n}}return r};return f.createASCII=function(t,r){if((t=t||1)<2)return function(t){t=void 0===t?2:t;var r,e,n,o,i,a=1*f.getModuleCount()+2*t,u=t,c=a-t,g={"██":"█","█ ":"▀"," █":"▄","  ":" "},l={"██":"▀","█ ":"▀"," █":" ","  ":" "},h="";for(r=0;r<a;r+=2){for(n=Math.floor((r-u)/1),o=Math.floor((r+1-u)/1),e=0;e<a;e+=1)i="█",u<=e&&e<c&&u<=r&&r<c&&f.isDark(n,Math.floor((e-u)/1))&&(i=" "),u<=e&&e<c&&u<=r+1&&r+1<c&&f.isDark(o,Math.floor((e-u)/1))?i+=" ":i+="█",h+=t<1&&r+1>=c?l[i]:g[i];h+="\n"}return a%2&&t>0?h.substring(0,h.length-a-1)+Array(a+1).join("▀"):h.substring(0,h.length-1)}(r);t-=1,r=void 0===r?2*t:r;var e,n,o,i,a=f.getModuleCount()*t+2*r,u=r,c=a-r,g=Array(t+1).join("██"),l=Array(t+1).join("  "),h="",s="";for(e=0;e<a;e+=1){for(o=Math.floor((e-u)/t),s="",n=0;n<a;n+=1)i=1,u<=n&&n<c&&u<=e&&e<c&&f.isDark(o,Math.floor((n-u)/t))&&(i=0),s+=i?g:l;for(o=0;o<t;o+=1)h+=s+"\n"}return h.substring(0,h.length-1)},f.renderTo2dContext=function(t,r){r=r||2;for(var e=f.getModuleCount(),n=0;n<e;n++)for(var o=0;o<e;o++)t.fillStyle=f.isDark(n,o)?"black":"white",t.fillRect(n*r,o*r,r,r)},f};t.stringToBytes=(t.stringToBytesFuncs={default:function(t){for(var r=[],e=0;e<t.length;e+=1){var n=t.charCodeAt(e);r.push(255&n)}return r}}).default,t.createStringToBytes=function(t,r){var e=function(){for(var e=S(t),n=function(){var t=e.read();if(-1==t)throw"eof";return t},o=0,i={};;){var a=e.read();if(-1==a)break;var u=n(),f=n()<<8|n();i[String.fromCharCode(a<<8|u)]=f,o+=1}if(o!=r)throw o+" != "+r;return i}(),n="?".charCodeAt(0);return function(t){for(var r=[],o=0;o<t.length;o+=1){var i=t.charCodeAt(o);if(i<128)r.push(i);else{var a=e[t.charAt(o)];"number"==typeof a?(255&a)==a?r.push(a):(r.push(a>>>8),r.push(255&a)):r.push(n)}}return r}};var r,e,n,o,i,a=1,u=2,f=4,c=8,g={L:1,M:0,Q:3,H:2},l=0,h=1,s=2,v=3,d=4,w=5,p=6,y=7,B=(r=[[],[6,18],[6,22],[6,26],[6,30],[6,34],[6,22,38],[6,24,42],[6,26,46],[6,28,50],[6,30,54],[6,32,58],[6,34,62],[6,26,46,66],[6,26,48,70],[6,26,50,74],[6,30,54,78],[6,30,56,82],[6,30,58,86],[6,34,62,90],[6,28,50,72,94],[6,26,50,74,98],[6,30,54,78,102],[6,28,54,80,106],[6,32,58,84,110],[6,30,58,86,114],[6,34,62,90,118],[6,26,50,74,98,122],[6,30,54,78,102,126],[6,26,52,78,104,130],[6,30,56,82,108,134],[6,34,60,86,112,138],[6,30,58,86,114,142],[6,34,62,90,118,146],[6,30,54,78,102,126,150],[6,24,50,76,102,128,154],[6,28,54,80,106,132,158],[6,32,58,84,110,136,162],[6,26,54,82,110,138,166],[6,30,58,86,114,142,170]],e=1335,n=7973,i=function(t){for(var r=0;0!=t;)r+=1,t>>>=1;return r},(o={}).getBCHTypeInfo=function(t){for(var r=t<<10;i(r)-i(e)>=0;)r^=e<<i(r)-i(e);return 21522^(t<<10|r)},o.getBCHTypeNumber=function(t){for(var r=t<<12;i(r)-i(n)>=0;)r^=n<<i(r)-i(n);return t<<12|r},o.getPatternPosition=function(t){return r[t-1]},o.getMaskFunction=function(t){switch(t){case l:return function(t,r){return(t+r)%2==0};case h:return function(t,r){return t%2==0};case s:return function(t,r){return r%3==0};case v:return function(t,r){return(t+r)%3==0};case d:return function(t,r){return(Math.floor(t/2)+Math.floor(r/3))%2==0};case w:return function(t,r){return t*r%2+t*r%3==0};case p:return function(t,r){return(t*r%2+t*r%3)%2==0};case y:return function(t,r){return(t*r%3+(t+r)%2)%2==0};default:throw"bad maskPattern:"+t}},o.getErrorCorrectPolynomial=function(t){for(var r=k([1],0),e=0;e<t;e+=1)r=r.multiply(k([1,C.gexp(e)],0));return r},o.getLengthInBits=function(t,r){if(1<=r&&r<10)switch(t){case a:return 10;case u:return 9;case f:case c:return 8;default:throw"mode:"+t}else if(r<27)switch(t){case a:return 12;case u:return 11;case f:return 16;case c:return 10;default:throw"mode:"+t}else{if(!(r<41))throw"type:"+r;switch(t){case a:return 14;case u:return 13;case f:return 16;case c:return 12;default:throw"mode:"+t}}},o.getLostPoint=function(t){for(var r=t.getModuleCount(),e=0,n=0;n<r;n+=1)for(var o=0;o<r;o+=1){for(var i=0,a=t.isDark(n,o),u=-1;u<=1;u+=1)if(!(n+u<0||r<=n+u))for(var f=-1;f<=1;f+=1)o+f<0||r<=o+f||0==u&&0==f||a==t.isDark(n+u,o+f)&&(i+=1);i>5&&(e+=3+i-5)}for(n=0;n<r-1;n+=1)for(o=0;o<r-1;o+=1){var c=0;t.isDark(n,o)&&(c+=1),t.isDark(n+1,o)&&(c+=1),t.isDark(n,o+1)&&(c+=1),t.isDark(n+1,o+1)&&(c+=1),0!=c&&4!=c||(e+=3)}for(n=0;n<r;n+=1)for(o=0;o<r-6;o+=1)t.isDark(n,o)&&!t.isDark(n,o+1)&&t.isDark(n,o+2)&&t.isDark(n,o+3)&&t.isDark(n,o+4)&&!t.isDark(n,o+5)&&t.isDark(n,o+6)&&(e+=40);for(o=0;o<r;o+=1)for(n=0;n<r-6;n+=1)t.isDark(n,o)&&!t.isDark(n+1,o)&&t.isDark(n+2,o)&&t.isDark(n+3,o)&&t.isDark(n+4,o)&&!t.isDark(n+5,o)&&t.isDark(n+6,o)&&(e+=40);var g=0;for(o=0;o<r;o+=1)for(n=0;n<r;n+=1)t.isDark(n,o)&&(g+=1);return e+=Math.abs(100*g/r/r-50)/5*10},o),C=function(){for(var t=new Array(256),r=new Array(256),e=0;e<8;e+=1)t[e]=1<<e;for(e=8;e<256;e+=1)t[e]=t[e-4]^t[e-5]^t[e-6]^t[e-8];for(e=0;e<255;e+=1)r[t[e]]=e;var n={glog:function(t){if(t<1)throw"glog("+t+")";return r[t]},gexp:function(r){for(;r<0;)r+=255;for(;r>=256;)r-=255;return t[r]}};return n}();function k(t,r){if(void 0===t.length)throw t.length+"/"+r;var e=function(){for(var e=0;e<t.length&&0==t[e];)e+=1;for(var n=new Array(t.length-e+r),o=0;o<t.length-e;o+=1)n[o]=t[o+e];return n}(),n={getAt:function(t){return e[t]},getLength:function(){return e.length},multiply:function(t){for(var r=new Array(n.getLength()+t.getLength()-1),e=0;e<n.getLength();e+=1)for(var o=0;o<t.getLength();o+=1)r[e+o]^=C.gexp(C.glog(n.getAt(e))+C.glog(t.getAt(o)));return k(r,0)},mod:function(t){if(n.getLength()-t.getLength()<0)return n;for(var r=C.glog(n.getAt(0))-C.glog(t.getAt(0)),e=new Array(n.getLength()),o=0;o<n.getLength();o+=1)e[o]=n.getAt(o);for(o=0;o<t.getLength();o+=1)e[o]^=C.gexp(C.glog(t.getAt(o))+r);return k(e,0).mod(t)}};return n}var A=function(){var t=[[1,26,19],[1,26,16],[1,26,13],[1,26,9],[1,44,34],[1,44,28],[1,44,22],[1,44,16],[1,70,55],[1,70,44],[2,35,17],[2,35,13],[1,100,80],[2,50,32],[2,50,24],[4,25,9],[1,134,108],[2,67,43],[2,33,15,2,34,16],[2,33,11,2,34,12],[2,86,68],[4,43,27],[4,43,19],[4,43,15],[2,98,78],[4,49,31],[2,32,14,4,33,15],[4,39,13,1,40,14],[2,121,97],[2,60,38,2,61,39],[4,40,18,2,41,19],[4,40,14,2,41,15],[2,146,116],[3,58,36,2,59,37],[4,36,16,4,37,17],[4,36,12,4,37,13],[2,86,68,2,87,69],[4,69,43,1,70,44],[6,43,19,2,44,20],[6,43,15,2,44,16],[4,101,81],[1,80,50,4,81,51],[4,50,22,4,51,23],[3,36,12,8,37,13],[2,116,92,2,117,93],[6,58,36,2,59,37],[4,46,20,6,47,21],[7,42,14,4,43,15],[4,133,107],[8,59,37,1,60,38],[8,44,20,4,45,21],[12,33,11,4,34,12],[3,145,115,1,146,116],[4,64,40,5,65,41],[11,36,16,5,37,17],[11,36,12,5,37,13],[5,109,87,1,110,88],[5,65,41,5,66,42],[5,54,24,7,55,25],[11,36,12,7,37,13],[5,122,98,1,123,99],[7,73,45,3,74,46],[15,43,19,2,44,20],[3,45,15,13,46,16],[1,135,107,5,136,108],[10,74,46,1,75,47],[1,50,22,15,51,23],[2,42,14,17,43,15],[5,150,120,1,151,121],[9,69,43,4,70,44],[17,50,22,1,51,23],[2,42,14,19,43,15],[3,141,113,4,142,114],[3,70,44,11,71,45],[17,47,21,4,48,22],[9,39,13,16,40,14],[3,135,107,5,136,108],[3,67,41,13,68,42],[15,54,24,5,55,25],[15,43,15,10,44,16],[4,144,116,4,145,117],[17,68,42],[17,50,22,6,51,23],[19,46,16,6,47,17],[2,139,111,7,140,112],[17,74,46],[7,54,24,16,55,25],[34,37,13],[4,151,121,5,152,122],[4,75,47,14,76,48],[11,54,24,14,55,25],[16,45,15,14,46,16],[6,147,117,4,148,118],[6,73,45,14,74,46],[11,54,24,16,55,25],[30,46,16,2,47,17],[8,132,106,4,133,107],[8,75,47,13,76,48],[7,54,24,22,55,25],[22,45,15,13,46,16],[10,142,114,2,143,115],[19,74,46,4,75,47],[28,50,22,6,51,23],[33,46,16,4,47,17],[8,152,122,4,153,123],[22,73,45,3,74,46],[8,53,23,26,54,24],[12,45,15,28,46,16],[3,147,117,10,148,118],[3,73,45,23,74,46],[4,54,24,31,55,25],[11,45,15,31,46,16],[7,146,116,7,147,117],[21,73,45,7,74,46],[1,53,23,37,54,24],[19,45,15,26,46,16],[5,145,115,10,146,116],[19,75,47,10,76,48],[15,54,24,25,55,25],[23,45,15,25,46,16],[13,145,115,3,146,116],[2,74,46,29,75,47],[42,54,24,1,55,25],[23,45,15,28,46,16],[17,145,115],[10,74,46,23,75,47],[10,54,24,35,55,25],[19,45,15,35,46,16],[17,145,115,1,146,116],[14,74,46,21,75,47],[29,54,24,19,55,25],[11,45,15,46,46,16],[13,145,115,6,146,116],[14,74,46,23,75,47],[44,54,24,7,55,25],[59,46,16,1,47,17],[12,151,121,7,152,122],[12,75,47,26,76,48],[39,54,24,14,55,25],[22,45,15,41,46,16],[6,151,121,14,152,122],[6,75,47,34,76,48],[46,54,24,10,55,25],[2,45,15,64,46,16],[17,152,122,4,153,123],[29,74,46,14,75,47],[49,54,24,10,55,25],[24,45,15,46,46,16],[4,152,122,18,153,123],[13,74,46,32,75,47],[48,54,24,14,55,25],[42,45,15,32,46,16],[20,147,117,4,148,118],[40,75,47,7,76,48],[43,54,24,22,55,25],[10,45,15,67,46,16],[19,148,118,6,149,119],[18,75,47,31,76,48],[34,54,24,34,55,25],[20,45,15,61,46,16]],r=function(t,r){var e={};return e.totalCount=t,e.dataCount=r,e},e={};return e.getRSBlocks=function(e,n){var o=function(r,e){switch(e){case g.L:return t[4*(r-1)+0];case g.M:return t[4*(r-1)+1];case g.Q:return t[4*(r-1)+2];case g.H:return t[4*(r-1)+3];default:return}}(e,n);if(void 0===o)throw"bad rs block @ typeNumber:"+e+"/errorCorrectionLevel:"+n;for(var i=o.length/3,a=[],u=0;u<i;u+=1)for(var f=o[3*u+0],c=o[3*u+1],l=o[3*u+2],h=0;h<f;h+=1)a.push(r(c,l));return a},e}(),b=function(){var t=[],r=0,e={getBuffer:function(){return t},getAt:function(r){var e=Math.floor(r/8);return 1==(t[e]>>>7-r%8&1)},put:function(t,r){for(var n=0;n<r;n+=1)e.putBit(1==(t>>>r-n-1&1))},getLengthInBits:function(){return r},putBit:function(e){var n=Math.floor(r/8);t.length<=n&&t.push(0),e&&(t[n]|=128>>>r%8),r+=1}};return e},M=function(t){var r=a,e=t,n={getMode:function(){return r},getLength:function(t){return e.length},write:function(t){for(var r=e,n=0;n+2<r.length;)t.put(o(r.substring(n,n+3)),10),n+=3;n<r.length&&(r.length-n==1?t.put(o(r.substring(n,n+1)),4):r.length-n==2&&t.put(o(r.substring(n,n+2)),7))}},o=function(t){for(var r=0,e=0;e<t.length;e+=1)r=10*r+i(t.charAt(e));return r},i=function(t){if("0"<=t&&t<="9")return t.charCodeAt(0)-"0".charCodeAt(0);throw"illegal char :"+t};return n},x=function(t){var r=u,e=t,n={getMode:function(){return r},getLength:function(t){return e.length},write:function(t){for(var r=e,n=0;n+1<r.length;)t.put(45*o(r.charAt(n))+o(r.charAt(n+1)),11),n+=2;n<r.length&&t.put(o(r.charAt(n)),6)}},o=function(t){if("0"<=t&&t<="9")return t.charCodeAt(0)-"0".charCodeAt(0);if("A"<=t&&t<="Z")return t.charCodeAt(0)-"A".charCodeAt(0)+10;switch(t){case" ":return 36;case"$":return 37;case"%":return 38;case"*":return 39;case"+":return 40;case"-":return 41;case".":return 42;case"/":return 43;case":":return 44;default:throw"illegal char :"+t}};return n},m=function(r){var e=f,n=t.stringToBytes(r),o={getMode:function(){return e},getLength:function(t){return n.length},write:function(t){for(var r=0;r<n.length;r+=1)t.put(n[r],8)}};return o},L=function(r){var e=c,n=t.stringToBytesFuncs.SJIS;if(!n)throw"sjis not supported.";!function(){var t=n("友");if(2!=t.length||38726!=(t[0]<<8|t[1]))throw"sjis not supported."}();var o=n(r),i={getMode:function(){return e},getLength:function(t){return~~(o.length/2)},write:function(t){for(var r=o,e=0;e+1<r.length;){var n=(255&r[e])<<8|255&r[e+1];if(33088<=n&&n<=40956)n-=33088;else{if(!(57408<=n&&n<=60351))throw"illegal char at "+(e+1)+"/"+n;n-=49472}n=192*(n>>>8&255)+(255&n),t.put(n,13),e+=2}if(e<r.length)throw"illegal char at "+(e+1)}};return i},D=function(){var t=[],r={writeByte:function(r){t.push(255&r)},writeShort:function(t){r.writeByte(t),r.writeByte(t>>>8)},writeBytes:function(t,e,n){e=e||0,n=n||t.length;for(var o=0;o<n;o+=1)r.writeByte(t[o+e])},writeString:function(t){for(var e=0;e<t.length;e+=1)r.writeByte(t.charCodeAt(e))},toByteArray:function(){return t},toString:function(){var r="";r+="[";for(var e=0;e<t.length;e+=1)e>0&&(r+=","),r+=t[e];return r+="]"}};return r},S=function(t){var r=t,e=0,n=0,o=0,i={read:function(){for(;o<8;){if(e>=r.length){if(0==o)return-1;throw"unexpected end of file./"+o}var t=r.charAt(e);if(e+=1,"="==t)return o=0,-1;t.match(/^\s$/)||(n=n<<6|a(t.charCodeAt(0)),o+=6)}var i=n>>>o-8&255;return o-=8,i}},a=function(t){if(65<=t&&t<=90)return t-65;if(97<=t&&t<=122)return t-97+26;if(48<=t&&t<=57)return t-48+52;if(43==t)return 62;if(47==t)return 63;throw"c:"+t};return i},I=function(t,r,e){for(var n=function(t,r){var e=t,n=r,o=new Array(t*r),i={setPixel:function(t,r,n){o[r*e+t]=n},write:function(t){t.writeString("GIF87a"),t.writeShort(e),t.writeShort(n),t.writeByte(128),t.writeByte(0),t.writeByte(0),t.writeByte(0),t.writeByte(0),t.writeByte(0),t.writeByte(255),t.writeByte(255),t.writeByte(255),t.writeString(","),t.writeShort(0),t.writeShort(0),t.writeShort(e),t.writeShort(n),t.writeByte(0);var r=a(2);t.writeByte(2);for(var o=0;r.length-o>255;)t.writeByte(255),t.writeBytes(r,o,255),o+=255;t.writeByte(r.length-o),t.writeBytes(r,o,r.length-o),t.writeByte(0),t.writeString(";")}},a=function(t){for(var r=1<<t,e=1+(1<<t),n=t+1,i=u(),a=0;a<r;a+=1)i.add(String.fromCharCode(a));i.add(String.fromCharCode(r)),i.add(String.fromCharCode(e));var f,c,g,l=D(),h=(f=l,c=0,g=0,{write:function(t,r){if(t>>>r!=0)throw"length over";for(;c+r>=8;)f.writeByte(255&(t<<c|g)),r-=8-c,t>>>=8-c,g=0,c=0;g|=t<<c,c+=r},flush:function(){c>0&&f.writeByte(g)}});h.write(r,n);var s=0,v=String.fromCharCode(o[s]);for(s+=1;s<o.length;){var d=String.fromCharCode(o[s]);s+=1,i.contains(v+d)?v+=d:(h.write(i.indexOf(v),n),i.size()<4095&&(i.size()==1<<n&&(n+=1),i.add(v+d)),v=d)}return h.write(i.indexOf(v),n),h.write(e,n),h.flush(),l.toByteArray()},u=function(){var t={},r=0,e={add:function(n){if(e.contains(n))throw"dup key:"+n;t[n]=r,r+=1},size:function(){return r},indexOf:function(r){return t[r]},contains:function(r){return void 0!==t[r]}};return e};return i}(t,r),o=0;o<r;o+=1)for(var i=0;i<t;i+=1)n.setPixel(i,o,e(i,o));var a=D();n.write(a);for(var u=function(){var t=0,r=0,e=0,n="",o={},i=function(t){n+=String.fromCharCode(a(63&t))},a=function(t){if(t<0);else{if(t<26)return 65+t;if(t<52)return t-26+97;if(t<62)return t-52+48;if(62==t)return 43;if(63==t)return 47}throw"n:"+t};return o.writeByte=function(n){for(t=t<<8|255&n,r+=8,e+=1;r>=6;)i(t>>>r-6),r-=6},o.flush=function(){if(r>0&&(i(t<<6-r),t=0,r=0),e%3!=0)for(var o=3-e%3,a=0;a<o;a+=1)n+="="},o.toString=function(){return n},o}(),f=a.toByteArray(),c=0;c<f.length;c+=1)u.writeByte(f[c]);return u.flush(),"data:image/gif;base64,"+u};return t}();qrcode.stringToBytesFuncs["UTF-8"]=function(t){return function(t){for(var r=[],e=0;e<t.length;e++){var n=t.charCodeAt(e);n<128?r.push(n):n<2048?r.push(192|n>>6,128|63&n):n<55296||n>=57344?r.push(224|n>>12,128|n>>6&63,128|63&n):(e++,n=65536+((1023&n)<<10|1023&t.charCodeAt(e)),r.push(240|n>>18,128|n>>12&63,128|n>>6&63,128|63&n))}return r}(t)},function(t){"function"==typeof define&&define.amd?define([],t):"object"==typeof exports&&(module.exports=t())}((function(){return qrcode}));
//# sourceMappingURL=/sm/26b4b0d0b1e283d6b3ec9857ac597d7a60c76ac17be1ef4c965f03086de426bb.map
function ppDrawQr(){
  var cv=$('#ppQr');if(!cv||typeof qrcode==='undefined')return;
  var ctx=cv.getContext('2d'),S=cv.width;
  var qrUrl=ckQrUrl();
  if(!qrUrl){
    ctx.fillStyle='#ffffff';ctx.fillRect(0,0,S,S);
    ctx.fillStyle='#5c6b84';ctx.font='26px "Noto Sans TC",sans-serif';ctx.textAlign='center';
    ctx.fillText('正在配發個人雲端鑰匙…',S/2,S/2);
    return;
  }
  try{
    var qr=qrcode(0,'M');qr.addData(qrUrl);qr.make();
    var n=qr.getModuleCount(),cell=S/(n+8);
    ctx.fillStyle='#ffffff';ctx.fillRect(0,0,S,S);ctx.fillStyle='#06112e';
    for(var r=0;r<n;r++)for(var c=0;c<n;c++)if(qr.isDark(r,c))ctx.fillRect((c+4)*cell,(r+4)*cell,Math.ceil(cell),Math.ceil(cell));
  }catch(e){
    ctx.fillStyle='#fff';ctx.fillRect(0,0,S,S);
    ctx.fillStyle='#06112e';ctx.font='26px sans-serif';ctx.textAlign='center';
    ctx.fillText('請使用同步連結按鈕複製',S/2,S/2);
  }
}
function initPassport(){
  var box=$('.passport');if(!box)return;
  ckUpdateUI();
  var msg=$('#ppMsg');
  var setMsg=function(t){if(msg)msg.textContent=t};
  var copyUrlBtn=$('#ckCopyUrl');
  if(copyUrlBtn)copyUrlBtn.addEventListener('click',function(){
    var goCopy=function(){
      var u=ckShareUrl();
      if(!u){setMsg('尚未取得鑰匙，請稍後再試。');return}
      ckCopyText(u,function(){setMsg('同步連結已複製！貼到另一台手機或電腦打開就會自動同步。')});
    };
    if(!cloudKey)cloudSyncNow({ensureKey:true,force:true}).then(goCopy); else goCopy();
  });
  var copyKeyBtn=$('#ckCopyKey');
  if(copyKeyBtn)copyKeyBtn.addEventListener('click',function(){
    if(!cloudKey){setMsg('尚未取得鑰匙，請先按「立即同步」。');return}
    ckCopyText(cloudKey,function(){setMsg('個人鑰匙編號已複製：'+cloudKey)});
  });
  var syncBtn=$('#ckSyncBtn');
  if(syncBtn)syncBtn.addEventListener('click',function(){
    setMsg('正在同步雲端足跡…');
    cloudSyncNow({ensureKey:true,force:true,onMsg:setMsg,onErr:setMsg});
  });
  var copyLegacy=$('#ppCopy');
  if(copyLegacy)copyLegacy.addEventListener('click',function(){
    var code=$('#ppCode');
    var v=ppEncode();if(code){code.value=v;code.select()}
    ckCopyText(v,function(){setMsg('離線護照碼（BXBX1）已複製。')});
  });
  var dl=$('#ppQrDl');
  if(dl)dl.addEventListener('click',function(){
    var doDl=function(){
      ppDrawQr();
      var a=document.createElement('a');
      a.href=$('#ppQr').toDataURL('image/png');
      a.download='比學比修-個人雲端鑰匙QR.png';
      a.click();
      setMsg('個人雲端鑰匙 QR 圖片已下載，請妥善保存。');
    };
    if(!cloudKey)cloudSyncNow({ensureKey:true,force:true}).then(doDl); else doDl();
  });
  var impBtn=$('#ppImport');
  if(impBtn)impBtn.addEventListener('click',function(){
    var raw=($('#ppIn').value||'').trim();
    if(!raw){setMsg('請先貼上同步連結、鑰匙編號或舊版護照碼。');return}
    // 1. 優先辨識：個人雲端鑰匙網址或鑰匙編號
    var extracted=ckExtractKey(raw);
    if(extracted){
      cloudKey=extracted;
      store.set(KEY_STORE,cloudKey);
      setMsg('已辨識個人鑰匙，正在從雲端合併足跡…');
      cloudSyncNow({
        ensureKey:true,force:true,
        onMsg:function(){
          $('#ppIn').value='';
          setMsg('已綁定個人雲端鑰匙並完成無損合併：讀過 '+readScen.size+' 個情境、蓋章 '+stamped.size+' 段！');
        },
        onErr:setMsg
      });
      return;
    }
    // 2. 向下相容：舊版學習護照碼（BXBX1.）
    try{
      if(raw.indexOf('BXBX1.')!==0)throw 0;
      var data=JSON.parse(decodeURIComponent(escape(atob(raw.slice(6)))));
      (data.read||[]).forEach(function(n){readScen.add(+n)});
      (data.stamped||[]).forEach(function(id){stamped.add(String(id))});
      var t=getTihuStamps();
      if((data.tihu||0)>t)store.set('bxbx-tihu-stamps',String(data.tihu));
      save(true);refreshMarks();ckSyncCardsOnPage();
      $('#ppIn').value='';
      setMsg('已無損匯入舊版學習護照，正在備份至個人雲端鑰匙…');
      cloudSyncNow({
        ensureKey:true,force:true,
        onMsg:function(){setMsg('舊版護照已匯入並升級雲端自動同步：讀過 '+readScen.size+' 個情境、蓋章 '+stamped.size+' 段！')},
        onErr:function(){setMsg('舊版護照已恢復到本機：讀過 '+readScen.size+' 個情境、蓋章 '+stamped.size+' 段（連網後將自動備份雲端）。')}
      });
    }catch(e){setMsg('這組內容看不懂，請確認貼的是同步連結、鑰匙編號（bxbx_...），或舊版護照碼（BXBX1...）。')}
  });
  var resetBtn=$('#ckResetKey');
  if(resetBtn)resetBtn.addEventListener('click',function(){
    if(!confirm('確定要為這台裝置換一把全新的空白個人雲端鑰匙嗎？（原本舊鑰匙的雲端資料仍會保留，不會刪除。）'))return;
    cloudKey='';store.del(KEY_STORE);
    readScen=new Set();stamped=new Set();store.set('bxbx-tihu-stamps','0');
    save(true);refreshMarks();ckSyncCardsOnPage();
    cloudSyncNow({ensureKey:true,force:true,onMsg:function(){setMsg('已換發全新個人雲端鑰匙！')},onErr:setMsg});
  });
}

/* ---------- 手機版浮動漢堡：捲過一屏出現，隨時回選單 ---------- */
function initFabMenu(){
  if(VER!=='mobile')return;
  var wrap=document.createElement('div');wrap.className='fab-wrap';
  wrap.innerHTML='<nav class="fab-menu" id="fabMenu" aria-label="快速選單" hidden>'
    +'<a href="#scen" data-go="scen">情境學法</a><a href="#random" data-go="random">隨緣一抽</a>'
    +'<a href="#search" data-go="search">經文檢索</a><a href="#daily" data-go="daily">每日一推</a>'
    +'<a href="tihu.html">醍醐灌頂</a><a href="index.html#about">認識大法</a>'
    +'<a href="#foot" data-go="foot">學法足跡</a></nav>'
    +'<button class="fab-btn" id="fabBtn" type="button" aria-label="開啟選單" aria-expanded="false" aria-controls="fabMenu"><span></span><span></span><span></span></button>';
  document.body.appendChild(wrap);
  var btn=$('#fabBtn',wrap),m=$('#fabMenu',wrap);
  var close=function(){m.hidden=true;btn.classList.remove('open');btn.setAttribute('aria-expanded','false');btn.setAttribute('aria-label','開啟選單')};
  btn.addEventListener('click',function(){
    var open=m.hidden;m.hidden=!open;btn.classList.toggle('open',open);
    btn.setAttribute('aria-expanded',String(open));btn.setAttribute('aria-label',open?'關閉選單':'開啟選單');
  });
  $$('a',m).forEach(function(a){a.addEventListener('click',close)});
  addEventListener('keydown',function(e){if(e.key==='Escape')close()});
  var upd=function(){var show=scrollY>innerHeight;wrap.classList.toggle('show',show);if(!show)close()};
  upd();addEventListener('scroll',upd,{passive:true});
}

/* ---------- ㊿ 呼吸回頂按鈕＋⑲ 回到頂端 ---------- */
function initPulse(){
  var wrap=$('#pulseWrap'),tip=$('#pulseTip'),tipped=false;
  var upd=function(){var show=scrollY>500;wrap.classList.toggle('show',show);
    if(show&&!tipped){tipped=true;tip.classList.add('on');setTimeout(function(){tip.classList.remove('on')},3000)}};
  upd();addEventListener('scroll',upd,{passive:true});
  $('#pulseBtn').addEventListener('click',function(){scrollTo({top:0,behavior:REDUCE?'auto':'smooth'})});
}
function goTo(el,smooth){var top=scrollY+el.getBoundingClientRect().top-headH()-16;scrollTo({top:Math.max(0,top),behavior:smooth&&!REDUCE?'smooth':'auto'})}

/* ---------- ㊶ 頁尾網站地圖：從選單自動長出 ---------- */
function initSitemap(){
  var sm=$('#sitemap');if(!sm)return;
  sm.innerHTML=$$('#menu a').map(function(a){var g=a.getAttribute('data-go');
    return '<li><a href="'+a.getAttribute('href')+'"'+(g?' data-go="'+g+'"':'')+'>'+a.textContent+'</a></li>'}).join('');
}

/* ---------- ⑨ 滾輪數字 ---------- */
function buildRoller(b){
  var n=String(b.dataset.roll),col='';for(var k=0;k<30;k++)col+='<i data-d="'+(k%10)+'"></i>';
  b.innerHTML='<span class="sr-only">'+n+'</span>'+n.split('').map(function(d,p){
    return '<span class="stat-digit" aria-hidden="true" style="--pos:'+p+'"><span style="--end:'+(20+ +d)+'">'+col+'</span></span>'}).join('');
}
function setCounts(){
  var box=$('#counts');if(!box)return;
  var v=[DATA.segments.length,DATA.scenarios.length,bookNames().length];
  $$('b',box).forEach(function(b,i){if(+b.dataset.roll!==v[i]||!b.querySelector('.stat-digit')){b.dataset.roll=v[i];buildRoller(b)}});
}
function initRollers(){
  var box=$('#counts');if(!box)return;setCounts();if(REDUCE)return;
  box.dataset.motion='ready';requestAnimationFrame(function(){requestAnimationFrame(function(){box.dataset.motion='running'})});
}

/* ---------- ㊹ 逐字打字＋跟著跑的閃爍游標 ---------- */
function initTyping(){
  var el=$('#tagline');if(!el||REDUCE)return;var txt=el.textContent;
  el.setAttribute('aria-label',txt);
  el.innerHTML=txt.split('').map(function(c){return '<span class="ch" aria-hidden="true">'+c+'</span>'}).join('')+'<span class="caret" aria-hidden="true"></span>';
  el.classList.add('typing');
  var chs=$$('.ch',el),caret=$('.caret',el),i=0,pos=[];
  var measure=function(){pos=chs.map(function(c){return [c.offsetLeft+c.offsetWidth+4,c.offsetTop]})};
  var place=function(k){if(!pos[k])return;caret.style.setProperty('--cx',pos[k][0]+'px');caret.style.setProperty('--cy',pos[k][1]+'px')};
  measure();addEventListener('resize',function(){measure();place(Math.max(0,i-1))});
  setTimeout(function(){var timer=setInterval(function(){if(i>=chs.length){clearInterval(timer);setTimeout(function(){caret.classList.add('out')},1600);return}
    chs[i].classList.add('on');place(i);i++},55)},400);
}

/* ---------- ㊼ 重特效會自己休息：看不到就停、分頁切走就停、手機隔幀畫 ---------- */
function stage(cv,box,build,draw,opt){
  opt=opt||{};var ctx=cv.getContext('2d'),raf=0,on=false,frame=0,still=REDUCE;
  var S={ctx:ctx,W:0,H:0,x:-9999,y:-9999};
  var loop=function(now){raf=0;if(!on||document.hidden)return;
    if(document.querySelector('.menu.open')){raf=requestAnimationFrame(loop);return}
    frame++;if(!((phone()||slow())&&frame%2))draw(S,now);
    if(!still)raf=requestAnimationFrame(loop)};
  var kick=function(){if(on&&!raf&&!document.hidden)raf=requestAnimationFrame(loop)};
  var size=function(){var r=cv.getBoundingClientRect();if(!r.width)return;var d=Math.min(2,devicePixelRatio||1);S.W=r.width;S.H=r.height;
    cv.width=Math.max(1,r.width*d);cv.height=Math.max(1,r.height*d);ctx.setTransform(d,0,0,d,0,0);build(S);draw(S,performance.now());kick()};
  var move=function(e){var r=cv.getBoundingClientRect();S.x=e.clientX-r.left;S.y=e.clientY-r.top;if(still)draw(S,performance.now())};
  (opt.target||cv).addEventListener('pointermove',move,{passive:true});
  (opt.target||cv).addEventListener('pointerleave',function(){S.x=S.y=-9999});
  new IntersectionObserver(function(es){on=es[0].isIntersecting;if(on&&(!S.W||Math.abs(S.W-cv.getBoundingClientRect().width)>2))size();kick()},{rootMargin:'100px 0px'}).observe(box);
  document.addEventListener('visibilitychange',kick);
  var w=innerWidth,t;addEventListener('resize',function(){if(innerWidth===w)return;w=innerWidth;clearTimeout(t);t=setTimeout(size,150)});
  size();
  return S;
}

/* ㊽ 光點地球：每顆光點是一個情境，中央是「比學比修」 */
function initGlobe(){
  var cv=$('#globe'),box=$('#globeBox'),tip=$('#globeTip');if(!cv)return;
  var unit=function(la,lo){la*=Math.PI/180;lo*=Math.PI/180;return[Math.cos(la)*Math.cos(lo),Math.sin(la),Math.cos(la)*Math.sin(lo)]};
  var lines=[],lo,la,i;
  for(lo=0;lo<360;lo+=20){var l1=[];for(i=0;i<61;i++)l1.push(unit(-90+i*3,lo));lines.push(l1)}
  for(la=-60;la<=60;la+=20){var l2=[];for(i=0;i<91;i++)l2.push(unit(la,i*4));lines.push(l2)}
  var nodes=[],arcs=[],spin=0,tilt=-.34,last=0;
  var dot=function(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]};
  var S=stage(cv,box,function(){
    var n=phone()?20:30;nodes=[];
    for(var k=0;k<n;k++){var y=1-k/(n-1)*2,r=Math.sqrt(1-y*y),a=k*2.39996;
      nodes.push({u:[Math.cos(a)*r,y,Math.sin(a)*r],hot:0,scen:Math.floor(k*DATA.scenarios.length/n)+1,q:[0,0,0]})}
    arcs=nodes.map(function(a,k){var near=nodes.map(function(b,j){return[j,dot(a.u,b.u)]}).filter(function(v){return v[0]!==k}).sort(function(p,q){return q[1]-p[1]});
      var b=nodes[near[k%3][0]],om=Math.acos(Math.max(-1,Math.min(1,dot(a.u,b.u))));
      return{a:a,b:b,om:om,t:Math.random(),sp:.15+Math.random()*.25}});
  },function(S,now){
    var c=S.ctx,W=S.W,H=S.H,R=Math.min(W,H)*.4,dt=Math.min(.05,(now-last)/1000||.016);last=now;
    var inside=S.x>-999,mx=inside?S.x/W-.5:0,my=inside?S.y/H-.5:0;
    if(!REDUCE){spin+=(.18+mx*.9)*dt;tilt+=(-.34+my*.7-tilt)*.05}
    var ca=Math.cos(spin),sa=Math.sin(spin),cb=Math.cos(tilt),sb=Math.sin(tilt);
    var pr=function(u){var x=u[0]*ca+u[2]*sa,z=-u[0]*sa+u[2]*ca,y=u[1]*cb-z*sb,z2=u[1]*sb+z*cb,p=1/(1-z2*.18);return[W/2+x*R*p,H/2-y*R*p,z2]};
    c.clearRect(0,0,W,H);
    var g=c.createRadialGradient(W/2,H/2,R*.2,W/2,H/2,R*1.25);g.addColorStop(0,'rgba(95,160,234,.2)');g.addColorStop(.75,'rgba(95,160,234,.08)');g.addColorStop(1,'rgba(95,160,234,0)');
    c.fillStyle=g;c.beginPath();c.arc(W/2,H/2,R*1.25,0,7);c.fill();c.lineWidth=1;
    lines.forEach(function(l){var prev=pr(l[0]);for(var k=1;k<l.length;k++){var q=pr(l[k]);
      c.strokeStyle='rgba(243,207,122,'+(q[2]>0?.26:.07)+')';c.beginPath();c.moveTo(prev[0],prev[1]);c.lineTo(q[0],q[1]);c.stroke();prev=q}});
    var at=function(A,t){var s=Math.sin(A.om)||1,p=Math.sin((1-t)*A.om)/s,q=Math.sin(t*A.om)/s,k=1+.17*Math.sin(Math.PI*t);
      return pr([0,1,2].map(function(j){return(A.a.u[j]*p+A.b.u[j]*q)*k}))};
    arcs.forEach(function(A){var z=(at(A,.5)[2]+1)/2,hot=Math.max(A.a.hot,A.b.hot);
      c.strokeStyle='rgba(232,169,63,'+Math.min(1,.1+z*.55+hot*.4)+')';c.lineWidth=1.2+hot*1.5;c.beginPath();
      for(var k=0;k<=20;k++){var q=at(A,k/20);k?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1])}c.stroke();
      if(!REDUCE)A.t=(A.t+A.sp*dt)%1;var q2=at(A,A.t);c.fillStyle='rgba(255,241,201,'+(.15+(q2[2]+1)*.42)+')';c.beginPath();c.arc(q2[0],q2[1],2.4,0,7);c.fill()});
    var best=null,bd=1e9;
    nodes.forEach(function(n){var q=pr(n.u);n.q=q;var d=Math.hypot(q[0]-S.x,q[1]-S.y),want=d<90&&q[2]>-.2?1-d/90:0;n.hot+=(want-n.hot)*(REDUCE?1:.15);
      if(q[2]>-.2&&d<bd){bd=d;best=n}
      var a=.2+(q[2]+1)*.4,r=(2+q[2])*1.1+n.hot*4;
      c.fillStyle='rgba(255,214,92,'+(a*.22+n.hot*.3)+')';c.beginPath();c.arc(q[0],q[1],r*3,0,7);c.fill();
      c.fillStyle='rgba(255,241,201,'+Math.min(1,a+n.hot)+')';c.beginPath();c.arc(q[0],q[1],Math.max(1,r),0,7);c.fill()});
    var hot=bd<36?best:null;
    if(hot){tip.textContent=DATA.scenarios[hot.scen-1]+'・'+segsOf(hot.scen).length+' 段';var hw=tip.offsetWidth/2+8,bl=box.getBoundingClientRect().left;
      tip.style.left=Math.max(hw-bl,Math.min(innerWidth-hw-bl,hot.q[0]))+'px';tip.style.top=hot.q[1]+'px';tip.classList.add('on');cv.style.cursor='pointer'}
    else{tip.classList.remove('on');cv.style.cursor='crosshair'}
  });
  cv.addEventListener('click',function(e){var r=cv.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,best=null,bd=40;
    nodes.forEach(function(n){var d=Math.hypot(n.q[0]-x,n.q[1]-y);if(n.q[2]>-.2&&d<bd){bd=d;best=n}});
    if(best)go('scen-'+best.scen,true)});
}

/* ㊾ 流光尾跡：星空帶裡的金色與天藍光流，游標靠近會被推開 */
function initFlow(){
  var cv=$('#flow'),box=$('#band');if(!cv)return;var parts=[];
  if(document.body.getAttribute('data-fx')==='flow49')return initFlow49(cv,box);
  stage(cv,box,function(S){var n=Math.min(phone()?36:80,Math.floor(S.W*S.H/14000));
    parts=[];for(var k=0;k<n;k++)parts.push({x:Math.random()*S.W,y:Math.random()*S.H,vx:.3+Math.random()*.7,vy:(Math.random()-.5)*.4,r:.8+Math.random()*1.8,hue:Math.random()<.62?'255,217,77':'140,190,255'})},
  function(S){var c=S.ctx,W=S.W,H=S.H;c.clearRect(0,0,W,H);
    parts.forEach(function(p){
      if(!REDUCE){var dx=p.x-S.x,dy=p.y-S.y,d2=dx*dx+dy*dy;if(d2<14400){var d=Math.sqrt(d2)||1;p.vx+=dx/d*.06;p.vy+=dy/d*.06}
        p.vx+=(.45-p.vx)*.01;p.vy+=(0-p.vy)*.01;p.x+=p.vx;p.y+=p.vy+Math.sin(p.x*.01)*.25;
        if(p.x>W+10){p.x=-10;p.y=Math.random()*H}if(p.y<-10)p.y=H+10;if(p.y>H+10)p.y=-10}
      var gr=c.createLinearGradient(p.x-46,p.y,p.x,p.y);gr.addColorStop(0,'rgba('+p.hue+',0)');gr.addColorStop(1,'rgba('+p.hue+',.8)');
      c.strokeStyle=gr;c.lineWidth=p.r;c.lineCap='round';c.beginPath();c.moveTo(p.x-46,p.y-p.vy*10);c.lineTo(p.x,p.y);c.stroke()});
  },{target:box});
}

/* ㊾ 流光尾跡（金黃版）：幾百條金光跟著看不見的風自然飄動，留下漸淡的尾巴；不受滑鼠影響（只有光點地球會跟著滑鼠轉） */
function initFlow49(cv,box){
  var ps=[],T=0;
  var born=function(S,p){p.x=Math.random()*S.W;p.y=Math.random()*S.H;p.vx=p.vy=0;p.life=90+Math.random()*220;return p};
  stage(cv,box,function(S){var n=Math.round(Math.min(phone()?260:720,S.W*S.H/(phone()?900:1000)));ps=[];for(var k=0;k<n;k++)ps.push(born(S,{}));S.ctx.clearRect(0,0,S.W,S.H)},
  function(S){
    var c=S.ctx;T+=.0026;
    c.globalCompositeOperation='destination-out';c.fillStyle='rgba(0,0,0,.05)';c.fillRect(0,0,S.W,S.H);
    c.globalCompositeOperation='lighter';c.lineCap='round';c.lineWidth=phone()?1.3:1.5;
    for(var i=0;i<ps.length;i++){var p=ps[i];
      var a=(Math.sin(p.x*.0062+T)+Math.sin(p.y*.0081-T*1.4)+Math.sin((p.x+p.y)*.0037+T*.6))*1.5;
      var nx=p.x+Math.cos(a)*1.7,ny=p.y+Math.sin(a)*1.7;
      var h=36+(p.x/S.W)*14,l=58+(p.y/S.H)*14;
      c.strokeStyle='hsla('+h.toFixed(0)+',92%,'+l.toFixed(0)+'%,.42)';c.beginPath();c.moveTo(p.x,p.y);c.lineTo(nx,ny);c.stroke();
      p.x=nx;p.y=ny;if(--p.life<0||nx<-30||nx>S.W+30||ny<-30||ny>S.H+30)born(S,p)}
    c.globalCompositeOperation='source-over';
  });
}

/* ⑳ 頁首細線動畫（地平線）：每日一推的深色舞台 */
var horizonOn=false;
function initHorizon(){
  var cv=$('#horizon'),box=$('#dailyStage');if(!cv||horizonOn)return;horizonOn=true;
  stage(cv,box,function(){},function(S,now){var c=S.ctx,W=S.W,H=S.H,t=REDUCE?0:now/1000;c.clearRect(0,0,W,H);
    var cx=W*.5,cy=H*1.55;
    for(var k=0;k<9;k++){var r=H*(.75+k*.11);c.strokeStyle='rgba(243,207,122,'+(.05+k*.012)+')';c.lineWidth=1;c.beginPath();c.arc(cx,cy,r,Math.PI*1.08,Math.PI*1.92);c.stroke()}
    var r2=H*(.75+6*.11),a=Math.PI*1.08+((t*.06)%1)*Math.PI*.84,x=cx+Math.cos(a)*r2,y=cy+Math.sin(a)*r2;
    var g=c.createRadialGradient(x,y,0,x,y,26);g.addColorStop(0,'rgba(255,230,160,.95)');g.addColorStop(1,'rgba(255,230,160,0)');
    c.fillStyle=g;c.beginPath();c.arc(x,y,26,0,7);c.fill();
  });
}

/* ㉝ 撒彩帶（金、天藍、白） */
function burstConfetti(from){
  if(REDUCE)return;var cv=$('#confetti'),c=cv.getContext('2d');cv.width=innerWidth;cv.height=innerHeight;
  var r=from.getBoundingClientRect(),ox=r.left+r.width/2,oy=r.top;
  var cols=['#f3cf7a','#e2ae55','#fff3c4','#5fa0ea','#2d6fd2','#ffffff'];
  var ps=[];for(var k=0;k<(phone()?80:130);k++)ps.push({x:ox+(Math.random()-.5)*80,y:oy,vx:(Math.random()-.5)*11,vy:-7-Math.random()*8,w:6+Math.random()*7,h:9+Math.random()*10,rot:Math.random()*3,vr:(Math.random()-.5)*.3,c:cols[k%cols.length]});
  var t0=performance.now();
  (function loop(t){var el=t-t0;c.clearRect(0,0,cv.width,cv.height);
    ps.forEach(function(p){p.vy+=.32;p.x+=p.vx;p.y+=p.vy;p.rot+=p.vr;c.save();c.translate(p.x,p.y);c.rotate(p.rot);c.globalAlpha=Math.max(0,1-el/2100);c.fillStyle=p.c;c.fillRect(-p.w/2,-p.h/2,p.w,p.h);c.restore()});
    if(el<2200)requestAnimationFrame(loop);else c.clearRect(0,0,cv.width,cv.height)})(t0);
}

/* ---------- 讀線上最新資料（同一個網站上才讀得到；讀不到就用內建資料） ---------- */
function cleanText(text){text=text.replace(/https?:\/\/\S+/g,'').replace(/\[\d+\]/g,'');
  var TL=window.BXBX_TITLE_LINES||[];
  return text.split('\n').filter(function(ln){var s=ln.trim().replace(/　/g,'').trim();return !/^《[^》]+》$/.test(s)&&TL.indexOf(s)<0})
    .map(function(ln){return ln.replace(/^　+/,'').replace(/\s+$/,'')}).join('\n').replace(/\n{3,}/g,'\n\n').trim()}
function normalize(scr,scenes){var names=scenes.slice().sort(function(a,b){return a.order-b.order}).map(function(s){return s.name}),segs=[];
  scr.forEach(function(r){if(r.dup_of||!r.scenes||!r.scenes.length)return;var body=cleanText(r.text||'');if(!body)return;var src=r.source||{};
    segs.push({id:r.id,label:r.scenes[0],scen:names.indexOf(r.scenes[0])+1,text:body,source:{display:src.display||null,title:src.title||null,verified:!!src.verified}})});
  if(!names.length||!segs.length)throw new Error('empty');return{scenarios:names,segments:segs}}
function renderAll(){renderSide();renderScenHome();renderRandom();renderSearch();renderDaily();renderFoot();horizonOn=false;initHorizon()}
function refreshLive(){
  if(location.hostname.indexOf('falun-dafa-books')<0||!window.fetch)return;
  Promise.all([fetch('scriptures.json',{cache:'no-cache'}).then(function(r){if(!r.ok)throw 0;return r.json()}),fetch('scenes.json',{cache:'no-cache'}).then(function(r){if(!r.ok)throw 0;return r.json()})])
    .then(function(v){var nd=normalize(v[0],v[1]);if(JSON.stringify(nd)===JSON.stringify(DATA))return;DATA=nd;
      var keep=current;renderAll();setCounts();current={page:null,scen:0};route(keep.scen?{page:'scen',scen:keep.scen}:{page:keep.page||'scen'},{first:true})}).catch(function(){});
}

/* ---------- 啟動 ---------- */
var _urlKeyInit = ckReadUrlKey();
if(_urlKeyInit){ cloudKey=_urlKeyInit; store.set(KEY_STORE,cloudKey); }
initHeader();renderAll();initSitemap();
route(parse(location.hash),{first:true});
if(_urlKeyInit){
  cloudSyncNow({ensureKey:true,boundToast:true,force:true});
}else{
  initCloudSync();
}
document.addEventListener('visibilitychange',function(){
  if(!document.hidden&&cloudKey&&Date.now()-cloudState.lastSyncMs>6000){
    cloudSyncNow({ensureKey:true,silent:true});
  }
});
addEventListener('focus',function(){
  if(cloudKey&&Date.now()-cloudState.lastSyncMs>10000){
    cloudSyncNow({ensureKey:true,silent:true});
  }
});
initRollers();initTyping();initPulse();initFabMenu();initPresenter();initGlobe();initFlow();
nwRun($('#band'));nwRun($('.foot'));
requestAnimationFrame(moveInd);
refreshLive();

/* 大樹網頁「不斷詞＋不留孤字」小程式（2026-11-30 軍師）：改成每次產生內容後對那一塊執行 */
function nwRun(root){
  if(!root)return;
  var PAT = /\d{4}\/\d{1,2}(?:\/\d{1,2})?|(?:全球|全台|全國|亞洲|亞太)?第\s?\d+\s?(?:名|屆|期|位|次|梯|情境|張)|(?:\d+\s?(?:金|銀|銅|佳作|優選|入選)\s?){2,}|\d[\d,.]*\s?(?:年代|年|月|日|位|名|家|張|間|屆|號|歲|萬|億|元|分鐘|小時|天|週|%|％|公里|公尺|個|項|場|次|人|件|本|部|座|所|期|堂|梯|席|樓|段|巷|弄|處)|[（(][^（）()]{1,12}[）)]|《[^《》]{1,16}》|「[^「」]{1,10}」|[A-Za-z][A-Za-z0-9.&'’\-]*(?:\s[A-Za-z0-9][A-Za-z0-9.&'’\-]*){0,3}/g;
  var SKIP = 'script,style,noscript,textarea,input,select,code,pre,.nw,[data-no-nw],canvas,.stat-digit,.tagline';
  function wrapText(node){
    var t=node.nodeValue;PAT.lastIndex=0;if(!PAT.test(t))return;PAT.lastIndex=0;
    var f=document.createDocumentFragment(),last=0,m;
    while((m=PAT.exec(t))){if(m[0].length<2)continue;
      f.appendChild(document.createTextNode(t.slice(last,m.index)));
      var s=document.createElement('span');s.className='nw';s.textContent=m[0];f.appendChild(s);last=m.index+m[0].length}
    f.appendChild(document.createTextNode(t.slice(last)));node.parentNode.replaceChild(f,node);
  }
  root.querySelectorAll('*').forEach(function(el){
    if(el.closest(SKIP)||!/flex|grid/.test(getComputedStyle(el).display))return;
    [].slice.call(el.childNodes).forEach(function(c){if(c.nodeType===3&&c.nodeValue.trim()){var w0=document.createElement('span');c.parentNode.replaceChild(w0,c);w0.appendChild(c)}});
  });
  var list=[],w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),n;
  while((n=w.nextNode()))if(n.nodeValue.trim()&&!n.parentElement.closest(SKIP))list.push(n);
  list.forEach(wrapText);
  root.querySelectorAll('p,li,h1,h2,h3,h4,figcaption,dd,blockquote,.quote').forEach(function(el){
    if(el.closest(SKIP)||el.textContent.trim().length<10)return;
    var tw=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),lastNode=null,x;
    while((x=tw.nextNode()))if(x.nodeValue.trim()&&!x.parentElement.closest('.nw'))lastNode=x;
    if(!lastNode)return;
    var v=lastNode.nodeValue.replace(/\s+$/,''),k=/[，。、；：！？」』）]$/.test(v)?5:4;
    if(v.length<=k)return;
    var s=document.createElement('span');s.className='nw';s.textContent=v.slice(-k);
    lastNode.nodeValue=v.slice(0,-k);lastNode.parentNode.insertBefore(s,lastNode.nextSibling);
  });
  if(window.Intl&&Intl.Segmenter){
    if(!document.getElementById('kzStyle')){var st=document.createElement('style');st.id='kzStyle';st.textContent='.kz{word-break:keep-all;overflow-wrap:anywhere}';document.head.appendChild(st)}
    var sg=new Intl.Segmenter('zh-Hant',{granularity:'word'}),CJK=/[一-鿿]/;
    var tw2=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),L2=[],q;
    while((q=tw2.nextNode()))if(CJK.test(q.nodeValue)&&!q.parentElement.closest(SKIP+',[aria-hidden="true"]'))L2.push(q);
    L2.forEach(function(node){
      var f=document.createDocumentFragment(),prevWord=false,any=false,segs=sg.segment(node.nodeValue),it=segs[Symbol.iterator](),r;
      while(!(r=it.next()).done){var x=r.value,isW=x.isWordLike&&CJK.test(x.segment);
        if(isW&&prevWord){f.appendChild(document.createElement('wbr'));any=true}
        f.appendChild(document.createTextNode(x.segment));prevWord=isW}
      if(any){var par=node.parentNode;par.replaceChild(f,node);par.classList.add('kz')}
    });
  }
}
})();
