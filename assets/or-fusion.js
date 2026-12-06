/*! or-fusion pour gold-strategies.com : fond « or en fusion » du héros (remplace GoldAurora / React Bits, 06/12/2026).
 *  Source : bibliothèque d'effets maison, /root/claude-projets/outils-demos/bibliotheque-effets
 *  (socle/fx-core.js + effets/fonds/or-fusion/vanilla). Ne pas modifier ici : modifier la bibliothèque, recopier,
 *  puis changer VERSION dans tools/build-or-fusion.py (cache 7 j). Licence : maison. */
(function (d) {
  if (d.getElementById('or-fusion-css')) return;
  var s = d.createElement('style'); s.id = 'or-fusion-css';
  s.textContent = ".fx-or-fusion{position:absolute;inset:0;width:100%;height:100%;display:block;z-index:0;pointer-events:none;opacity:var(--fx-intensite,1);background:var(--fx-fond,#0b0906)}\n.fx-or-fusion.fx-repli{background:\n  conic-gradient(from 160deg at 50% -15%,transparent 0deg,color-mix(in srgb,var(--fx-c3) 30%,transparent) 20deg,transparent 40deg),\n  radial-gradient(ellipse at 40% 60%,color-mix(in srgb,var(--fx-c2) 40%,transparent),transparent 60%),\n  linear-gradient(135deg,color-mix(in srgb,var(--fx-c1) 45%,#000),#000)}";
  d.head.appendChild(s);
})(document);
/*! Bibliothèque d'effets : fx-core.js (code maison, sans dépendance).
 * Chaque effet s'enregistre par FX.definir('nom', function(el, options){ ... return { detruire(){} } })
 * et s'applique à tout élément <… data-fx="nom" data-fx-option="valeur">.
 * Fournit : mouvement réduit, pause hors écran, boucle rAF économe, canvas net (dpr), lecture des couleurs. */
