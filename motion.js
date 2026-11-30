/* Motion layer v2: sticky hero, pinned case panels with staged reveals,
   count-up numbers, wipe handoff between cases, velocity marquee,
   tile reveals, custom cursor with magnetic links. No dependencies. */
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = window.matchMedia('(pointer: fine)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = t => 1 - Math.pow(1 - t, 3);
const nf = new Intl.NumberFormat('en-US');

const framed = (() => { try { return window.top !== window; } catch(e){ return true; } })();
const inStage = () => document.body.classList.contains('stage');
const scrollRoot = () => (inStage() ? document.body : window);
const scrollPos = () => (inStage() ? document.body.scrollTop : window.scrollY);
const viewH = () => (inStage() ? document.body.clientHeight : window.innerHeight);
const scrollMax = () => (inStage() ? document.body.scrollHeight : document.documentElement.scrollHeight) - viewH();

function ready(fn){
  const go = () => {
    if (document.querySelector('.hero-wrap')) fn();
    else setTimeout(go, 60);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go);
  else go();
}

/* wrap verified numbers in the case copy so they can count up.
   the rendered text is identical to the copy once the count settles. */
function wrapCounts(){
  const targets = { '37,460': 37460, '300,000': 300000 };
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode(n){
      if (!n.nodeValue || !/\d/.test(n.nodeValue)) return NodeFilter.FILTER_REJECT;
      if (n.parentElement.closest('.count')) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    }
  });
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach(node => {
    let text = node.nodeValue, changed = false;
    const frag = document.createDocumentFragment();
    Object.keys(targets).forEach(key => {
      if (text.indexOf(key) === -1) return;
      changed = true;
      const parts = text.split(key);
      text = '';
      parts.forEach((part, i) => {
        if (part) frag.appendChild(document.createTextNode(part));
        if (i < parts.length - 1){
          const s = document.createElement('span');
          s.className = 'count';
          s.dataset.to = targets[key];
          s.textContent = key;
          frag.appendChild(s);
        }
      });
    });
    if (changed && node.parentNode) node.parentNode.replaceChild(frag, node);
  });
}

function splitCaseNames(){
  document.querySelectorAll('.case-name').forEach(h => {
    if (h.dataset.split) return;
    h.dataset.split = '1';
    const words = h.textContent.trim().split(/\s+/);
    h.setAttribute('aria-label', h.textContent.trim());
    h.textContent = '';
    words.forEach((w, i) => {
      const s = document.createElement('span');
      s.className = 'w';
      s.textContent = w;
      s.style.transitionDelay = (i * 55) + 'ms';
      h.appendChild(s);
      if (i < words.length - 1) h.appendChild(document.createTextNode(' '));
    });
  });
}

/* A frame that is as tall as its content has no viewport to pin against.
   Detect it and fall back to the flat long-page rendering. */
function applyFrameMode(){
  const tall = window.innerHeight > 1500;
  document.body.classList.toggle('flat', tall);
  return tall;
}

let booted = false;

