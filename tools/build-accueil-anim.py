#!/usr/bin/env python3
"""Branche les animations au défilement de l'accueil (assets/accueil-anim.{css,js}) sur index.html.

N'écrit AUCUN contenu : ajoute seulement, entre marqueurs, une feuille de style avant </head>
et un module avant </body>. Le module réutilise le GSAP + ScrollTrigger de la page ; leur fichier
change de nom à chaque build Astro, donc ce script relit son adresse dans le script Astro de
l'accueil et la pose dans data-gsap. Un rebuild Astro efface les marqueurs : tools/apply-fixes.py
rappelle ce script.

Usage :
    python3 tools/build-accueil-anim.py            # (ré)injecte
    python3 tools/build-accueil-anim.py --check    # vérifie sans écrire (code 1 si absent ou périmé)
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
INDEX = ROOT / "index.html"
VERSION = "20261204"

HEAD_START = "<!-- ACCUEIL-ANIM-CSS:START (généré par tools/build-accueil-anim.py) -->"
HEAD_END = "<!-- ACCUEIL-ANIM-CSS:END -->"
BODY_START = "<!-- ACCUEIL-ANIM-JS:START (généré par tools/build-accueil-anim.py) -->"
BODY_END = "<!-- ACCUEIL-ANIM-JS:END -->"


def module_gsap(html: str) -> str:
    m = re.search(r'<script type="module" src="(/_astro/index\.astro_astro_type_script_index_0_lang\.[^"]+\.js)"', html)
    if not m:
        sys.exit("✗ script Astro de l'accueil introuvable dans index.html")
    src = (ROOT / m.group(1).lstrip("/")).read_text(encoding="utf-8")
    g = re.search(r'from"\./(ScrollTrigger\.[^"]+\.js)"', src)
    if not g:
        sys.exit("✗ module ScrollTrigger introuvable dans " + m.group(1))
    if not (ROOT / "_astro" / g.group(1)).exists():
        sys.exit("✗ fichier _astro/" + g.group(1) + " absent")
    return "/_astro/" + g.group(1)


def poser(html: str, start: str, end: str, bloc: str, avant: str) -> str:
    html = re.sub(re.escape(start) + r".*?" + re.escape(end), "", html, flags=re.S)
    i = html.rfind(avant)
    if i < 0:
        sys.exit("✗ " + avant + " introuvable")
    return html[:i] + start + bloc + end + html[i:]


def main() -> int:
    check = "--check" in sys.argv
    html = INDEX.read_text(encoding="utf-8")
    for f in ("assets/accueil-anim.css", "assets/accueil-anim.js"):
        if not (ROOT / f).exists():
            print("✗ " + f + " absent"); return 1
    gsap = module_gsap(html)
    css = f'<link rel="stylesheet" href="/assets/accueil-anim.css?v={VERSION}">'
    js = f'<script type="module" src="/assets/accueil-anim.js?v={VERSION}" data-gsap="{gsap}"></script>'
    neuf = poser(html, HEAD_START, HEAD_END, css, "</head>")
    neuf = poser(neuf, BODY_START, BODY_END, js, "</body>")
    if neuf == html:
        print("✓ animations de l'accueil à jour (" + gsap + ")"); return 0
    if check:
        print("✗ animations de l'accueil absentes ou périmées : lancer tools/build-accueil-anim.py"); return 1
    INDEX.write_text(neuf, encoding="utf-8")
    print("✓ animations de l'accueil branchées (" + gsap + ")"); return 0


if __name__ == "__main__":
    sys.exit(main())