(function (w, d) {
  'use strict';
  var FX = w.FX = w.FX || {};
  if (FX.version) return;
  FX.version = '1.0.0';
  FX.effets = FX.effets || {};

  var mq = w.matchMedia ? w.matchMedia('(prefers-reduced-motion: reduce)') : null;
  /** true si l'utilisateur demande moins de mouvement (ou ?reduit=1 pour les essais). */
  FX.reduit = function () {
    return /[?&]reduit=1\b/.test(w.location.search) || !!(mq && mq.matches);
  };
  function marquer() { d.documentElement.classList.toggle('fx-reduit', FX.reduit()); }
  marquer();
  if (mq && mq.addEventListener) mq.addEventListener('change', marquer);

  /** Options : data-fx-vitesse="2" -> {vitesse:2}. Nombres et booléens convertis. */
  FX.options = function (el) {
    var o = {};
    for (var i = 0; i < el.attributes.length; i++) {
      var a = el.attributes[i];
      if (a.name.indexOf('data-fx-') !== 0) continue;
      var k = a.name.slice(8).replace(/-([a-z])/g, function (_, c) { return c.toUpperCase(); });
      var v = a.value;
      o[k] = v === 'true' ? true : v === 'false' ? false : (v !== '' && !isNaN(v) ? +v : v);
    }
    return o;
  };

  /** Valeur d'une variable CSS sur l'élément (ex. FX.css(el,'--fx-c1','#fff')). */
  FX.css = function (el, nom, defaut) {
    var v = getComputedStyle(el).getPropertyValue(nom).trim();
    return v || defaut;
  };
  FX.couleurs = function (el) {
    return [FX.css(el, '--fx-c1', '#f4c156'), FX.css(el, '--fx-c2', '#e0567a'), FX.css(el, '--fx-c3', '#5b7cfa')];
  };
  FX.vitesse = function (el) { return parseFloat(FX.css(el, '--fx-vitesse', '1')) || 1; };
  /** Couleur CSS quelconque -> [r,g,b] (0..255), via un canvas 1x1. */
  var cvx;
  FX.rgb = function (couleur) {
    cvx = cvx || d.createElement('canvas').getContext('2d', { willReadFrequently: true });
    cvx.fillStyle = '#000'; cvx.fillStyle = couleur; cvx.fillRect(0, 0, 1, 1);
    var p = cvx.getImageData(0, 0, 1, 1).data; return [p[0], p[1], p[2]];
  };

  /** Observe la visibilité : cb(true|false). Retourne une fonction d'arrêt. */
  FX.visible = function (el, cb, marge) {
    if (!('IntersectionObserver' in w)) { cb(true); return function () {}; }
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { cb(e.isIntersecting, e); }); },
      { rootMargin: marge || '0px' });
    io.observe(el);
    return function () { io.disconnect(); };
  };
  /** Appelle cb une seule fois quand el entre à l'écran (seuil en fraction de hauteur). */
  FX.unefois = function (el, cb, seuil) {
    if (!('IntersectionObserver' in w)) { cb(); return function () {}; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { io.disconnect(); cb(); } });
    }, { threshold: seuil == null ? 0.25 : seuil });
    io.observe(el);
    return function () { io.disconnect(); };
  };

  /** Boucle rAF qui ne tourne que si el est visible ET l'onglet actif ET pas de mouvement réduit.
   *  frame(t, dt) : t en secondes depuis le départ (temps actif seulement), dt en secondes.
   *  En mouvement réduit : frame(0, 0) est appelé une fois (image fixe). */
  FX.boucle = function (el, frame) {
    var vis = false, id = 0, last = 0, t = 0, arrete = false;
    function pas(now) {
      id = 0;
      var dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now; t += dt;
      frame(t, dt);
      planifier();
    }
    function planifier() {
      if (!id && !arrete && vis && !d.hidden && !FX.reduit()) id = w.requestAnimationFrame(pas);
    }
    function stop() { if (id) w.cancelAnimationFrame(id); id = 0; last = 0; }
    var off = FX.visible(el, function (v) { vis = v; if (v) planifier(); else stop(); }, '100px');
    function onVis() { if (d.hidden) stop(); else planifier(); }
    d.addEventListener('visibilitychange', onVis);
    if (FX.reduit()) frame(0, 0);
    return {
      detruire: function () { arrete = true; stop(); off(); d.removeEventListener('visibilitychange', onVis); },
      temps: function () { return t; }
    };
  };

  /** Canvas net : taille = boîte CSS x devicePixelRatio (plafonné). onResize(largeur, hauteur, dpr) en px CSS. */
  FX.canvas = function (canvas, onResize, dprMax) {
    var dpr = 1;
    function maj() {
      var r = canvas.getBoundingClientRect();
      dpr = Math.min(w.devicePixelRatio || 1, dprMax || 2);
      var W = Math.max(1, Math.round(r.width * dpr)), H = Math.max(1, Math.round(r.height * dpr));
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      if (onResize) onResize(r.width, r.height, dpr);
    }
    var ro = 'ResizeObserver' in w ? new ResizeObserver(maj) : null;
    if (ro) ro.observe(canvas); else w.addEventListener('resize', maj);
    maj();
    return { detruire: function () { if (ro) ro.disconnect(); else w.removeEventListener('resize', maj); }, dpr: function () { return dpr; } };
  };

  /** Monte tous les effets trouvés sous racine (idempotent). */
  FX.monter = function (racine) {
    var els = (racine || d).querySelectorAll('[data-fx]');
    Array.prototype.forEach.call(els, function (el) {
      el._fx = el._fx || {};
      el.getAttribute('data-fx').split(/\s+/).forEach(function (nom) {
        if (!nom || el._fx[nom] || !FX.effets[nom]) return;
        el._fx[nom] = FX.effets[nom](el, FX.options(el)) || {};
        if (!el._fxPause) {
          el._fxPause = FX.visible(el, function (v) { el.classList.toggle('fx-horsecran', !v); }, '50px');
        }
      });
    });
  };
  /** Démonte les effets de el (appelé par les composants React). */
  FX.demonter = function (el) {
    if (!el || !el._fx) return;
    Object.keys(el._fx).forEach(function (n) { var i = el._fx[n]; if (i && i.detruire) i.detruire(); });
    el._fx = {};
    if (el._fxPause) { el._fxPause(); el._fxPause = null; }
  };
  /** Enregistre un effet et le monte si la page est prête. */
  FX.definir = function (nom, init) {
    FX.effets[nom] = init;
    if (d.readyState !== 'loading') FX.monter(d);
  };
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', function () { FX.monter(d); });
})(window, document);

