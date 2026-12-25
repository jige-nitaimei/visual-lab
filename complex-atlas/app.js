(function(){
  'use strict';
  var CH = {1:'复数与点集',2:'解析函数',3:'复积分',4:'调和函数',5:'级数展开',6:'留数',7:'解析开拓',8:'保形变换',9:'拉普拉斯变换'};
  var state = {view:'dict', entries:[], functions:[], diagrams:[], chapter:'all', kind:'all', hot:false, query:'', atlasReady:false, labsReady:false, mapZ:[0.8,0.55]};

  function $(s){ return document.querySelector(s); }
  function all(s){ return Array.prototype.slice.call(document.querySelectorAll(s)); }
  function esc(s){ return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
  function mathHTML(s){ return esc(s); }
  function renderMath(el){
    if(!el || !window.renderMathInElement) return;
    try {
      window.renderMathInElement(el, {
        delimiters: [
          {left:'$$', right:'$$', display:true},
          {left:'\\[', right:'\\]', display:true},
          {left:'\\(', right:'\\)', display:false},
          {left:'$', right:'$', display:false}
        ],
        throwOnError:false,
        macros: {'\\Arg':'\\operatorname{Arg}','\\Log':'\\operatorname{Log}','\\Res':'\\operatorname{Res}'}
      });
    } catch(e) {}
  }

  // ---------- complex arithmetic ----------
  function cadd(a,b){ return [a[0]+b[0], a[1]+b[1]]; }
  function csub(a,b){ return [a[0]-b[0], a[1]-b[1]]; }
  function cmul(a,b){ return [a[0]*b[0]-a[1]*b[1], a[0]*b[1]+a[1]*b[0]]; }
  function cdiv(a,b){ var d=b[0]*b[0]+b[1]*b[1]; return [ (a[0]*b[0]+a[1]*b[1])/d, (a[1]*b[0]-a[0]*b[1])/d ]; }
  function cexp(a){ var m=Math.exp(a[0]); return [m*Math.cos(a[1]), m*Math.sin(a[1])]; }
  function carg(a, cut){
    var c = (cut == null ? Math.PI : cut);
    var d = Math.atan2(a[1],a[0]) - c;
    while(d <= -2*Math.PI) d += 2*Math.PI;
    while(d > 0) d -= 2*Math.PI;
    return d + c;
  }
  function clog(a, cut){ var r=Math.hypot(a[0],a[1]); return [Math.log(r), carg(a,cut)]; }
  function csqrt(a, cut){ var r=Math.sqrt(Math.hypot(a[0],a[1])); var t=carg(a,cut)/2; return [r*Math.cos(t), r*Math.sin(t)]; }
  function cbrt(a, cut){ var r=Math.cbrt(Math.hypot(a[0],a[1])); var t=carg(a,cut)/3; return [r*Math.cos(t), r*Math.sin(t)]; }
  function csin(a){ return [Math.sin(a[0])*Math.cosh(a[1]), Math.cos(a[0])*Math.sinh(a[1])]; }
  function ccos(a){ return [Math.cos(a[0])*Math.cosh(a[1]), -Math.sin(a[0])*Math.sinh(a[1])]; }
  function ctan(a){ return cdiv(csin(a), ccos(a)); }
  function csinh(a){ return [Math.sinh(a[0])*Math.cos(a[1]), Math.cosh(a[0])*Math.sin(a[1])]; }
  function ccosh(a){ return [Math.cosh(a[0])*Math.cos(a[1]), Math.sinh(a[0])*Math.sin(a[1])]; }
  function cpow(a,n){ var out=[1,0]; for(var i=0;i<Math.abs(n);i++) out=cmul(out,a); if(n<0) out=cdiv([1,0],out); return out; }
  function isFiniteC(z){ return isFinite(z[0]) && isFinite(z[1]); }

  function evalF(key,z,branch){
    var z2 = cmul(z,z);
    switch(key){
      case 'z': return z;
      case 'z2': return z2;
      case 'z3': return cmul(z2,z);
      case 'z4': return cmul(z2,z2);
      case 'inv': return cdiv([1,0],z);
      case 'inv2': return cdiv([1,0],z2);
      case 'jouk': return cadd(z,cdiv([1,0],z));
      case 'mob1': return cdiv(csub(z,[1,0]),cadd(z,[1,0]));
      case 'mob2': return cdiv(csub(z,[0,1]),cadd(z,[0,1]));
      case 'mob3': return cdiv(cadd(cmul([2,0],z),[1,0]),csub(z,[1,0]));
      case 'exp': return cexp(z);
      case 'expinv': return cexp(cdiv([1,0],z));
      case 'expsq': return cexp(z2);
      case 'sin': return csin(z);
      case 'cos': return ccos(z);
      case 'tan': return ctan(z);
      case 'sinh': return csinh(z);
      case 'cosh': return ccosh(z);
      case 'log': return clog(z,branch);
      case 'sqrt': return csqrt(z,branch);
      case 'cbrt': return cbrt(z,branch);
      case 'z2m1': return csub(z2,[1,0]);
      case 'z3m1': return csub(cmul(z2,z),[1,0]);
      case 'rat': return cdiv(csub(z2,[1,0]),cadd(z2,[1,0]));
      case 'exppole': return cdiv([1,0],csub(cexp(z),[1,0]));
      case 'ezoverz': return cdiv(cexp(z),z);
      case 'sinzoverz': return cdiv(csin(z),z);
      case 'z1sq': return cdiv(cpow(csub(z,[1,0]),2),cadd(z,[1,0]));
      case 'invz2p1': return cdiv([1,0],cadd(z2,[1,0]));
      case 'conj': return [z[0],-z[1]];
      default: return z;
    }
  }
  function derivF(key,z,branch){
    var h=1e-4;
    var a=evalF(key,[z[0]+h,z[1]],branch), b=evalF(key,[z[0]-h,z[1]],branch);
    return cdiv(csub(a,b),[2*h,0]);
  }
  function fmtC(z){
    if(!z || !isFiniteC(z)) return '—';
    var re=Math.abs(z[0])<1e-9?0:z[0], im=Math.abs(z[1])<1e-9?0:z[1];
    var s=Math.abs(re).toFixed(3);
    if(Math.abs(im)<1e-9) return (re<0?'-':'')+s;
    return (re<0?'-':'')+s+(im<0?' − ':' + ')+Math.abs(im).toFixed(3)+'i';
  }

  function hsv(h,s,v){
    var i=Math.floor(h*6), f=h*6-i, p=v*(1-s), q=v*(1-f*s), t=v*(1-(1-f)*s);
    var r=0,g=0,b=0;
    switch(i%6){
      case 0:r=v;g=t;b=p;break; case 1:r=q;g=v;b=p;break; case 2:r=p;g=v;b=t;break;
      case 3:r=p;g=q;b=v;break; case 4:r=t;g=p;b=v;break; case 5:r=v;g=p;b=q;break;
    }
    return [Math.round(r*255),Math.round(g*255),Math.round(b*255)];
  }
  function drawDomain(canvas, fn, R, opts){
    opts = opts || {};
    var w=canvas.width, h=canvas.height;
    var ctx=canvas.getContext('2d');
    var img=ctx.createImageData(w,h);
    var data=img.data;
    var scale=(Math.min(w,h)/2)/R;
    for(var py=0;py<h;py++){
      var y=-(py-h/2)/scale;
      for(var px=0;px<w;px++){
        var x=(px-w/2)/scale;
        var v=fn([x,y]);
        var idx=(py*w+px)*4;
        if(!v || !isFinite(v[0]) || !isFinite(v[1])){
          data[idx]=7; data[idx+1]=14; data[idx+2]=18; data[idx+3]=255; continue;
        }
        var m=Math.hypot(v[0],v[1]);
        var hue=(Math.atan2(v[1],v[0])/(2*Math.PI)+1)%1;
        var val=1-Math.exp(-0.75*Math.pow(m,0.65));
        var rgb=hsv(hue,0.84,val);
        data[idx]=rgb[0]; data[idx+1]=rgb[1]; data[idx+2]=rgb[2]; data[idx+3]=255;
      }
    }
    ctx.putImageData(img,0,0);
  }

  // ---------- data ----------
  function makeEntry(e){
    return {
      id:e.id, ch:e.ch, kind:e.kind || '概念', title:e.title, body:e.body,
      note:e.note || '', pitfall:e.pitfall || '', hot:!!e.hot,
      source:e.source || '', examples:e.examples || [], text:''
    };
  }
  function buildEntries(){
    var out=[];
    (window.FORMULAS||[]).forEach(function(f, i){
      if(f.course!=='complex') return;
      out.push(makeEntry({id:'F'+(f.id||('f'+(i+1))), ch:f.ch, kind:'公式', title:f.title, body:'$$'+f.tex+'$$', note:f.note, hot:f.hot, source:'公式卡'}));
    });
    (window.BASICS||[]).forEach(function(b){
      out.push(makeEntry({id:'B'+b.id, ch:b.ch, kind:b.kind || '概念', title:b.title, body:b.statement, note:b.use, hot:b.hot, source:'基础卡', examples:b.examples}));
    });
    (window.NEW_ENTRIES||[]).forEach(function(n){ out.push(makeEntry(n)); });
    out.sort(function(a,b){ if(a.ch!==b.ch) return a.ch-b.ch; var ka=(a.kind==='公式'?0:1), kb=(b.kind==='公式'?0:1); if(ka!==kb) return ka-kb; return a.title.localeCompare(b.title,'zh'); });
    out.forEach(function(e){
      e.summary = e.note || e.pitfall || e.body;
      e.text = [e.title,e.body,e.note,e.pitfall,e.kind,e.source].join(' ').toLowerCase();
    });
    state.entries=out;
  }
  function buildMeta(){
    state.functions = window.ATLAS_FUNCTIONS || [];
    state.diagrams = window.ATLAS_DIAGRAMS || [];
  }

  function plain(s){
    return String(s||'').replace(/\$\$?([\s\S]*?)\$\$?/g,function(_,x){return x.replace(/\\[a-zA-Z]+/g,'').replace(/[{}]/g,'');}).replace(/\\[a-zA-Z]+/g,'').replace(/[{}]/g,'').replace(/\s+/g,' ').trim();
  }
  var KIND_ORDER = ['公式','概念','方法','定理','辨析'];
  function buildChips(){
    var chHtml = '<button class="chip'+(state.chapter==='all'?' on':'')+'" data-ch="all">全部</button>';
    for(var i=1;i<=9;i++){ chHtml += '<button class="chip'+(String(state.chapter)===String(i)?' on':'')+'" data-ch="'+i+'">'+i+' '+CH[i]+'</button>'; }
    $('#chapterChips').innerHTML = chHtml;
    var kinds=['all'];
    state.entries.forEach(function(e){ if(kinds.indexOf(e.kind)<0) kinds.push(e.kind); });
    kinds.sort(function(a,b){ if(a==='all')return -1; if(b==='all')return 1; var ia=KIND_ORDER.indexOf(a), ib=KIND_ORDER.indexOf(b); if(ia<0)ia=99; if(ib<0)ib=99; return ia-ib; });
    $('#kindChips').innerHTML = kinds.map(function(k){ return '<button class="chip'+(state.kind===k?' on':'')+'" data-kind="'+k+'">'+(k==='all'?'全部':k)+'</button>'; }).join('');
  }
  function applyFilters(){
    var q=state.query.trim().toLowerCase();
    var list=state.entries.filter(function(e){
      if(state.chapter!=='all' && String(e.ch)!==String(state.chapter)) return false;
      if(state.kind!=='all' && e.kind!==state.kind) return false;
      if(state.hot && !e.hot) return false;
      if(q && e.text.indexOf(q)<0) return false;
      return true;
    });
    var grid=$('#entryGrid');
    grid.innerHTML=list.map(function(e){
      var sum=plain(e.summary);
      return '<article class="entry-card" data-entry="'+e.id+'" tabindex="0" role="button" aria-label="'+esc(e.title)+'">'
        + '<div class="entry-top"><span class="entry-kind '+esc(e.kind)+'">'+esc(e.kind)+'</span><span class="entry-ch">'+e.ch+' '+CH[e.ch]+'</span>'+(e.hot?'<span class="entry-hot">高频</span>':'')+'</div>'
        + '<h3>'+esc(e.title)+'</h3><p>'+esc(sum)+'</p>'
        + '<div class="entry-foot">'+esc(e.source||'ATLAS')+'</div></article>';
    }).join('');
    $('#dictCount').textContent='显示 '+list.length+' / '+state.entries.length+' 条';
    $('#emptyDict').hidden=list.length!==0;
  }
  function setFilter(updates){
    Object.keys(updates).forEach(function(k){ state[k]=updates[k]; });
    buildChips();
    $('#hotToggle').classList.toggle('on',state.hot);
    applyFilters();
  }
  function initDictEvents(){
    $('#dictSearch').addEventListener('input',function(){ state.query=this.value; applyFilters(); });
    $('#clearSearch').addEventListener('click',function(){ $('#dictSearch').value=''; state.query=''; applyFilters(); $('#dictSearch').focus(); });
    $('#hotToggle').addEventListener('click',function(){ setFilter({hot:!state.hot}); });
    $('#chapterChips').addEventListener('click',function(e){
      var b=e.target.closest('[data-ch]'); if(!b)return; setFilter({chapter:b.getAttribute('data-ch')});
    });
    $('#kindChips').addEventListener('click',function(e){
      var b=e.target.closest('[data-kind]'); if(!b)return; setFilter({kind:b.getAttribute('data-kind')});
    });
    $('#entryGrid').addEventListener('click',function(e){
      var c=e.target.closest('[data-entry]'); if(c) openEntry(c.getAttribute('data-entry'));
    });
    $('#entryGrid').addEventListener('keydown',function(e){
      if(e.key==='Enter'||e.key===' '){ var c=e.target.closest('[data-entry]'); if(c){ e.preventDefault(); openEntry(c.getAttribute('data-entry')); } }
    });
  }

  function renderFunctions(){
    var grid=$('#fnGrid');
    grid.innerHTML=state.functions.map(function(fn){
      return '<div class="fn-card" data-fn="'+fn.id+'" tabindex="0" role="button" aria-label="'+esc(fn.title)+'">'
        + '<canvas width="300" height="210" data-thumb="'+fn.id+'"></canvas>'
        + '<div class="fn-meta"><h4>'+esc(fn.title)+'</h4><p>'+(fn.ch?fn.ch+' '+CH[fn.ch]:'')+'</p></div></div>';
    }).join('');
    state.functions.forEach(function(fn){
      var c=grid.querySelector('canvas[data-thumb="'+fn.id+'"]'); if(!c)return;
      drawDomain(c,function(z){return evalF(fn.key,z,Math.PI);},2);
    });
  }
  function renderDiagrams(){
    $('#diagramGrid').innerHTML=state.diagrams.map(function(d){
      return '<div class="diagram-card" data-diagram="'+d.id+'" tabindex="0" role="button" aria-label="'+esc(d.title)+'">'
        + d.svg + '<h4>'+esc(d.title)+'</h4><p>'+d.ch+' '+CH[d.ch]+'</p></div>';
    }).join('');
  }
  function renderCoverage(){
    var html='';
    for(var i=1;i<=9;i++){
      var ec=state.entries.filter(function(e){return e.ch===i;}).length;
      var fc=state.functions.filter(function(f){return f.ch===i;}).length;
      var dc=state.diagrams.filter(function(d){return d.ch===i;}).length;
      html += '<div class="cov-card"><div class="cov-head"><span class="cov-no">0'+i+'</span><h3>'+CH[i]+'</h3></div>'
        + '<div class="cov-stats"><span class="cov-stat"><b>'+ec+'</b> 词条</span><span class="cov-stat"><b>'+fc+'</b> 函数图</span><span class="cov-stat"><b>'+dc+'</b> 概念图</span></div>'
        + '<div class="cov-links"><a href="https://jige-nitaimei.github.io/exam-quiz/?course=complex&amp;view=practice&amp;ch='+i+'" target="_blank" rel="noopener">本章刷题 →</a><a href="https://jige-nitaimei.github.io/exam-quiz/?course=complex&amp;view=formula" target="_blank" rel="noopener">公式卡 →</a></div></div>';
    }
    $('#coverageGrid').innerHTML=html;
  }
  function renderSummary(){
    $('#sEntries').textContent=state.entries.length;
    $('#sFunctions').textContent=state.functions.length;
    $('#sDiagrams').textContent=state.diagrams.length;
  }

  // ---------- modals ----------
  function openEntry(id, fromRoute){
    var e=null;
    for(var i=0;i<state.entries.length;i++){ if(state.entries[i].id===id){ e=state.entries[i]; break; } }
    if(!e) return;
    $('#entryKicker').textContent='第 '+e.ch+' 章 · '+CH[e.ch]+' · '+e.kind+(e.source?' · '+e.source:'');
    $('#entryTitle').textContent=e.title;
    $('#entryBody').innerHTML=mathHTML(e.body);
    renderMath($('#entryBody'));
    $('#entryNote').innerHTML=mathHTML(e.note||'');
    renderMath($('#entryNote'));
    var pit=$('#entryPitfall');
    if(e.pitfall){ pit.hidden=false; pit.innerHTML='易错：'+mathHTML(e.pitfall); renderMath(pit); }
    else { pit.hidden=true; pit.innerHTML=''; }
    var ex=$('#entryExamples');
    if(e.examples && e.examples.length){ ex.hidden=false; ex.textContent='真题来源：'+e.examples.map(function(x){return x.paper+' '+(x.no||'');}).join(' · '); }
    else { ex.hidden=true; ex.textContent=''; }
    $('#entryLinks').innerHTML='<a href="https://jige-nitaimei.github.io/exam-quiz/?course=complex&amp;view=practice&amp;ch='+e.ch+'" target="_blank" rel="noopener">[ 本章刷题 → ]</a>'
      + '<a href="https://jige-nitaimei.github.io/exam-quiz/?course=complex&amp;view=formula" target="_blank" rel="noopener">[ 公式抽屉 → ]</a>'
      + '<a href="https://jige-nitaimei.github.io/exam-quiz/?course=complex&amp;view=worked" target="_blank" rel="noopener">[ 本章大题 → ]</a>'
      + '<span>第 '+e.ch+' 章 · '+CH[e.ch]+'</span>';
    $('#entryModal').hidden=false;
    if(!fromRoute) history.replaceState(null,'','#entry='+encodeURIComponent(id));
  }
  function closeModal(id, keepHash){
    var m=document.getElementById(id); if(m) m.hidden=true;
    if(!keepHash) history.replaceState(null,'','#'+state.view);
  }
  function closeAllModals(){
    ['entryModal','funcModal','diagramModal'].forEach(function(id){ var m=document.getElementById(id); if(m) m.hidden=true; });
  }

  function openFunction(id, fromRoute){
    var fn=null;
    for(var i=0;i<state.functions.length;i++){ if(state.functions[i].id===id){ fn=state.functions[i]; break; } }
    if(!fn) return;
    state.curFunc=fn;
    $('#funcKicker').textContent='第 '+fn.ch+' 章 · '+CH[fn.ch]+' · 函数图鉴';
    $('#funcTitle').textContent=fn.title;
    var isBranch=['log','sqrt','cbrt'].indexOf(fn.key)>=0;
    $('#funcBranchWrap').style.display=isBranch?'flex':'none';
    $('#funcZoom').value='2'; $('#funcZoomO').value='2.0';
    $('#funcBranch').value=String(Math.PI); $('#funcBranchO').value=Math.PI.toFixed(2);
    $('#funcModal').hidden=false;
    drawFuncModal();
    if(!fromRoute) history.replaceState(null,'','#func='+encodeURIComponent(id));
  }
  function drawFuncModal(){
    var fn=state.curFunc; if(!fn) return;
    var R=parseFloat($('#funcZoom').value)||2;
    var b=parseFloat($('#funcBranch').value)||Math.PI;
    var c=$('#funcCanvas');
    drawDomain(c,function(z){return evalF(fn.key,z,b);},R);
    $('#funcZoomO').value=R.toFixed(1);
    $('#funcBranchO').value=b.toFixed(2);
    $('#funcInfo').innerHTML=mathHTML('$$'+fn.formula+'$$');
    renderMath($('#funcInfo'));
    $('#funcNote').innerHTML=esc(fn.note||'') + ' <a href="https://jige-nitaimei.github.io/exam-quiz/?course=complex&amp;view=practice&amp;ch='+fn.ch+'" target="_blank" rel="noopener">去第 '+fn.ch+' 章刷题 →</a>';
  }
  function openDiagram(id, fromRoute){
    var d=null;
    for(var i=0;i<state.diagrams.length;i++){ if(state.diagrams[i].id===id){ d=state.diagrams[i]; break; } }
    if(!d) return;
    $('#diagramKicker').textContent='第 '+d.ch+' 章 · '+CH[d.ch]+' · 概念图';
    $('#diagramTitle').textContent=d.title;
    $('#diagramSvg').innerHTML=d.svg;
    $('#diagramDesc').textContent=d.desc;
    $('#diagramModal').hidden=false;
    if(!fromRoute) history.replaceState(null,'','#diagram='+encodeURIComponent(id));
  }

  // ---------- routing ----------
  function showView(v){
    var changed=state.view!==v;
    state.view=v;
    all('.view').forEach(function(x){ x.classList.toggle('on',x.id==='view-'+v); });
    all('#nav a').forEach(function(a){ a.classList.toggle('on',a.getAttribute('data-view')===v); });
    if(v==='labs' && !state.labsReady){ state.labsReady=true; initLabs(); }
    if(v==='atlas' && !state.atlasReady){
      state.atlasReady=true;
      renderFunctions(); renderDiagrams();
    }
    if(changed) window.scrollTo(0,0);
  }
  function route(){
    var h=(location.hash||'').slice(1);
    closeAllModals();
    if(h.indexOf('q=')===0){ state.query=decodeURIComponent(h.slice(2)); var qi=$('#dictSearch'); if(qi) qi.value=state.query; showView('dict'); applyFilters(); return; }
    if(h.indexOf('entry=')===0){ showView('dict'); openEntry(decodeURIComponent(h.slice(6)),true); return; }
    if(h.indexOf('func=')===0){ showView('atlas'); openFunction(decodeURIComponent(h.slice(5)),true); return; }
    if(h.indexOf('diagram=')===0){ showView('atlas'); openDiagram(decodeURIComponent(h.slice(8)),true); return; }
    if(h==='atlas'||h==='labs'||h==='coverage'||h==='dict'){ showView(h); return; }
    showView('dict');
  }
  function initEvents(){
    all('#nav a').forEach(function(a){ a.addEventListener('click',function(){ /* hashchange handles */ }); });
    window.addEventListener('hashchange',route);
    all('[data-close]').forEach(function(b){ b.addEventListener('click',function(){ closeModal(b.getAttribute('data-close')); }); });
    document.addEventListener('keydown',function(e){
      if(e.key==='Escape'){ closeAllModals(); history.replaceState(null,'','#'+state.view); }
    });
    $('#funcZoom').addEventListener('input',drawFuncModal);
    $('#funcBranch').addEventListener('input',drawFuncModal);
    $('#fnGrid').addEventListener('click',function(e){ var c=e.target.closest('[data-fn]'); if(c) openFunction(c.getAttribute('data-fn')); });
    $('#fnGrid').addEventListener('keydown',function(e){ if(e.key==='Enter'||e.key===' '){ var c=e.target.closest('[data-fn]'); if(c){e.preventDefault();openFunction(c.getAttribute('data-fn'));}} });
    $('#diagramGrid').addEventListener('click',function(e){ var c=e.target.closest('[data-diagram]'); if(c) openDiagram(c.getAttribute('data-diagram')); });
    $('#diagramGrid').addEventListener('keydown',function(e){ if(e.key==='Enter'||e.key===' '){ var c=e.target.closest('[data-diagram]'); if(c){e.preventDefault();openDiagram(c.getAttribute('data-diagram'));}} });
  }

  // ---------- labs ----------
  var MAP_KEYS=['z2','z3','inv','exp','sin','log','sqrt','jouk'];
  function labAxes(ctx,x,y,w,h,R,label){
    ctx.fillStyle='#f4efe3'; ctx.fillRect(x,y,w,h);
    ctx.strokeStyle='#67777d'; ctx.lineWidth=1;
    ctx.beginPath(); ctx.moveTo(x,y+h/2); ctx.lineTo(x+w,y+h/2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x+w/2,y); ctx.lineTo(x+w/2,y+h); ctx.stroke();
    ctx.fillStyle='#67777d'; ctx.font='11px "Microsoft YaHei", sans-serif';
    ctx.fillText(label,x+6,y+14);
  }
  function labToPix(x,y,w,h,R,px,py){
    var scale=Math.min(w,h)/2/R;
    return [x+w/2+px*scale, y+h/2-py*scale];
  }
  function drawMapping(){
    var c=$('#cMap'); if(!c) return;
    var ctx=c.getContext('2d'), w=c.width, h=c.height;
    ctx.fillStyle='#f4efe3'; ctx.fillRect(0,0,w,h);
    var R=parseFloat($('#mapZoom').value)||2; $('#mapZoomO').value=R.toFixed(1);
    var key=$('#mapFn').value;
    var panels=[{x:18,y:24,w:350,h:310,label:'z 平面',map:false},{x:392,y:24,w:350,h:310,label:'w 平面',map:true}];
    panels.forEach(function(panel){
      labAxes(ctx,panel.x,panel.y,panel.w,panel.h,R,panel.label);
      var scale=Math.min(panel.w,panel.h)/2/R;
      var cx=panel.x+panel.w/2, cy=panel.y+panel.h/2;
      function P(zx,zy){ var v=panel.map?evalF(key,[zx,zy],Math.PI):[zx,zy]; if(!isFiniteC(v)) return null; return [cx+v[0]*scale,cy-v[1]*scale]; }
      ctx.save(); ctx.beginPath(); ctx.rect(panel.x,panel.y,panel.w,panel.h); ctx.clip();
      ctx.strokeStyle='rgba(31,111,139,.36)'; ctx.lineWidth=1;
      for(var k=-4;k<=4;k++){
        var v=k*R/4;
        // vertical line z = v + iy
        var started=false;
        ctx.beginPath();
        for(var t=0;t<=80;t++){
          var yy=-R+2*R*t/80;
          var p=P(v,yy);
          if(!p){started=false;continue;}
          if(!started){ctx.moveTo(p[0],p[1]);started=true;} else ctx.lineTo(p[0],p[1]);
        }
        ctx.stroke();
        // horizontal line z = x + iv
        started=false; ctx.beginPath();
        for(var t2=0;t2<=80;t2++){
          var xx=-R+2*R*t2/80;
          var p2=P(xx,v);
          if(!p2){started=false;continue;}
          if(!started){ctx.moveTo(p2[0],p2[1]);started=true;} else ctx.lineTo(p2[0],p2[1]);
        }
        ctx.stroke();
      }
      ctx.restore();
    });
    // point
    var left=panels[0], right=panels[1];
    var zp=state.mapZ;
    var pl=labToPix(left.x,left.y,left.w,left.h,R,zp[0],zp[1]);
    var fz=evalF(key,zp,Math.PI);
    var pr=labToPix(right.x,right.y,right.w,right.h,R,fz[0],fz[1]);
    if(isFinite(pl[0])&&isFinite(pl[1])){
      ctx.fillStyle='#b23a2b'; ctx.beginPath(); ctx.arc(pl[0],pl[1],6,0,Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(pl[0]-11,pl[1]); ctx.lineTo(pl[0]+11,pl[1]); ctx.moveTo(pl[0],pl[1]-11); ctx.lineTo(pl[0],pl[1]+11); ctx.strokeStyle='#b23a2b'; ctx.lineWidth=1; ctx.stroke();
    }
    if(isFinite(pr[0])&&isFinite(pr[1])){
      ctx.fillStyle='#168a95'; ctx.beginPath(); ctx.arc(pr[0],pr[1],6,0,Math.PI*2); ctx.fill();
    }
    var df=derivF(key,zp,Math.PI);
    var mag=Math.hypot(df[0],df[1]);
    var ang=Math.atan2(df[1],df[0]);
    var info='z = '+fmtC(zp)+'    f(z) = '+fmtC(fz)+'\nf\'(z) = '+fmtC(df)+'    |f\'| = '+mag.toFixed(3)+'    arg f\' = '+(ang*180/Math.PI).toFixed(1)+'°';
    if(key==='log'||key==='sqrt'||key==='conj') info+='\n（主值/非解析情形：局部保角性可能失效）';
    $('#mapOut').textContent=info;
  }
  function seriesF(kind,z){
    if(kind==='geo') return cdiv([1,0],csub([1,0],z));
    if(kind==='exp') return cexp(z);
    if(kind==='log') return clog(cadd([1,0],z),Math.PI);
    if(kind==='annulus') return cdiv([1,0],cmul(z,csub(z,[1,0])));
    return z;
  }
  function seriesS(kind,z,N){
    var s=[0,0];
    if(kind==='geo'){ for(var k=0;k<=N;k++) s=cadd(s,cpow(z,k)); }
    else if(kind==='exp'){ var fact=1; for(var k2=0;k2<=N;k2++){ if(k2>0) fact*=k2; s=cadd(s,cdiv(cpow(z,k2),[fact,0])); } }
    else if(kind==='log'){ for(var k3=1;k3<=N;k3++){ var term=cdiv(cpow(z,k3),[k3,0]); if(k3%2===0) term=cmul([-1,0],term); s=cadd(s,term); } }
    else if(kind==='annulus'){ s=cdiv([-1,0],z); for(var k4=0;k4<N;k4++) s=csub(s,cpow(z,k4)); }
    return s;
  }
  function drawSeries(){
    var c=$('#cSeries'); if(!c) return;
    var ctx=c.getContext('2d'), w=c.width, h=c.height;
    ctx.fillStyle='#f4efe3'; ctx.fillRect(0,0,w,h);
    var kind=$('#seriesFn').value, N=parseInt($('#seriesN').value,10)||8; $('#seriesNO').value=N;
    var R=2;
    var c1=document.createElement('canvas'), c2=document.createElement('canvas'); c1.width=345; c2.width=345; c1.height=300; c2.height=300;
    drawDomain(c1,function(z){return seriesF(kind,z);},R);
    drawDomain(c2,function(z){return seriesS(kind,z,N);},R);
    ctx.drawImage(c1,14,36,345,300); ctx.drawImage(c2,397,36,345,300);
    ctx.fillStyle='#1b282f'; ctx.font='12px "Microsoft YaHei", sans-serif';
    ctx.fillText('原函数 f',18,24); ctx.fillText('截断 S_N（N='+N+'）',401,24);
    var region='', fname='';
    if(kind==='geo'){ region='|z|<1'; fname='1/(1−z)'; }
    else if(kind==='exp'){ region='整个复平面'; fname='e^z'; }
    else if(kind==='log'){ region='|z|<1（另有分支 z=−1 之外讨论）'; fname='Log(1+z)'; }
    else if(kind==='annulus'){ region='0<|z|<1'; fname='1/(z(z−1))'; }
    $('#seriesOut').textContent=fname+'  ·  期望收敛域：'+region+'\n'+(kind==='annulus'?'Laurent 主部含 1/z 项；N 增大后负幂项保留、正幂项截断':'Taylor 截断；N 增大时圆盘内逼近').slice(0,2000);
  }
  var CONTOUR={
    invz2p1:{name:'1/(z²+1)', f:function(z){return cdiv([1,0],cadd(cmul(z,z),[1,0]));}, poles:[{z:[0,1],res:[0,-0.5]},{z:[0,-1],res:[0,0.5]}]},
    ezoverz:{name:'e^z/z', f:function(z){return cdiv(cexp(z),z);}, poles:[{z:[0,0],res:[1,0]}]},
    invzm1:{name:'1/(z(z−1))', f:function(z){return cdiv([1,0],cmul(z,csub(z,[1,0])));}, poles:[{z:[0,0],res:[-1,0]},{z:[1,0],res:[1,0]}]},
    sinzoverz2:{name:'sin z/z²', f:function(z){return cdiv(csin(z),cmul(z,z));}, poles:[{z:[0,0],res:[1,0]}]}
  };
  function contourIntegral(fn,R){
    var n=900, sum=[0,0], dth=2*Math.PI/n;
    for(var i=0;i<n;i++){
      var t=(i+0.5)*dth;
      var z=[R*Math.cos(t),R*Math.sin(t)];
      var dz=[-R*Math.sin(t)*dth,R*Math.cos(t)*dth];
      sum=cadd(sum,cmul(fn(z),dz));
    }
    return sum;
  }
  function drawContour(){
    var c=$('#cContour'); if(!c) return;
    var ctx=c.getContext('2d'), w=c.width, h=c.height;
    ctx.fillStyle='#f4efe3'; ctx.fillRect(0,0,w,h);
    var key=$('#contourFn').value, R=parseFloat($('#contourR').value)||1.5; $('#contourRO').value=R.toFixed(2);
    var obj=CONTOUR[key]; if(!obj) return;
    var cx=w/2, cy=h/2, scale=70;
    ctx.strokeStyle='#9fb7be'; ctx.lineWidth=1;
    ctx.beginPath(); ctx.moveTo(30,cy); ctx.lineTo(w-30,cy); ctx.moveTo(cx,20); ctx.lineTo(cx,h-18); ctx.stroke();
    ctx.strokeStyle='#168a95'; ctx.lineWidth=2;
    ctx.beginPath(); ctx.arc(cx,cy,R*scale,0,Math.PI*2); ctx.stroke();
    ctx.fillStyle='#67777d'; ctx.font='11px "Consolas", monospace';
    ctx.fillText('C_R',cx+R*scale*0.72,cy-R*scale*0.72);
    var sum=[0,0], inside=[];
    obj.poles.forEach(function(p){
      var inCircle=Math.hypot(p.z[0],p.z[1])<R-1e-9;
      if(inCircle){ inside.push(p); sum=cadd(sum,p.res); }
      var px=cx+p.z[0]*scale, py=cy-p.z[1]*scale;
      ctx.fillStyle=inCircle?'#b23a2b':'#67777d';
      ctx.beginPath(); ctx.arc(px,py,5,0,Math.PI*2); ctx.fill();
      ctx.font='11px "Consolas", monospace'; ctx.fillText('z='+fmtC(p.z),px+7,py-6);
    });
    var twoPiI=[0,2*Math.PI]; var expected=cmul(twoPiI,sum); var num=contourIntegral(obj.f,R);
    $('#contourOut').textContent='f = '+obj.name+'  ·  R = '+R.toFixed(2)+'\n围道内极点：'+(inside.length?inside.map(function(p){return fmtC(p.z);}).join(', '):'无')+'\nΣ Res = '+fmtC(sum)+'  ·  2πiΣRes = '+fmtC(expected)+'  ·  数值积分 = '+fmtC(num);
  }
  function drawBranch(){
    var c=$('#cBranch'); if(!c) return;
    var key=$('#branchFn').value, cut=parseFloat($('#branchA').value)||Math.PI; $('#branchAO').value=cut.toFixed(2);
    drawDomain(c,function(z){return evalF(key,z,cut);},2);
    var ctx=c.getContext('2d'), w=c.width, h=c.height;
    var cx=w/2, cy=h/2, R=Math.min(w,h)/2/2*2;
    ctx.save(); ctx.strokeStyle='rgba(255,255,255,.75)'; ctx.lineWidth=2; ctx.setLineDash([7,5]);
    ctx.beginPath(); ctx.moveTo(cx,cy); ctx.lineTo(cx+Math.cos(cut)*(Math.min(w,h)/2),cy-Math.sin(cut)*(Math.min(w,h)/2)); ctx.stroke(); ctx.restore();
    ctx.fillStyle='#fff'; ctx.font='11px "Microsoft YaHei", sans-serif';
    ctx.fillText('割线 θ = '+cut.toFixed(2),10,20);
    var name={'log':'Log z','sqrt':'√z','cbrt':'z^(1/3)'}[key];
    $('#branchOut').textContent='函数：'+name+'  ·  割线角度 '+cut.toFixed(2)+' rad\n绕支点一周，辐角改变 2π；Log 增加 2πi，√ 变号，z^(1/3) 乘 e^(2πi/3)。';
  }
  function initLabs(){
    var ms=$('#mapFn');
    if(ms){
      var wanted=['z2','z3','inv','exp','sin','log','sqrt','jouk'];
      ms.innerHTML=wanted.map(function(k){ var f=null; for(var i=0;i<state.functions.length;i++){ if(state.functions[i].key===k){f=state.functions[i];break;} } return '<option value="'+k+'">'+(f?f.title:k)+'</option>'; }).join('');
      ms.value='z2';
    }
    $('#mapZoom').addEventListener('input',drawMapping);
    $('#mapFn').addEventListener('change',drawMapping);
    $('#seriesFn').addEventListener('change',drawSeries);
    $('#seriesN').addEventListener('input',drawSeries);
    $('#contourFn').addEventListener('change',drawContour);
    $('#contourR').addEventListener('input',drawContour);
    $('#branchFn').addEventListener('change',drawBranch);
    $('#branchA').addEventListener('input',drawBranch);
    var cMap=$('#cMap');
    cMap.addEventListener('pointerdown',function(e){
      var rect=cMap.getBoundingClientRect();
      var sx=(e.clientX-rect.left)*cMap.width/rect.width;
      var sy=(e.clientY-rect.top)*cMap.height/rect.height;
      var R=parseFloat($('#mapZoom').value)||2;
      var x=18,y=24,w=350,h=310;
      if(sx<x||sx>x+w||sy<y||sy>y+h) return;
      var scale=Math.min(w,h)/2/R;
      var zx=(sx-(x+w/2))/scale, zy=-(sy-(y+h/2))/scale;
      state.mapZ=[Math.max(-R,Math.min(R,zx)),Math.max(-R,Math.min(R,zy))];
      drawMapping();
    });
    window.addEventListener('resize',function(){
      if(state.labsReady){ drawMapping(); drawSeries(); drawContour(); drawBranch(); }
    });
    drawMapping(); drawSeries(); drawContour(); drawBranch();
  }

  // ---------- init ----------
  function init(){
    buildEntries();
    buildMeta();
    buildChips();
    renderSummary();
    renderCoverage();
    initDictEvents();
    initEvents();
    applyFilters();
    if(window.renderMathInElement){
      all('.entry-card').forEach(function(c){});
    }
    route();
    window.__ATLAS__ = { state:state, evalF:evalF, derivF:derivF, openEntry:openEntry, openFunction:openFunction, openDiagram:openDiagram, route:route, buildEntries:buildEntries };
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init); else init();
})();
