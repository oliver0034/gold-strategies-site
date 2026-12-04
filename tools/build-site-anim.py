#!/usr/bin/env python3
"""Branche les animations au défilement des pages du site (assets/site-anim.{css,js}).

Périmètre : toutes les pages `<dossier>/index.html` de la racine, SAUF l'accueil (il a ses propres
animations : tools/build-accueil-anim.py), le blog (`blog/`) et les analyses (`analyses/`,
`analyse-hebdo-*`), listés dans EXCLUS. Une page nouvelle est prise en compte automatiquement.

N'écrit AUCUN contenu : ajoute seulement, entre marqueurs, une feuille de style avant </head> et un
module avant </body>. Le module réutilise le GSAP + ScrollTrigger du site ; leur fichier change de
nom à chaque build Astro, donc ce script relit son adresse dans le script Layout Astro et la pose
dans data-gsap. Les pages sans script Astro importent le même module après l'événement load.
Un rebuild Astro efface les marqueurs : tools/apply-fixes.py rappelle ce script.

Pages légales (LEGAL) : fil or seulement, aucun mouvement de contenu (data-profil="legal").

Usage :
    python3 tools/build-site-anim.py            # (ré)injecte
    python3 tools/build-site-anim.py --check    # vérifie sans écrire (code 1 si absent ou périmé)
    python3 tools/build-site-anim.py --remove   # retire l'injection
    python3 tools/build-site-anim.py --liste    # montre les pages traitées et exclues
"""
import os
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
VERSION = "20261204"

# Dossiers jamais traités (le blog et les analyses ont leur propre mise en page ; l'accueil a son module)
# (assets, img, tools, astro-patch ne sont pas des pages : exclus par prudence si un index.html s'y glisse)
EXCLUS_EXACTS = {"blog", "analyses", "assets", "img", "tools", "astro-patch"}
EXCLUS_PREFIXES = ("analyse-hebdo-",)
LEGAL = {"mentions-legales", "disclaimer-risque", "politique-conflits-interets"}

HEAD_START = "<!-- SITE-ANIM-CSS:START (généré par tools/build-site-anim.py) -->"
HEAD_END = "<!-- SITE-ANIM-CSS:END -->"
BODY_START = "<!-- SITE-ANIM-JS:START (généré par tools/build-site-anim.py) -->"
BODY_END = "<!-- SITE-ANIM-JS:END -->"
MARQUES = re.compile(
    re.escape(HEAD_START) + r".*?" + re.escape(HEAD_END) + r"\n?|" +
    re.escape(BODY_START) + r".*?" + re.escape(BODY_END) + r"\n?", re.S)


def exclu(nom: str) -> bool:
    return nom in EXCLUS_EXACTS or nom.startswith(EXCLUS_PREFIXES)


def pages():
    out = []
    for d in sorted(ROOT.iterdir()):
        if d.is_dir() and (d / "index.html").is_file() and not d.name.startswith((".", "_")):
            out.append(d)
    return out


def lire(f: pathlib.Path) -> str:
    with open(f, encoding="utf-8", newline="") as h:   # newline="" : fins de ligne conservées à l'octet
        return h.read()


def ecrire(f: pathlib.Path, texte: str) -> None:
    tmp = f.with_name(f.name + ".tmp-site-anim")        # écriture atomique : jamais de page tronquée
    with open(tmp, "w", encoding="utf-8", newline="") as h:
        h.write(texte)
    os.replace(tmp, f)


def gsap_module() -> str:
    """Adresse du module ScrollTrigger (GSAP) du site, relue dans le script Layout Astro
    RÉELLEMENT référencé par les pages (pas un ancien fichier resté dans _astro/)."""
    layout = None
    for d in pages():
        m = re.search(r'src="(/_astro/Layout\.astro_astro_type_script_index_0_lang\.[^"]+\.js)"',
                      lire(d / "index.html"))
        if m:
            layout = m.group(1); break
    if not layout or not (ROOT / layout.lstrip("/")).exists():
        sys.exit("✗ script Layout Astro introuvable dans les pages (ou fichier absent)")
    g = re.search(r'from"\./(ScrollTrigger\.[^"]+\.js)"', lire(ROOT / layout.lstrip("/")))
    if not g or not (ROOT / "_astro" / g.group(1)).exists():
        sys.exit("✗ module ScrollTrigger introuvable dans " + layout)
    # site-anim.js lit gsap = export n, ScrollTrigger = export t : on vérifie qu'ils existent encore
    fin = lire(ROOT / "_astro" / g.group(1))[-400:]
    exp = re.search(r"export\s*\{([^}]*)\}", fin)
    noms = set(re.findall(r"\bas\s+(\w+)", exp.group(1))) if exp else set()
    if not {"n", "t"} <= noms:
        sys.exit("✗ " + g.group(1) + " n'exporte plus gsap/ScrollTrigger sous les noms n et t : adapter assets/site-anim.js")
    return "/_astro/" + g.group(1)


