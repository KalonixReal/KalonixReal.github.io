/* Verifier Lab. No third-party runtime, analytics, or outbound requests. */
(() => {
  'use strict';
  const root = document.documentElement;
  const banner = document.querySelector('#cookie-preferences');
  const status = document.querySelector('#preference-status');
  const openButtons = [...document.querySelectorAll('.cookie-trigger')];
  const key = 'vl_motion_v1';
  const refusal = 'verifierlab:motion-declined';
  const path = '/VerifierLab/';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  function saved() {
    try {
      const value = document.cookie.split(';').map(v => v.trim()).find(v => v.startsWith(key + '='));
      const result = value ? value.slice(key.length + 1) : '';
      // Old motion cookies were set only after consent. Read without extending expiry.
      return ['accepted','system','reduced'].includes(result) ? result : '';
    } catch { return ''; }
  }
  function tabDeclined() {
    try { return sessionStorage.getItem(refusal) === '1'; } catch { return false; }
  }
  function setRefusal(yes) {
    try { if (yes) sessionStorage.setItem(refusal, '1'); else sessionStorage.removeItem(refusal); } catch { /* storage is optional */ }
  }
  function write(value, age) {
    try {
      document.cookie = key+'='+value+'; Max-Age='+age+'; Path='+path+'; SameSite=Lax'+(location.protocol==='https:'?'; Secure':'');
    } catch { /* browsing remains available when cookies are blocked */ }
  }

  // Native same-origin page turns. No links are intercepted, no history is rewritten,
  // and no browsing state is put in storage. Other engines simply follow the link.
  const routeStyle = 'onpagereveal' in window && window.navigation && window.CSS &&
    CSS.supports('view-transition-name: vl-project-art') ? document.createElement('style') : null;
  if(routeStyle) routeStyle.textContent='@view-transition { navigation: auto; }';
  let namedArt=null,turnSerial=0;
  function clearNamedArt(){
    if(namedArt){namedArt.style.removeProperty('view-transition-name');namedArt=null;}
  }
  function siteRoute(href){
    if(!href) return null;
    try {
      const u=new URL(href,location.href);
      if(u.origin!==location.origin || !u.pathname.startsWith(path)) return null;
      const tail=u.pathname.slice(path.length);
      if(!tail) return {home:true,slug:''};
      const m=/^projects\/([a-z0-9-]+)\/$/.exec(tail);
      return m?{home:false,slug:m[1]}:null;
    } catch{return null;}
  }
  function routeTurn(e, arriving){
    const vt=e.viewTransition,serial=++turnSerial;
    clearNamedArt();
    if(!vt) return;
    const act=arriving?window.navigation.activation:e.activation;
    const here=siteRoute(location.href), other=siteRoute(arriving?act?.from?.url:act?.entry?.url);
    if(root.dataset.animations!=='on'||!here||!other||!routeStyle?.isConnected){
      vt.skipTransition();return;
    }
    if(arriving) root.dataset.routeArrival='true';
    if(here.home!==other.home){
      const plate=here.home ? document.querySelector('.project-card[href="'+path+'projects/'+other.slug+'/"] .card-image') : document.querySelector('.detail-art');
      if(plate){
        const r=plate.getBoundingClientRect(),visible=Math.max(0,Math.min(innerHeight,r.bottom)-Math.max(0,r.top));
        // Do not fly an artwork across the screen when its source card is offscreen.
        if(visible>=Math.min(96,r.height*.23)){
          plate.style.viewTransitionName='vl-project-art';namedArt=plate;
        }
      }
    }
    const feature=namedArt;
    vt.finished.catch(()=>{}).then(()=>{if(serial===turnSerial && namedArt===feature) clearNamedArt();});
  }
  if(routeStyle){
    window.addEventListener('pageswap',e=>routeTurn(e,false));
    window.addEventListener('pagereveal',e=>routeTurn(e,true));
  }

  let current = saved();
  function apply() {
    // Follow the device; a previously saved reduced-motion choice remains a floor.
    root.dataset.motion = current==='reduced' ? 'reduced' : 'system';
    const allow=current!=='reduced'&&!reduced.matches;
    root.dataset.animations=allow?'on':'off';
    if(routeStyle){
      if(allow&&!routeStyle.isConnected) document.head.append(routeStyle);
      else if(!allow&&routeStyle.isConnected)routeStyle.remove();
    }
    root.dispatchEvent(new Event('vl-motion-change'));
  }
  apply();
  if (reduced.addEventListener) reduced.addEventListener('change',apply);
  else if (reduced.addListener) reduced.addListener(apply);

  if (banner && status) {
    let opener = null;
    const adjust = () => {
      if(!banner.hidden) root.style.setProperty('--consent-space', Math.ceil(banner.getBoundingClientRect().height+18)+'px');
    };
    const toggle = (show, trigger) => {
      banner.hidden = !show;
      root.classList.toggle('consent-open', show);
      openButtons.forEach(b => { b.hidden = false; b.setAttribute('aria-expanded', String(show)); });
      if (show) {
        opener = trigger || null;
        banner.classList.add('consent-arrival'); adjust();
        if (trigger) {
          const title=banner.querySelector('h2');
          title.focus({preventScroll:true});
          if (getComputedStyle(banner).position !== 'fixed') banner.scrollIntoView({block:'center',behavior:'instant'});
        }
      } else {
        banner.classList.remove('consent-arrival'); root.style.removeProperty('--consent-space');
        if (opener) opener.focus({preventScroll:true}); opener=null;
      }
    };
    openButtons.forEach(b=>b.addEventListener('click',()=>{
      if (!banner.hidden && opener===b) { toggle(false); return; }
      toggle(true,b);
    }));
    banner.addEventListener('click', e=>{
      const button = e.target.closest('[data-consent]');
      if(!button) return;
      if(button.dataset.consent==='yes') {
        current=current==='reduced'?'reduced':'accepted';
        write(current, 180*24*60*60); setRefusal(false); apply();
        status.textContent=saved()===current ? 'Cookie choice saved for six months.' : 'Notice dismissed on this page. Your browser did not save a cookie.';
      } else {
        write('',0); current=''; setRefusal(true); apply();
        status.textContent='Optional cookie declined. Notice dismissed for this tab.';
      }
      toggle(false);
    });
    banner.addEventListener('keydown', e=>{
      if(e.key!=='Escape') return;
      // Closing is not consent. Remember the dismissal for this tab only.
      if(!saved()) setRefusal(true);
      toggle(false);
    });
    if ('ResizeObserver' in window) new ResizeObserver(adjust).observe(banner);
    else window.addEventListener('resize',adjust);
    toggle(!saved()&&!tabDeclined());
  }

  document.querySelectorAll('.style-switcher').forEach(box=>{
    const list=box.querySelector('.style-tabs');
    const tabs=[...list.querySelectorAll('button')], panels=[...box.querySelectorAll('.style-panel')];
    if(!tabs.length || tabs.length!==panels.length) return;
    let chosen=0;
    function mark(){
      if(list.hidden) return;
      const tab=tabs[chosen];
      list.style.setProperty('--tab-x',(tab.offsetLeft+5)+'px');
      list.style.setProperty('--tab-y',(tab.offsetTop+tab.offsetHeight+2)+'px');
      list.style.setProperty('--tab-w',Math.max(1,tab.offsetWidth-10)+'px');
      list.dataset.marked='true';
    }
    function select(i, focus=false) {
      const changed=chosen!==i;
      box.style.setProperty('--policy-step',(i<chosen?-11:11)+'px');chosen=i;
      tabs.forEach((tab,k)=>{
        tab.setAttribute('aria-selected',String(k===i));tab.tabIndex=k===i?0:-1;
        panels[k].hidden=k!==i; panels[k].classList.toggle('is-fresh',k===i&&focus&&changed);
      });
      mark();if(focus) tabs[i].focus();
    }
    list.setAttribute('role','tablist');
    tabs.forEach((tab,i)=>{
      tab.setAttribute('role','tab');tab.setAttribute('aria-controls',panels[i].id);
      panels[i].setAttribute('role','tabpanel');panels[i].setAttribute('aria-labelledby',tab.id);
      panels[i].tabIndex=0;
      tab.addEventListener('click',()=>select(i,true));
      tab.addEventListener('keydown',e=>{
        const last=tabs.length-1;
        const next={ArrowLeft:(i+last)%tabs.length,ArrowRight:(i+1)%tabs.length,Home:0,End:last}[e.key];
        if(next===undefined) return;
        e.preventDefault(); select(next,true);
      });
    });
    list.hidden=false;select(0);
    if('ResizeObserver' in window){const sizes=new ResizeObserver(mark);sizes.observe(list);tabs.forEach(t=>sizes.observe(t));}
    else window.addEventListener('resize',mark);
    if(document.fonts)document.fonts.ready.then(mark);
  });
  // Give project images one short entrance the first time they enter the viewport.
  // The full page is visible immediately, including without IntersectionObserver.
  if('IntersectionObserver' in window) {
    const io=new IntersectionObserver(entries=>entries.forEach(e=>{
      if(!e.isIntersecting) return;
      io.unobserve(e.target);if(root.dataset.animations==='on') e.target.classList.add('soft-arrival');
    }),{threshold:.12});
    document.querySelectorAll('.project-card,.about-grid section').forEach(node=>io.observe(node));
  }

  // Sticky is CSS. Only the in-view desktop article uses a passive, one-frame scroll
  // sample for its rule. The rail cannot trap content when browser zoom makes it tall.
  const reading=document.querySelector('.detail .reading'),rail=document.querySelector('.detail .resources');
  if(reading && rail){
    const wide=window.matchMedia('(min-width:901px) and (min-height:520px)');
    let frame=0,active=false,inView=!('IntersectionObserver' in window),last=-1;
    const paint=()=>{
      frame=0;if(!active) return;
      const r=reading.getBoundingClientRect();
      const part=Math.max(0,Math.min(1000,Math.round((innerHeight*.32-r.top)/Math.max(1,r.height)*1000)));
      if(last!==part){rail.style.setProperty('--read-progress',String(part/1000));last=part;}
    };
    const queue=()=>{if(!frame) frame=requestAnimationFrame(paint);};
    function sync(){
      const margin=Math.min(52,Math.max(20,innerHeight*.05));
      rail.toggleAttribute('data-too-tall',wide.matches && rail.offsetHeight+margin+24>innerHeight);
      const need=wide.matches && !rail.hasAttribute('data-too-tall') && inView && root.dataset.animations==='on';
      if(active!==need){
        active=need;
        if(active) window.addEventListener('scroll',queue,{passive:true});
        else{window.removeEventListener('scroll',queue);if(frame) cancelAnimationFrame(frame);frame=0;}
      }
      if(active) queue();
    }
    if('IntersectionObserver' in window){
      const io=new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;sync();},{rootMargin:'80px 0px'});
      io.observe(reading);
    }
    if('ResizeObserver'in window){const sizes=new ResizeObserver(sync);sizes.observe(reading);sizes.observe(rail);}
    window.addEventListener('resize',sync);
    if(wide.addEventListener)wide.addEventListener('change',sync);
    root.addEventListener('vl-motion-change',sync);sync();
  }

})();
