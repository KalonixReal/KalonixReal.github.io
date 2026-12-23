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
  let current = saved();
  function apply() {
    // Follow the device; a previously saved reduced-motion choice remains a floor.
    root.dataset.motion = current==='reduced' ? 'reduced' : 'system';
    root.dataset.animations = (current==='reduced'||reduced.matches) ? 'off' : 'on';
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
    function select(i, focus=false) {
      tabs.forEach((tab,k)=>{
        tab.setAttribute('aria-selected',String(k===i));tab.tabIndex=k===i?0:-1;
        panels[k].hidden=k!==i; panels[k].classList.toggle('is-fresh',k===i&&focus);
      });
      if(focus) tabs[i].focus();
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
    select(0);list.hidden=false;
  });
  // Give project images one short entrance the first time they enter the viewport.
  // The full page is visible immediately, including without IntersectionObserver.
  if('IntersectionObserver' in window) {
    const io=new IntersectionObserver(entries=>entries.forEach(e=>{
      if(!e.isIntersecting) return;
      io.unobserve(e.target);if(root.dataset.animations==='on') e.target.classList.add('soft-arrival');
    }),{threshold:.12});
    document.querySelectorAll('.card-image,.about-grid section').forEach(node=>io.observe(node));
  }
})();