function boot(){
  if (booted) return;
  booted = true;

  const heroWrap = document.querySelector('.hero-wrap');
  const cases = [...document.querySelectorAll('.case')];
  const progress = document.querySelector('.progress');
  const track = document.querySelector('.track');
  const counts = [...document.querySelectorAll('.count')];

  let last = scrollPos(), vel = 0, ticking = false;

  function frame(){
    const y = scrollPos();
    const vh = viewH();
    vel = y - last; last = y;
    ticking = false;

    if (progress){
      const h = scrollMax();
      progress.style.transform = `scaleX(${h > 0 ? clamp(y / h, 0, 1) : 0})`;
    }

    if (heroWrap){
      const span = heroWrap.offsetHeight - vh;
      heroWrap.style.setProperty('--hero-p', (span > 0 ? clamp(y / span, 0, 1) : 0).toFixed(3));
      document.body.classList.toggle('scrolled', y > vh * 0.55);
    }

    if (track){
      track.style.setProperty('--vel', Math.min(Math.abs(vel) / 60, 3).toFixed(2));
    }

    cases.forEach(c => {
      const span = c.offsetHeight - vh;
      const p = span > 0 ? clamp(-c.getBoundingClientRect().top / span, 0, 1) : 1;
      c.style.setProperty('--p', p.toFixed(3));
    });

    counts.forEach(el => {
      const c = el.closest('.case');
      const p = c ? parseFloat(c.style.getPropertyValue('--p') || '0') : 1;
      /* count from 55% up to the verified figure: never renders a near-zero
         number that would read as a claim of its own */
      const t = ease(clamp((p - 0.40) / 0.16, 0, 1));
      const to = Number(el.dataset.to) || 0;
      el.textContent = nf.format(Math.round(to * (0.55 + 0.45 * t)));
    });
  }

  function onScroll(){
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(frame);
  }
  /* the page may scroll on window, or on body when it runs as its own
     scroll window inside a preview frame: listen for both */
  document.addEventListener('scroll', onScroll, { capture: true, passive: true });
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  frame();

  if (fine){
    const cur = document.createElement('div');
    cur.className = 'cursor';
    cur.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cur);
    let cx = 0, cy = 0, tx = 0, ty = 0;
    window.addEventListener('mousemove', e => { tx = e.clientX; ty = e.clientY; cur.classList.add('on'); }, { passive: true });
    (function loop(){
      cx += (tx - cx) * 0.18; cy += (ty - cy) * 0.18;
      cur.style.transform = `translate3d(${cx}px,${cy}px,0)`;
      requestAnimationFrame(loop);
    })();
    document.querySelectorAll('a, .tile').forEach(el => {
      el.addEventListener('mouseenter', () => cur.classList.add('big'));
      el.addEventListener('mouseleave', () => { cur.classList.remove('big'); el.style.transform = ''; });
      if (el.tagName === 'A'){
        el.classList.add('magnet');
        el.addEventListener('mousemove', ev => {
          const r = el.getBoundingClientRect();
          el.style.transform = `translate3d(${(ev.clientX - (r.left + r.width / 2)) * 0.12}px,${(ev.clientY - (r.top + r.height / 2)) * 0.22}px,0)`;
        });
      }
    });
  }
}

/* ============ KINETIC TYPE ============
   Copy lines travel across the screen: a scroll-linked drift (each line a
   different direction and distance) plus a slow continuous loop so the motion
   is alive even before the reader scrolls. Words inside a line drift at
   slightly different rates, which is what makes it read as type in motion
   rather than a block sliding. Text content is never changed: words are
   wrapped in spans and the line keeps an aria-label of the original sentence. */
function splitKineticWords(){
  const sel = '.oline,.wl-a,.wl-b,.wl-c,.wl-d,.work-lede';
  document.querySelectorAll(sel).forEach(el => {
    if (el.dataset.kw) return;
    const raw = el.textContent.replace(/\s+/g, ' ').trim();
    if (!raw) return;
    el.dataset.kw = '1';
    el.setAttribute('aria-label', raw);
    const words = raw.split(' ');
    el.textContent = '';
    words.forEach((w, i) => {
      const s = document.createElement('span');
      s.className = 'kw';
      s.textContent = w;
      s.style.setProperty('--i', String(i));
      el.appendChild(s);
      if (i < words.length - 1) el.appendChild(document.createTextNode(' '));
    });
  });
}

/* smooth glide: wheel input eases into the scroll position so the page
   decelerates instead of jumping. touch and reduced-motion keep native scroll. */
function smoothGlide(){
  if (reduce || !fine) return;
  const root = () => (inStage() ? document.body : (document.scrollingElement || document.documentElement));
  const maxY = () => Math.max(0, (inStage() ? document.body.scrollHeight : document.documentElement.scrollHeight) - viewH());
  let target = null, raf = 0;
  const step = () => {
    const el = root(), c = scrollPos(), d = target - c;
    if (Math.abs(d) < 0.7){ el.scrollTop = target; target = null; raf = 0; return; }
    el.scrollTop = c + d * 0.15;
    raf = requestAnimationFrame(step);
  };
  window.addEventListener('wheel', e => {
    if (e.ctrlKey) return;
    if (e.target && e.target.closest && e.target.closest('.cm-overlay')) return;
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    e.preventDefault();
    if (target === null) target = scrollPos();
    target = clamp(target + e.deltaY, 0, maxY());
    if (!raf) raf = requestAnimationFrame(step);
  }, { passive: false });
}

