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
var store = {get:function(k){try{return localStorage.getItem(k)}catch(e){return null}},set:function(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
var loadSet = function(k){try{return new Set(JSON.parse(store.get(k)||'[]'))}catch(e){return new Set()}};
var DATA = window.BXBX_DATA;
var stamped = loadSet('bxbx-stamped');
var readScen = loadSet('bxbx-read');
var pad = function(n){return (n<10?'0':'')+n};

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
function save(){store.set('bxbx-stamped',JSON.stringify(Array.from(stamped)));store.set('bxbx-read',JSON.stringify(Array.from(readScen)))}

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
    +'<div class="rand-stage" id="randWheel"><div class="wheel-wrap"><div class="wheel-pointer"></div><canvas id="wheel" width="680" height="680" role="img" aria-label="幸運大轉盤：十二個情境"></canvas></div>'
      +'<div class="spin-row"><button class="btn btn-gold pulse-cta" type="button" id="spinBtn">'+SPIN_SVG+'<span>轉一轉</span></button><button class="btn btn-ghost" type="button" id="reWheel">換一組情境</button></div></div>'
    +'<div class="rand-stage" id="randNine" hidden><div class="nine" id="nineGrid"></div><p class="flip-count" aria-live="polite">已翻 <b id="flipN">0</b>／9 張</p>'
      +'<div class="spin-row"><button class="btn btn-gold" type="button" id="nineReset">重新洗牌</button></div></div>'
    +'<div id="randResult" class="search-out" aria-live="polite"></div>';
  $('#tgWheel').onclick=function(){switchRand(true)};$('#tgNine').onclick=function(){switchRand(false)};
  $('#spinBtn').onclick=spinWheel;$('#reWheel').onclick=function(){if(!spinning){pickWheel();drawWheel()}};$('#nineReset').onclick=buildNine;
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
  p.innerHTML='<div class="pg-head grid-min">'+photo('books-sky.webp',960,300,'藍天白雲上的《轉法輪》','#9cc2ea','78% 50%')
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
    +'<p class="note">點亮的紀錄存在這台裝置的瀏覽器裡；換一台裝置，或清除瀏覽紀錄，就會重新開始。</p>'
    +'<section class="passport" aria-label="學習護照"><h3>學習護照</h3>'
    +'<p>換手機、換瀏覽器，或清除瀏覽紀錄之前，先把護照碼存下來；在新裝置貼上護照碼，讀過的情境與蓋過的章就會回來。</p>'
    +'<label class="pp-label" for="ppCode">我的護照碼</label>'
    +'<textarea class="pp-code" id="ppCode" rows="3" readonly></textarea>'
    +'<div class="pp-row"><button class="btn btn-navy" type="button" id="ppCopy">複製護照碼</button></div>'
    +'<label class="pp-label" for="ppIn">貼上護照碼恢復足跡</label>'
    +'<textarea class="pp-code" id="ppIn" rows="3" placeholder="把之前存下的護照碼貼在這裡"></textarea>'
    +'<div class="pp-row"><button class="btn btn-line" type="button" id="ppImport">恢復足跡</button><span class="pp-msg" id="ppMsg" role="status"></span></div>'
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
function initMarquee(){var m=$('#marquee');if(!m||REDUCE)return;new IntersectionObserver(function(es){m.classList.toggle('run',es[0].isIntersecting)}).observe(m)}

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


/* ---------- 學習護照：足跡匯出／匯入護照碼 ---------- */
function ppEncode(){
  var data={v:1,read:Array.from(readScen),stamped:Array.from(stamped),tihu:+(store.get('bxbx-tihu-stamps')||0)};
  return 'BXBX1.'+btoa(unescape(encodeURIComponent(JSON.stringify(data))));
}
function initPassport(){
  var code=$('#ppCode');if(!code)return;
  code.value=ppEncode();
  var msg=$('#ppMsg');
  $('#ppCopy').addEventListener('click',function(){
    code.value=ppEncode();code.select();
    var done=function(){msg.textContent='護照碼已複製，存到安全的地方。'};
    if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(code.value).then(done,function(){document.execCommand('copy');done()});
    else{document.execCommand('copy');done()}
  });
  $('#ppImport').addEventListener('click',function(){
    var raw=$('#ppIn').value.trim();
    try{
      if(raw.indexOf('BXBX1.')!==0)throw 0;
      var data=JSON.parse(decodeURIComponent(escape(atob(raw.slice(6)))));
      (data.read||[]).forEach(function(n){readScen.add(n)});
      (data.stamped||[]).forEach(function(id){stamped.add(id)});
      var t=+(store.get('bxbx-tihu-stamps')||0);
      if((data.tihu||0)>t)store.set('bxbx-tihu-stamps',String(data.tihu));
      save();code.value=ppEncode();refreshMarks();
      msg.textContent='足跡已恢復：讀過 '+readScen.size+' 個情境，蓋章 '+stamped.size+' 段。';
    }catch(e){msg.textContent='這組護照碼看不懂，請確認有完整貼上。'}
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
  scr.forEach(function(r){if(r.dup_of)return;var body=cleanText(r.text||'');if(body.length<20)return;var src=r.source||{};
    segs.push({id:r.id,label:r.scenes[0],scen:names.indexOf(r.scenes[0])+1,text:body,source:{display:src.display||null,title:src.title||null,verified:!!src.verified}})});
  if(!names.length||!segs.length)throw new Error('empty');return{scenarios:names,segments:segs}}
function renderAll(){renderSide();renderScenHome();renderRandom();renderSearch();renderDaily();renderFoot();horizonOn=false;initHorizon()}
function refreshLive(){
  if(location.hostname.indexOf('falun-dafa-books')<0||!window.fetch)return;
  Promise.all([fetch('scriptures.json').then(function(r){if(!r.ok)throw 0;return r.json()}),fetch('scenes.json').then(function(r){if(!r.ok)throw 0;return r.json()})])
    .then(function(v){var nd=normalize(v[0],v[1]);if(JSON.stringify(nd)===JSON.stringify(DATA))return;DATA=nd;
      var keep=current;renderAll();setCounts();current={page:null,scen:0};route(keep.scen?{page:'scen',scen:keep.scen}:{page:keep.page||'scen'},{first:true})}).catch(function(){});
}

/* ---------- 啟動 ---------- */
initHeader();renderAll();initSitemap();
route(parse(location.hash),{first:true});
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
