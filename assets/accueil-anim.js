/* Accueil — animations au défilement (04/12/2026).
   S'appuie sur le GSAP + ScrollTrigger déjà chargés par la page (même module, même instance :
   l'adresse du module est posée dans data-gsap par tools/build-accueil-anim.py, car son nom
   change à chaque build Astro). Ne réécrit aucun contenu : ajoute des effets et des classes.
   Rien ne se passe si l'utilisateur a demandé à réduire les animations. */
(async () => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const tag = document.querySelector('script[data-gsap]');
  if (!tag) return;
  let gsap, ScrollTrigger;
  try {
    const m = await import(tag.dataset.gsap);
    gsap = m.n; ScrollTrigger = m.t;
    if (!gsap || !ScrollTrigger) return;
  } catch (e) { return; }
  gsap.registerPlugin(ScrollTrigger);
  document.documentElement.classList.add('gsa-on');

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const mm = gsap.matchMedia();

  /* 1 · Fil conducteur or le long de la page */
  const fil = document.createElement('div');
  fil.className = 'gsa-fil'; fil.setAttribute('aria-hidden', 'true');
  fil.innerHTML = '<i></i>';
  document.body.appendChild(fil);
  gsap.to(fil.firstChild, {
    scaleY: 1, ease: 'none',
    scrollTrigger: { trigger: document.documentElement, start: 'top top', end: 'bottom bottom', scrub: .3 }
  });

  /* 2 · Hero : l'aurore dorée recule et s'estompe quand on descend */
  const bg = $('.hero .hero-bg');
  if (bg) gsap.fromTo(bg, { scale: 1, opacity: .78 }, {
    scale: 1.14, opacity: .18, ease: 'none',
    scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: .5 }
  });

  /* 3 · Vidéo : elle grandit en arrivant au centre de l'écran */
  const frame = $('#presentation .gs-video__frame');
  if (frame) {
    mm.add('(min-width: 900px)', () => {
      gsap.fromTo(frame, { scale: .84, borderRadius: 22 }, {
        // jamais plus large que l'écran moins une marge de 24 px de chaque côté
        scale: () => Math.min(1.1, (document.documentElement.clientWidth - 48) / frame.offsetWidth), borderRadius: 8, ease: 'none',
        scrollTrigger: { trigger: frame, start: 'top bottom', end: 'center center', scrub: .6, invalidateOnRefresh: true }
      });
    });
    mm.add('(max-width: 899px)', () => {
      gsap.fromTo(frame, { scale: .92, opacity: .4 }, {
        scale: 1, opacity: 1, ease: 'none',
        scrollTrigger: { trigger: frame, start: 'top bottom', end: 'center 60%', scrub: .5 }
      });
    });
  }

  /* 4 · Cartes : arrivée échelonnée (constat, confiance), colonnes qui se rejoignent, FAQ */
  $$('.cards').forEach(g => {
    gsap.from($$('.card', g), {
      opacity: 0, y: 46, duration: .9, ease: 'power3.out', stagger: .13,
      scrollTrigger: { trigger: g, start: 'top 84%', toggleActions: 'play none none reverse' }
    });
  });
  mm.add('(min-width: 821px)', () => {
    const cols = $$('#autonomie .compare .col');
    if (cols.length === 2) {
      gsap.from(cols[0], { x: -50, duration: 1, ease: 'power3.out',
        scrollTrigger: { trigger: '#autonomie .compare', start: 'top 82%', toggleActions: 'play none none reverse' } });
      gsap.from(cols[1], { x: 50, duration: 1, ease: 'power3.out',
        scrollTrigger: { trigger: '#autonomie .compare', start: 'top 82%', toggleActions: 'play none none reverse' } });
    }
  });
  const faq = $('#faq .faq-list');
  if (faq) gsap.from($$('details', faq), {
    opacity: 0, y: 22, duration: .7, ease: 'power2.out', stagger: .08,
    scrollTrigger: { trigger: faq, start: 'top 85%', toggleActions: 'play none none reverse' }
  });

  /* 5 · Citation : les mots s'éclairent au fil du défilement (texte inchangé) */
  const quote = $('.vision .quote');
  if (quote && !quote.querySelector('.gsa-mot')) {
    const txt = quote.textContent;
    quote.setAttribute('aria-label', txt.trim());
    quote.innerHTML = txt.split(/(\s+)/).map(w => /^\s+$/.test(w) || !w ? w
      : '<span class="gsa-mot" aria-hidden="true">' + w.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</span>').join('');
    gsap.to($$('.gsa-mot', quote), {
      opacity: 1, ease: 'none', stagger: .5,
      scrollTrigger: { trigger: '.vision', start: 'top 70%', end: 'center 40%', scrub: .4 }
    });
  }

  /* 6 · Méthode : la section se fige, les 5 étapes s'allument une à une */
  const grid = $('#methode .mgrid');
  const steps = grid ? $$('.mcard', grid) : [];
  if (steps.length) {
    steps.forEach(s => s.classList.add('gsa-step'));
    // L'apparition d'origine des cartes (script Astro) ne se déclenche plus quand la section
    // est figée : on la remplace par la nôtre, déclenchée par la grille elle-même.
    gsap.getTweensOf(steps).forEach(t => { if (t.scrollTrigger) t.scrollTrigger.kill(); t.kill(); });
    gsap.set(steps, { clearProps: 'opacity,transform,translate,scale,rotate' });
    gsap.from(steps, {
      opacity: 0, y: 36, duration: .8, ease: 'power3.out', stagger: .08, immediateRender: false, clearProps: 'opacity,transform',
      scrollTrigger: { trigger: grid, start: 'top 92%', toggleActions: 'play none none none' }
    });
    const allume = n => steps.forEach((s, i) => s.classList.toggle('gsa-lit', i < n));
    mm.add('(min-width: 1180px) and (min-height: 700px)', () => {
      grid.classList.add('gsa-seq');
      const st = ScrollTrigger.create({
        trigger: grid, start: 'bottom 94%', end: () => '+=' + (innerHeight * 1.1),
        pin: '#methode', invalidateOnRefresh: true, anticipatePin: 1, refreshPriority: 1,
        onUpdate: self => allume(Math.min(steps.length, Math.floor(self.progress * (steps.length + .6)))),
        onLeave: () => allume(steps.length)
      });
      return () => { grid.classList.remove('gsa-seq'); allume(0); st.kill(); };
    });
    mm.add('(max-width: 1179px), (max-height: 699px)', () => {
      const sts = steps.map(s => ScrollTrigger.create({
        trigger: s, start: 'top 62%', end: 'bottom top',
        onEnter: () => s.classList.add('gsa-lit'), onLeaveBack: () => s.classList.remove('gsa-lit')
      }));
      return () => sts.forEach(t => t.kill());
    });
  }

  /* 7 · Preuve : barres qui montent et courbe qui se trace au fil du défilement */
  const card = $('#preuve .ph-card');
  if (card) {
    const line = $('.ph-line', card), bars = $$('.ph-bar', card), dots = $$('.ph-dot', card);
    const tl = gsap.timeline({
      scrollTrigger: { trigger: card, start: 'top 78%', end: 'bottom 55%', scrub: .6 }
    });
    if (bars.length) bars.forEach((r, i) => tl.from(r, {
      scaleY: 0, ease: 'none', duration: .4,
      transformOrigin: r.classList.contains('ph-bar-neg') ? '50% 0%' : '50% 100%'
    }, i * .04));
    if (line) {
      const L = line.getTotalLength ? Math.ceil(line.getTotalLength()) + 2 : 2600;
      gsap.set(line, { strokeDasharray: L, strokeDashoffset: L });
      tl.to(line, { strokeDashoffset: 0, ease: 'none', duration: 1.4 }, .15);
    }
    if (dots.length) tl.to(dots, { opacity: 1, ease: 'none', stagger: 1.2 / dots.length, duration: .05 }, .2);
  }

  /* Les épinglages (méthode, galerie) doivent être recalculés dans l'ordre de la page */
  const recalc = () => { ScrollTrigger.sort(); ScrollTrigger.refresh(); };
  if (document.readyState === 'complete') recalc(); else addEventListener('load', recalc, { once: true });
  document.fonts && document.fonts.ready.then(recalc);
})();