/* decode reveal: mono labels resolve out of random glyphs, once, in view.
   the final text is always the original string, character for character. */
function decodeText(){
  if (reduce) return;
  const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/#+*';
  const targets = [...document.querySelectorAll('.who h2, .case .k, .case .idx, .case .num, .work h2')];
  const run = el => {
    if (el._decoded || el.children.length) return;
    el._decoded = true;
    const final = el.textContent, len = final.length;
    if (!len) return;
    const total = Math.max(16, Math.min(40, len * 2));
    let frame = 0;
    const tick = () => {
      frame++;
      const settled = Math.floor((frame / total) * len);
      let out = '';
      for (let i = 0; i < len; i++){
        const ch = final[i];
        out += (i < settled || ch === ' ') ? ch : GLYPHS[(Math.random() * GLYPHS.length) | 0];
      }
      el.textContent = out;
      if (frame < total) setTimeout(tick, 32);
      else el.textContent = final;
    };
    tick();
    setTimeout(() => { el.textContent = final; }, total * 32 + 400);
  };
  if (!('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting){ run(e.target); io.unobserve(e.target); }
  }), { threshold: 0.6 });
  targets.forEach(t => io.observe(t));
}

function kineticType(){
  if (reduce) return;
  const lines = [...document.querySelectorAll('.oline,.wl-a,.wl-b,.wl-c,.wl-d,.work-lede')]
    .filter(el => el.querySelector('.kw'));
  if (!lines.length) return;

  const spec = el => {
    if (el.classList.contains('wl-a')) return { amp: 380, loop: 64, period: 11000 };
    if (el.classList.contains('wl-b')) return { amp: 430, loop: 60, period: 15000 };
    if (el.classList.contains('work-lede')) return { amp: 300, loop: 44, period: 12000 };
    if (el.classList.contains('oline')) return { amp: 14, loop: 4, period: 12000 };
    if (el.classList.contains('wl-c')) return { amp: 42, loop: 12, period: 8000 };
    return { amp: 300, loop: 40, period: 14000 };          /* .wl-d */
  };

  let raf = null;
  const t0 = performance.now();

  /* how far a line may travel without its words leaving the frame.
     measured once per layout, from the natural text box vs its container. */
  const measureRoom = () => {
    lines.forEach(el => {
      const parent = el.parentElement;
      if (!parent) return;
      const pr = parent.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(el);
      const tr = range.getBoundingClientRect();
      if (!tr.width || !pr.width) { el._room = 0; return; }
      el._room = Math.max(0, Math.min(tr.left - pr.left, pr.right - tr.right) - 12);
    });
  };
  measureRoom();
  const update = () => {
    raf = null;
    const vh = viewH() || 900;
    const t = performance.now() - t0;
    lines.forEach((el, i) => {
      const r = el.getBoundingClientRect();
      const centre = r.top + r.height / 2;
      /* -1 below the fold, 0 at the middle of the view, +1 above it */
      const p = clamp((vh * 0.55 - centre) / (vh * 0.55), -1, 1);
      const s = spec(el);
      const dir = i % 2 ? -1 : 1;
      const phase = i * 0.45;
      const loop = Math.sin(t / s.period * Math.PI * 2 + phase) * s.loop;
      const room = el._room === undefined ? 0 : el._room;
      const kx = clamp(p * s.amp * dir + loop, -room, room);
      /* the closing lines also drop into place */
      const ky = el.classList.contains('wl-d') ? (1 - clamp(p + 1, 0, 2) / 2) * -0 : 0;
      const words = el.children;
      for (let k = 0; k < words.length; k++){
        const w = words[k];
        if (!w.classList || !w.classList.contains('kw')) continue;
        const rate = 1 + k * 0.01;
        w.style.setProperty('--kx', (kx * rate).toFixed(2));
        if (ky) w.style.setProperty('--ky', (ky * rate).toFixed(2));
      }
    });
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(update); };
  const root = inStage() ? document.body : window;
  root.addEventListener('scroll', kick, { passive: true });
  window.addEventListener('resize', () => { measureRoom(); kick(); });
  kick();
  setInterval(kick, 240);           /* keeps the loop alive without a scroll */
}