def bloc_head() -> str:
    return f'{HEAD_START}<link rel="stylesheet" href="/assets/site-anim.css?v={VERSION}">{HEAD_END}\n'


def bloc_body(gsap: str, legal: bool) -> str:
    profil = ' data-profil="legal"' if legal else ""
    return (f'{BODY_START}<script type="module" src="/assets/site-anim.js?v={VERSION}" '
            f'data-site-anim data-gsap="{gsap}"{profil}></script>{BODY_END}\n')


def attendu(nom: str, gsap: str):
    return bloc_head(), bloc_body(gsap, nom in LEGAL)


def a_jour(html: str, nom: str, gsap: str) -> bool:
    """Les deux blocs attendus sont là, une seule fois, et rien d'autre ne porte nos marqueurs
    (la position exacte ne compte pas : d'autres scripts d'injection posent aussi avant </head> / </body>)."""
    h, b = attendu(nom, gsap)
    return html.count(h) == 1 and html.count(b) == 1 and html.count("SITE-ANIM-CSS:START") == 1 \
        and html.count("SITE-ANIM-JS:START") == 1


def poser(html: str, nom: str, gsap: str) -> str:
    for deb, fin in ((HEAD_START, HEAD_END), (BODY_START, BODY_END)):
        if html.count(deb) != html.count(fin):
            sys.exit(f"✗ {nom} : marqueurs SITE-ANIM déséquilibrés ({html.count(deb)} début / {html.count(fin)} fin) : corriger à la main")
    h, b = attendu(nom, gsap)
    html = MARQUES.sub("", html)
    i = html.rfind("</head>")
    if i < 0:
        sys.exit(f"✗ {nom} : </head> introuvable")
    html = html[:i] + h + html[i:]
    j = html.rfind("</body>")
    if j < 0:
        sys.exit(f"✗ {nom} : </body> introuvable")
    return html[:j] + b + html[j:]


def main() -> int:
    args = sys.argv[1:]
    connus = {"--check", "--remove", "--liste"}
    if set(args) - connus or len(args) > 1:
        print("usage : build-site-anim.py [--check | --remove | --liste]"); return 2
    cible = [d for d in pages() if not exclu(d.name)]
    if "--liste" in args:
        print("traitées (%d) : %s" % (len(cible), " ".join(d.name for d in cible)))
        print("exclues : accueil (module propre), " + ", ".join(sorted(EXCLUS_EXACTS)) + ", analyse-hebdo-*")
        print("profil légal (fil or seulement) : " + " ".join(sorted(LEGAL)))
        return 0
    if "--remove" in args:
        n = 0
        for d in cible:
            f = d / "index.html"; s = lire(f); t = MARQUES.sub("", s)
            if t != s:
                ecrire(f, t); n += 1
        print(f"✓ animations des pages retirées de {n} page(s)")
        return 0
    for f in ("assets/site-anim.css", "assets/site-anim.js"):
        if not (ROOT / f).exists():
            print("✗ " + f + " absent"); return 1
    gsap = gsap_module()
    # les pages exclues ne doivent porter AUCUNE marque (contrôle dans les deux modes)
    parasites = [d.name for d in pages() if exclu(d.name) and "SITE-ANIM" in lire(d / "index.html")]
    if "SITE-ANIM" in lire(ROOT / "index.html"):
        parasites.append("(accueil)")
    if parasites:
        print("✗ marques SITE-ANIM sur des pages exclues : " + ", ".join(parasites)); return 1
    # tout est calculé AVANT d'écrire : un échec en cours de route ne laisse pas un état partiel
    a_ecrire = []
    for d in cible:
        f = d / "index.html"; s = lire(f)
        if not a_jour(s, d.name, gsap):
            a_ecrire.append((f, poser(s, d.name, gsap)))
    noms = " ".join(f.parent.name for f, _ in a_ecrire)
    if "--check" in args:
        if a_ecrire:
            print("✗ animations des pages absentes ou périmées sur %d page(s) : lancer tools/build-site-anim.py\n   %s"
                  % (len(a_ecrire), noms))
            return 1
        print("✓ animations des pages à jour sur %d pages (%s)" % (len(cible), gsap)); return 0
    for f, t in a_ecrire:
        ecrire(f, t)
    print("✓ animations des pages branchées : %d modifiée(s) sur %d (%s)" % (len(a_ecrire), len(cible), gsap))
    return 0


if __name__ == "__main__":
    sys.exit(main())
