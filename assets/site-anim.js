/* Pages du site (hors accueil, blog, analyses) — animations au défilement (04/12/2026).
   Même grammaire que l'accueil (assets/accueil-anim.js) : sobre, noir et or.
   N'écrit AUCUN texte et ne change aucune structure : ajoute des classes et des styles en ligne
   temporaires. S'appuie sur le GSAP + ScrollTrigger du site (module Astro au nom haché, posé dans
   data-gsap par tools/build-site-anim.py ; c'est la même instance que celle de Layout sur les pages
   Astro). Sur les pages sans script Astro, le module est importé après l'événement load.
   Rien ne s'active en « réduire les animations », ni si le module ne charge pas : les états cachés
   n'existent que sous html.gsa-on, posée une fois GSAP chargé.
   data-profil="legal" : fil or seulement, aucun mouvement de contenu. */
(() => {
  const reduit = matchMedia('(prefers-reduced-motion: reduce)');
  if (reduit.matches) return;
  const tag = document.querySelector('script[data-gsap][data-site-anim]');
  if (!tag) return;
  const legal = tag.dataset.profil === 'legal';

  const demarrer = async () => {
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
    const fx = [];
    const essai = (nom, f) => { try { if (f() !== false) fx.push(nom); } catch (e) { console.warn('site-anim:', nom, e); } };
    const vh = () => innerHeight || document.documentElement.clientHeight;
    // visible = déjà dans l'écran ou plus haut au chargement : on ne le cache pas (pas de clignotement)
    const dessous = el => el.getBoundingClientRect().top > vh() * 0.92;
    const rendu = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };

    /* États cachés : chaque élément caché est mémorisé avec ses styles en ligne d'origine
       (opacity, transform, clip-path) et reçoit la classe gsa-cache (utile à l'impression).
       rend() le remet EXACTEMENT comme la page l'avait écrit, sans effacer un style d'auteur
       (ex. opacity:.85 en ligne). */
    const memo = new Map();
    const cacher = els => els.forEach(e => {
      if (memo.has(e)) return;
      memo.set(e, { o: e.style.opacity, t: e.style.transform, c: e.style.clipPath, a: parseFloat(getComputedStyle(e).opacity) });
      e.classList.add('gsa-cache');
    });
    const rend = e => {
      const m = memo.get(e); if (!m) return;
      e.style.opacity = m.o; e.style.transform = m.t; e.style.clipPath = m.c;
      e.style.translate = ''; e.style.scale = ''; e.style.rotate = '';
      e.classList.remove('gsa-cache');
      if (!e.getAttribute('class')) e.removeAttribute('class');
      memo.delete(e);
    };
    const aCible = e => { const m = memo.get(e); return m && !isNaN(m.a) ? m.a : 1; };

    // Éléments que le site anime déjà (script Layout Astro, main.js, .reveal) : jamais deux fois.
    const PROPRE = '.reveal,.rv,.kin,.h2,.mcard,.solc,.count,.sec-head,.eyebrow,.lede,.hero,.ph-card,.mgrid,'
      + '[class*="gsr-"],[class*="pil-"],.ctaband,.cta,header,footer,nav,.nav,.mobile-menu,.disclaimer,.gsa-fil';
    const PROPRE_FIN = '.kin,.h2,.mcard,.solc,.count,.sec-head,.eyebrow,.lede,.hero,.ph-card,.mgrid,'
      + '[class*="gsr-"],[class*="pil-"],.ctaband,.cta,header,footer,nav,.nav,.mobile-menu,.disclaimer,.gsa-fil';
    const DEJA = '.reveal,.rv';
    const GROUPES = '.cards,.app-grid,.guides-grid,.blog-grid,.faq-list,.statrow,.steps-inline,.pricing';
    const GRILLES_FILET = '.cards,.statrow';   // grilles dont le fond fait le filet entre cartes : pas de décalage
    const BLOCS = 'p,ul,ol,blockquote,figure,h2,h3,table,.stat-card,.vigilance-box,.tableau-wrapper,.tbl-wrap,.twrap';

    /* 1 · Fil conducteur or à gauche (toutes les pages, y compris les pages légales) */
    essai('fil', () => {
      const fil = document.createElement('div');
      fil.className = 'gsa-fil'; fil.setAttribute('aria-hidden', 'true');
      fil.innerHTML = '<i></i>';
      document.body.appendChild(fil);
      mm.add('(min-width: 768px)', () => {
        gsap.to(fil.firstChild, {
          scaleY: 1, ease: 'none',
          scrollTrigger: { trigger: document.documentElement, start: 'top top', end: 'bottom bottom', scrub: .3 }
        });
      });
    });

    if (!legal) {
      /* 2 · En-tête : le fond (aurore) recule et s'estompe quand on descend */
      essai('hero-fond', () => {
        const hb = $('.hero .hero-bg'), au = $('.hero .aurora');
        const bg = hb || au;
        if (!bg) return false;
        const lire = parseFloat(getComputedStyle(bg).opacity);
        const o = isNaN(lire) ? 1 : lire;
        const poser = () => gsap.fromTo(bg, { scale: 1, opacity: o }, {
          scale: 1.14, opacity: o * .25, ease: 'none', immediateRender: false,
          scrollTrigger: { trigger: bg.closest('.hero'), start: 'top top', end: 'bottom top', scrub: .5 }
        });
        // l'aurore floue (filter: blur) coûte cher à repeindre : écrans larges seulement
        if (hb) poser(); else mm.add('(min-width: 768px)', poser);
      });

      /* 3 · Groupes (cartes, FAQ, tarifs…) : arrivée échelonnée.
         Si le groupe est déjà animé en bloc par le site (.rv / .reveal), seuls les enfants bougent,
         sans cacher le texte ; ceux qui ont déjà leur propre animation sont laissés. */
      essai('groupes', () => {
        let n = 0;
        $$(GROUPES).forEach(g => {
          if (g.closest(PROPRE_FIN) || !rendu(g)) return;
          const enBloc = !!g.closest(DEJA);
          const kids = Array.from(g.children).filter(k => !k.matches(DEJA) && !k.closest(PROPRE_FIN) && rendu(k));
          if (!kids.length || !dessous(g)) return;
          const filet = g.matches(GRILLES_FILET);
          cacher(kids);
          const depart = enBloc ? (filet ? { opacity: .3 } : { y: 30 }) : { opacity: 0, y: filet ? 0 : 40 };
          const fin = { y: 0, duration: .85, ease: 'power3.out', stagger: .11,
            onComplete: () => kids.forEach(rend) };
          gsap.fromTo(kids, depart, {
            ...fin, opacity: (i, el) => aCible(el),
            scrollTrigger: { trigger: g, start: 'top 86%', once: true }
          });
          n++;
        });
        return n > 0;
      });

      /* 4 · Étapes : les cartes de méthode s'allument en entrant (bordure or) — l'apparition
         d'origine (script Layout) n'est pas touchée */
      essai('etapes', () => {
        const cartes = $$('.mgrid .mcard');
        if (!cartes.length) return false;
        cartes.forEach(c => {
          c.classList.add('gsa-step');
          ScrollTrigger.create({
            trigger: c, start: 'top 70%', end: 'bottom top',
            onEnter: () => c.classList.add('gsa-lit'), onLeaveBack: () => c.classList.remove('gsa-lit')
          });
        });
      });

      /* 5 · Colonnes (.split) : elles se rejoignent en glissant de chaque côté (écrans larges) */
      essai('colonnes', () => {
        const splits = $$('.split').filter(s => !s.closest(PROPRE_FIN) && s.children.length === 2 && rendu(s) && dessous(s));
        if (!splits.length) return false;
        mm.add('(min-width: 821px)', () => {
          splits.forEach(s => {
            const sec = s.closest('section') || s.parentElement; if (sec) sec.classList.add('gsa-clip');
            const cols = Array.from(s.children);
            cacher(cols);
            cols.forEach((c, i) => gsap.fromTo(c, { x: i ? 46 : -46 }, {
              x: 0, duration: 1, ease: 'power3.out', onComplete: () => rend(c),
              scrollTrigger: { trigger: s, start: 'top 84%', once: true }
            }));
          });
        });
      });

      /* 6 · Titres de section sans animation propre : filet or qui se trace sous le titre */
      essai('filets-h2', () => {
        let n = 0;
        $$('section:not(.hero) h2').forEach(h => {
          if (h.closest('.kin,.sec-head,.ctaband,.cta,header,footer,.hero') || h.classList.contains('h2')) return;
          if (!rendu(h) || getComputedStyle(h).textAlign === 'center') return;
          h.classList.add('gsa-h2');
          gsap.fromTo(h, { '--gsa-l': 0 }, {
            '--gsa-l': 1, duration: .9, ease: 'power3.out',
            scrollTrigger: { trigger: h, start: 'top 86%', once: true }
          });
          n++;
        });
        return n > 0;
      });

      /* 7 · Texte courant, tableaux, encadrés : apparition douce (une seule fois), par lots */
      essai('blocs', () => {
        const tous = $$('section:not(.hero) ' + BLOCS.split(',').join(',section:not(.hero) '));
        const cibles = tous.filter(el => {
          if (el.closest(PROPRE) || el.closest(GROUPES) || el.closest('details')) return false;
          const parent = el.parentElement && el.parentElement.closest(BLOCS);
          if (parent) return false;                 // bloc imbriqué : le parent s'en charge
          if (el.tagName === 'TABLE' && el.closest('.tableau-wrapper,.tbl-wrap,.twrap')) return false;
          if (el.tagName === 'FIGURE' && el.querySelector('img')) return false;   // l'image se dévoile (étape 8)
          return rendu(el) && dessous(el);
        });
        if (!cibles.length) return false;
        cacher(cibles);
        gsap.set(cibles, { opacity: 0, y: 22 });
        ScrollTrigger.batch(cibles, {
          start: 'top 92%', once: true, batchMax: 5, interval: .08,
          onEnter: lot => gsap.to(lot, {
            opacity: (i, el) => aCible(el), y: 0, duration: .8, ease: 'power3.out', stagger: .08,
            onComplete: () => lot.forEach(rend)
          })
        });
      });

      /* 8 · Images : elles se dévoilent de haut en bas (le rayon d'angle d'origine est conservé) */
      essai('images', () => {
        const imgs = $$('section:not(.hero) img').filter(im =>
          !im.closest(PROPRE) && !im.closest(DEJA) && !im.classList.contains('logo-img')
          && rendu(im) && im.getBoundingClientRect().width >= 200 && dessous(im));
        if (!imgs.length) return false;
        cacher(imgs);
        imgs.forEach(im => {
          const r = getComputedStyle(im).borderTopLeftRadius || '0px';
          gsap.fromTo(im, { clipPath: `inset(0 0 100% 0 round ${r})` }, {
            clipPath: `inset(0 0 0% 0 round ${r})`, duration: 1.1, ease: 'power3.inOut', onComplete: () => rend(im),
            scrollTrigger: { trigger: im, start: 'top 88%', once: true }
          });
        });
      });
    }

    document.documentElement.dataset.gsaFx = fx.join(',');

    /* Filet de sécurité : un élément resté caché alors qu'il est à l'écran depuis plus de 2,5 s
       (déclencheur manqué après un décalage de mise en page, page rouverte déjà défilée, onglet en
       arrière-plan) est remis tel que la page l'écrit ; un élément resté caché ALORS QU'IL EST
       DÉJÀ AU-DESSUS de l'écran l'est tout de suite. Le texte ne peut pas rester invisible. */
    const revele = e => { gsap.killTweensOf(e); rend(e); };
    if (memo.size && 'IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => es.forEach(en => {
        const el = en.target;
        if (en.isIntersecting) {
          io.unobserve(el);
          // 2,5 s plus tard : resté caché et sans animation en cours -> remis ; si l'animation traîne
          // (machine très chargée, rendu au ralenti), elle est terminée de force 4 s après
          setTimeout(() => {
            if (!memo.has(el)) return;
            if (!gsap.isTweening(el)) revele(el);
            else setTimeout(() => { if (memo.has(el)) revele(el); }, 4000);
          }, 2500);
        } else if (en.boundingClientRect.bottom < 0) {
          // déjà dépassé : on le montre tout de suite, sauf s'il partage son tween avec des voisins
          // encore à venir (groupe) : le déclencheur s'en charge
          if (gsap.getTweensOf(el).every(t => t.targets().length === 1)) { io.unobserve(el); revele(el); }
        }
      }), { rootMargin: '0px 0px -6% 0px' });
      Array.from(memo.keys()).forEach(e => io.observe(e));
    }

    /* Recalcul dans l'ordre de la page, une fois fontes et images connues, puis à chaque
       changement de hauteur de la page (image tardive, texte qui se reflue) ; l'ouverture d'un
       <details> (FAQ) ne compte pas. */
    const recalc = () => { ScrollTrigger.sort(); ScrollTrigger.refresh(); };
    recalc();
    document.fonts && document.fonts.ready.then(recalc);
    if ('ResizeObserver' in window) {
      let t = 0, h = document.body.offsetHeight, calme = 0;
      document.addEventListener('toggle', () => { calme = Date.now() + 800; h = -1; }, true);
      new ResizeObserver(() => {
        if (Date.now() < calme) { h = document.body.offsetHeight; return; }
        if (Math.abs(document.body.offsetHeight - h) < 2) return;
        h = document.body.offsetHeight; clearTimeout(t); t = setTimeout(() => ScrollTrigger.refresh(), 250);
      }).observe(document.body);
    }

    /* Si l'utilisateur active « réduire les animations » en cours de visite : tout est remis à plat */
    reduit.addEventListener && reduit.addEventListener('change', e => {
      if (!e.matches) return;
      Array.from(memo.keys()).forEach(revele);
      document.documentElement.classList.remove('gsa-on');
    });
  };

  if (document.readyState === 'complete') demarrer();
  else addEventListener('load', demarrer, { once: true });
})();