/* A frame as tall as its content has no viewport to pin against: fall back to
   the flat long-page rendering, and boot the motion the moment the page gets
   a real viewport. */
function applyFrameMode(){
  const noViewport = framed && window.innerHeight > 1500;
  if (noViewport) document.body.classList.add('stage');
  if (!reduce) boot();
}

ready(() => {
  wrapCounts();
  splitCaseNames();
  splitKineticWords();
  requestAnimationFrame(() => document.body.classList.add('is-loaded'));

  const revealables = document.querySelectorAll('.tile,.wm,.sec-head');
  if ('IntersectionObserver' in window && !reduce){
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (!e.isIntersecting) return;
        const el = e.target;
        const idx = [...el.parentElement.children].indexOf(el);
        el.style.transitionDelay = Math.min(idx * 18, 180) + 'ms';
        el.classList.add('in');
        io.unobserve(el);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    revealables.forEach(el => io.observe(el));
  } else {
    revealables.forEach(el => el.classList.add('in'));
  }

  const rvTargets = [...document.querySelectorAll('.who,.work-intro,.contact')];
  if ('IntersectionObserver' in window && !reduce){
    const ioRv = new IntersectionObserver(es => {
      es.forEach(e => { if (e.isIntersecting){ e.target.classList.add('in'); ioRv.unobserve(e.target); } });
    }, { threshold: 0.12 });
    rvTargets.forEach(el => ioRv.observe(el));
  } else {
    rvTargets.forEach(el => el.classList.add('in'));
  }

  applyFrameMode();
  kineticType();
  decodeText();
  /* smoothGlide() removed: native scrolling only */
  window.addEventListener('resize', applyFrameMode);
});

/* proof numbers: animate from the documented starting point to the documented figure,
   triggered when the cell enters the (possibly staged) viewport */
(function(){
  const fmt = n => new Intl.NumberFormat('en-US').format(Math.round(n));
  const run = el => {
    if (el.dataset.done) return;
    el.dataset.done = '1';
    const from = Number(el.dataset.from || 0), to = Number(el.dataset.to || 0);
    const pre = el.dataset.prefix || '', suf = el.dataset.suffix || '';
    const t0 = performance.now(), dur = 1200;
    const tick = now => {
      const t = Math.min((now - t0) / dur, 1);
      const e = 1 - Math.pow(1 - t, 3);
      el.textContent = pre + fmt(from + (to - from) * e) + suf;
      if (t < 1) requestAnimationFrame(tick);
      else el.textContent = pre + fmt(to) + suf;
    };
    requestAnimationFrame(tick);
  };
  let nums = [];
  const vh = () => (document.body.classList.contains('stage') ? document.body.clientHeight : window.innerHeight);
  const check = () => {
    nums.forEach(el => {
      if (el.dataset.done) return;
      const r = el.getBoundingClientRect();
      if (r.top < vh() * 0.85 && r.bottom > 0) run(el);
    });
  };
  const start = () => {
    nums = [...document.querySelectorAll('.pnum')];
    if (!nums.length) { setTimeout(start, 200); return; }
    document.addEventListener('scroll', check, { capture: true, passive: true });
    window.addEventListener('scroll', check, { passive: true });
    check();
  };
  start();
})();

/* cases whose copy is taller than the pinned panel fall back to normal flow,
   so nothing is clipped at the panel edge. */