/*! or-fusion : métal en fusion + rayons de lumière, un fragment shader WebGL1, aucune bibliothèque.
 *  Réécriture maison du RENDU de l'aurore dorée du site Gold Strategies (GS-12). Aucun code repris
 *  de l'original (React Bits LiquidChrome + LightRays, licence Commons Clause) : formules et structure propres.
 *  Couleurs : --fx-c1 (ombre du métal), --fx-c2 (or), --fx-c3 (lumière des rayons). Licence : maison. */
(function (w, d) {
  'use strict';
  if (!w.FX) return;
  var cx; function rgbL(c) { cx = cx || d.createElement('canvas').getContext('2d', { willReadFrequently: true }); cx.fillStyle = '#000'; cx.fillStyle = c; cx.clearRect(0, 0, 1, 1); cx.fillRect(0, 0, 1, 1); var p = cx.getImageData(0, 0, 1, 1).data; return [p[0] / 255, p[1] / 255, p[2] / 255]; }
  /* Métal : champ de phase obtenu en faisant « couler » le plan (advection par un champ tournant),
     puis reflets spéculaires étroits là où la phase passe par un multiple de pi (ruban de lumière fin).
     Rayons : faisceaux angulaires depuis un point au-dessus du cadre, intensités pseudo-aléatoires
     par secteur qui glissent dans le temps, atténués avec la distance. */
  var FS = [
    'precision mediump float;',
    'uniform vec2 r;uniform float t;uniform vec2 m;uniform vec3 cA,cB,cC;uniform float ray,amp,e;',
    'float h(float n){return fract(sin(n*91.345)*47453.21);}',
    'float secteur(float a,float k,float v){float x=a*k+t*v;float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h(i),h(i+1.),f);}',
    'void main(){',
    ' vec2 u=gl_FragCoord.xy/r;float s=min(r.x,r.y);vec2 p=(gl_FragCoord.xy-.5*r)/s;',
    ' vec2 q=p*2.1+(m-.5)*.5;',
    ' for(int i=0;i<8;i++){float k=float(i)+1.;',
    '  q+=amp*vec2(sin(q.y*k*1.9+t*.7+k*1.7),sin(q.x*k*1.6-t*.6+k*2.9))/k;}',
    ' float ph=q.x*3.1-q.y*2.4+t*.35;vec3 dec=vec3(0.,.04,.1);',
    ' vec3 sn=sin(ph+dec)/.24;vec3 fin=exp(-sn*sn);vec3 sb=sin(ph+dec)/(.24+.32*e);vec3 bande=exp(-sb*sb);',
    ' float fond=.5+.5*sin(ph*.5+q.y*.7);float sf=sin(ph*1.9+q.x)/.18;float fil=exp(-sf*sf);',
    ' vec3 metal=cA*(.22+.3*e)*fond+cB*.12*e*fond+cB*bande*(.85+.25*e)+cC*pow(fin.r,2.)*.25*e+cC*fil*.35+vec3(.85,.9,1.)*pow(fin.g*fin.b,3.)*(.55+.35*e);',
    ' metal*=mix(.55+.45*smoothstep(1.5,.2,length(p)),1.,.4*e);metal=mix(vec3(dot(metal,vec3(.3,.59,.11))),metal,1.+.35*e);',
    ' vec2 o=vec2(.5+(m.x-.5)*.25,1.18);vec2 dv=vec2((u.x-o.x)*r.x/r.y,u.y-o.y);',
    ' float a=atan(dv.x,-dv.y);float dist=length(dv);',
    ' float f=secteur(a,9.,.25)*.6+secteur(a,23.,-.4)*.4;',
    ' float cone=smoothstep(1.15,.0,abs(a));',
    ' float rays=pow(f,2.2)*cone*smoothstep(2.1,.15,dist)*(.85+.15*sin(t*2.3));',
    ' vec3 c=metal+cC*rays*ray*.22;',
    ' gl_FragColor=vec4(c,1.);}'
  ].join('\n');
  FX.definir('or-fusion', function (canvas, o) {
    var gl, pr, U = {}, perdu = false;
    var rayOn = ['0', 'non', 'false'].indexOf(String(o.rayons)) < 0;
    var res = parseFloat(o.resolution); res = res > 0 && res <= 1 ? res : 1; /* data-fx-resolution : fraction de la taille affichée (0.5 = 4x moins de pixels) */
    var tactile = w.matchMedia && w.matchMedia('(hover: none)').matches;
    var souris = { x: .5, y: .5 }, cible = { x: .5, y: .5 };
    function comp(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; }
    function init() {
      gl = canvas.getContext('webgl', { alpha: false, antialias: false });
      if (!gl) return false;
      var vs = comp(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'), fs = comp(gl.FRAGMENT_SHADER, FS);
      if (!vs || !fs) return false;
      pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return false;
      gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      var loc = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      ['r', 't', 'm', 'cA', 'cB', 'cC', 'ray', 'amp', 'e'].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });
      var c = FX.couleurs(canvas).map(rgbL);
      gl.uniform3fv(U.cA, c[0]); gl.uniform3fv(U.cB, c[1]); gl.uniform3fv(U.cC, c[2]);
      gl.uniform1f(U.ray, rayOn ? 1 : 0);
      gl.uniform1f(U.amp, parseFloat(FX.css(canvas, '--fx-or-fusion-amplitude', '0.55')) || .55);
      var ec = parseFloat(FX.css(canvas, '--fx-or-fusion-eclat', '0')); gl.uniform1f(U.e, ec > 0 ? Math.min(ec, 1.5) : 0); /* --fx-or-fusion-eclat : 0 = rendu d'origine, 1 = nappes larges et lumineuses */
      return true;
    }
    function image(t) {
      if (perdu) return;
      souris.x += (cible.x - souris.x) * .06; souris.y += (cible.y - souris.y) * .06;
      gl.uniform2f(U.r, canvas.width, canvas.height); gl.uniform1f(U.t, t); gl.uniform2f(U.m, souris.x, souris.y);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    if (!init()) { canvas.classList.add('fx-repli'); return {}; }
    var tc = 3;
    var cv = FX.canvas(canvas, function () { if (!perdu) { gl.viewport(0, 0, canvas.width, canvas.height); image(tc); } }, res);
    function onMove(e) { var b = canvas.getBoundingClientRect(); if (!b.width) return; cible.x = Math.min(1, Math.max(0, (e.clientX - b.left) / b.width)); cible.y = Math.min(1, Math.max(0, 1 - (e.clientY - b.top) / b.height)); }
    var suivre = !tactile && ['0', 'non', 'false'].indexOf(String(o.souris)) < 0;
    if (suivre) w.addEventListener('pointermove', onMove, { passive: true });
    function onLost(e) { e.preventDefault(); perdu = true; }
    function onRestored() { perdu = false; if (!init()) canvas.classList.add('fx-repli'); else { gl.viewport(0, 0, canvas.width, canvas.height); image(tc); } }
    canvas.addEventListener('webglcontextlost', onLost); canvas.addEventListener('webglcontextrestored', onRestored);
    var boucle = FX.boucle(canvas, function (t) { tc = FX.reduit() ? 3 : 3 + t * .55 * FX.vitesse(canvas); if (FX.reduit()) { souris.x = cible.x = .5; souris.y = cible.y = .5; } image(tc); });
    return { detruire: function () { boucle.detruire(); cv.detruire(); if (suivre) w.removeEventListener('pointermove', onMove); canvas.removeEventListener('webglcontextlost', onLost); canvas.removeEventListener('webglcontextrestored', onRestored); } };
  });
})(window, document);