(function fitCases(){
  const run = () => {
    document.querySelectorAll('.case').forEach(c => {
      const pin = c.querySelector('.case-pin');
      const inn = c.querySelector('.case-inner');
      if (!pin || !inn) return;
      c.classList.remove('case-flow');
      const avail = pin.clientHeight;
      if (avail > 300 && inn.scrollHeight > avail - 4) c.classList.add('case-flow');
    });
  };
  ready(() => { run(); setTimeout(run, 500); window.addEventListener('resize', run); });
})();

/* slow parallax drift for background photos */
(function(){var ps=[].slice.call(document.querySelectorAll('.open-photo img,.who-photo img,.intro-photo img,.contact-photo img'));
 if(!ps.length||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
 var sc=document.querySelector('.scroller')||window;
 function f(){ps.forEach(function(i){var r=i.getBoundingClientRect(),c=(r.top+r.height/2-innerHeight/2)*-0.08;i.style.transform='translate3d(0,'+c.toFixed(1)+'px,0)'});requestAnimationFrame(f)}
 requestAnimationFrame(f)})();

/* hero: one sentence per scroll step (pinned sequence) */
ready(function(){
  var wrap=document.querySelector('.hero-wrap'); if(!wrap) return;
  if(reduce) return;
  var steps=[].slice.call(wrap.querySelectorAll('.oline,.open-lede'));
  wrap.classList.add('seq'); wrap.style.setProperty('--seq-n',steps.length);
  function upd(){
    var span=wrap.offsetHeight-viewH();
    var p=span>0?Math.min(1,Math.max(0,(scrollPos()-wrap.offsetTop)/span)):0;
    var ph=window.innerWidth<=1000;
    if(ph){
      var cur=Math.min(steps.length-1,Math.floor(p*(steps.length+0.4)));
      steps.forEach(function(el,i){el.classList.toggle('seq-on',i===cur)});
      return;
    }
    var k=Math.min(steps.length,Math.floor(p*(steps.length+0.5))+1);
    steps.forEach(function(el,i){el.classList.toggle('seq-on',i<k)});
  }
  window.addEventListener('scroll',upd,{passive:true}); document.addEventListener('scroll',upd,{passive:true,capture:true}); window.addEventListener('resize',upd); upd(); setInterval(upd,150);
});
(function whySeqBoot(){var t=setInterval(function(){if(document.querySelector('#who .who-cols p')){clearInterval(t);whySeq();}},200);
function whySeq(){
  var w=document.querySelector('#who'); if(!w) return;
  if(reduce) return;
  w.classList.add('seq','web');
  var cols=w.querySelector('.who-cols');
  var ps=[].slice.call(cols.querySelectorAll('p'));
  /* side (L/R/C), vertical position in %, entry offset (vw, vh) */
  var pos=[['L',22,-10,-3],['R',32,10,4],['L',42,-12,3],['R',54,12,-3],['L',68,-9,5],
    ['L',22,-10,-3],['R',31,11,4],['L',41,-12,3],['R',50,12,-3],['L',60,-10,4],['R',69,12,3],['L',79,-11,-4],
    ['L',26,-10,-3],['R',40,12,4],['L',58,-11,3],['C',86,0,7]];
  var pgOf=[0,0,0,0,0,1,1,1,1,1,1,1,2,2,2,2], pgs=[[0,5],[5,12],[12,16]];
  var NS='http://www.w3.org/2000/svg';
  var svg=document.createElementNS(NS,'svg'); svg.setAttribute('class','wtrail'); cols.appendChild(svg);
  var segs=[];
  ps.forEach(function(p,i){
    var d=pos[i]||[i%2?'R':'L',20+i*4,i%2?10:-10,0];
    p.classList.add('wp','w'+d[0]);
    p.style.top=d[1]+'%';
    p.style.setProperty('--ex',d[2]+'vw'); p.style.setProperty('--ey',d[3]+'vh');
    var dot=document.createElement('i'); dot.className='wdot'; p.appendChild(dot); p._dot=dot;
    if(i>0&&pgOf[i]===pgOf[i-1]){var path=document.createElementNS(NS,'path'); path.setAttribute('class','wseg'); path.setAttribute('pathLength','1'); svg.appendChild(path); segs[i]=path;}
  });
  var sig='';
  function layout(){
    var cr=cols.getBoundingClientRect(); var s2=Math.round(cr.width)+'x'+Math.round(cr.height); if(s2===sig) return; sig=s2;
    svg.setAttribute('width',cr.width); svg.setAttribute('height',cr.height); svg.setAttribute('viewBox','0 0 '+cr.width+' '+cr.height);
    var pts=ps.map(function(p){
      var fs=parseFloat(getComputedStyle(p).fontSize)||20, ty=p.offsetTop+fs*0.62-4+4.5, x;
      if(w.classList.contains('ph')&&!p.classList.contains('wC')) x=p.offsetLeft-22+4.5;
      else if(p.classList.contains('wL')) x=p.offsetLeft+p.offsetWidth+30-4.5;
      else if(p.classList.contains('wR')) x=p.offsetLeft-30+4.5;
      else { x=p.offsetLeft+p.offsetWidth/2; ty=p.offsetTop-26-4+4.5; }
      return [x,ty];
    });
    for(var i=1;i<ps.length;i++){
      if(!segs[i]) continue;
      var a=pts[i-1],b=pts[i],dx=b[0]-a[0];
      var c1=[a[0]+dx*0.55,a[1]], c2=[b[0]-dx*0.15,b[1]-Math.abs(b[1]-a[1])*0.6-30];
      if(ps[i].classList.contains('wC')){c1=[a[0]-30,a[1]+(b[1]-a[1])*0.7];c2=[b[0]+(a[0]-b[0])*0.4,b[1]-28];}
      segs[i].setAttribute('d','M'+a[0].toFixed(1)+' '+a[1].toFixed(1)+' C'+c1[0].toFixed(1)+' '+c1[1].toFixed(1)+' '+c2[0].toFixed(1)+' '+c2[1].toFixed(1)+' '+b[0].toFixed(1)+' '+b[1].toFixed(1));
    }
  }
  var ph=w.querySelector('.who-photo');
  var lastKey='';
  function upd(){
    var ph=window.innerWidth<=1000;
    if(w.classList.contains('ph')!==ph){w.classList.toggle('ph',ph);sig='';}
    var r0=w.getBoundingClientRect(), t0=inStage()?document.body.getBoundingClientRect().top:0, tot0=r0.height-viewH();
    var p0=tot0>0?Math.min(1,Math.max(0,-(r0.top-t0)/tot0)):0, pg0=Math.min(2,Math.floor(p0*3));
    var key=ph+'|'+pg0;
    if(key!==lastKey){lastKey=key;sig='';ps.forEach(function(el,i){el.classList.toggle('pgoff',ph&&pgOf[i]!==pg0)});}
    layout();
    var r=w.getBoundingClientRect(), vt=inStage()?document.body.getBoundingClientRect().top:0, rt=r.top-vt, vh=viewH(), total=r.height-vh;
    var p=total>0?Math.min(1,Math.max(0,-rt/total)):0;
    var pg=Math.min(2,Math.floor(p*3)), lp=p*3-pg, g=pgs[pg], n=g[1]-g[0];
    var frac=Math.min(1,lp/0.8), kl=rt>vh*0.6?0:Math.min(n,Math.floor(frac*(n+0.5))+1);
    ps.forEach(function(el,i){var on=pgOf[i]===pg&&(i-g[0])<kl;el.classList.toggle('sq-on',on);el.classList.toggle('sq-cur',on&&(i-g[0])===kl-1&&kl<n);if(segs[i])segs[i].classList.toggle('on',on&&pgOf[i]===pg)});
    w.classList.toggle('sq-end',kl>=n);
    if(ph) ph.style.setProperty('--zp',p.toFixed(3));
  }
  window.addEventListener('scroll',upd,{passive:true}); document.addEventListener('scroll',upd,{passive:true,capture:true}); window.addEventListener('resize',function(){sig='';upd()}); upd(); setInterval(upd,200);
}
})();
