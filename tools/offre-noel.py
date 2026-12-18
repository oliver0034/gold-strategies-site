#!/usr/bin/env python3
"""Offre de Noël 2026 : Formation complète à 690 € jusqu'au 31/12/2026 (décision d'Olivier du 17/12/2026).

Pose ou retire, de façon réversible :
  - une section « Offre de Noël » (texte HTML lisible sans JavaScript) sur l'accueil et /formation/ ;
  - l'image de partage (og:image) de ces deux pages : img/offre-noel-2026/og.jpg ;
  - le prix de /formation/ (titre, étiquette de prix, schéma Course) : 690 € pendant l'offre, 999 € ensuite ;
  - la carte « Formation complète » de /application/ : 690 € pendant l'offre, 999 € ensuite (l'app passe
    elle-même à 999 € le 01/01/2027, branche prix-formation-999 du dépôt de l'app).

Pas de prix barré : l'app vend la formation à 690 € depuis le 23/10/2026, une réduction annoncée
« au lieu de 999 € » serait trompeuse (art. L112-1-1 du Code de la consommation).

    python3 tools/offre-noel.py            # pose l'offre (idempotent)
    python3 tools/offre-noel.py --retirer  # la retire et remet les pages comme avant
    python3 tools/offre-noel.py --check    # code 0 si l'état est cohérent (tout posé ou tout retiré)

Après --retirer ou un rebuild Astro : relancer python3 tools/build-faq.py.
"""
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
START = "<!-- OFFRE-NOEL-2026:START (tools/offre-noel.py — retirer avec --retirer le 01/01/2027) -->"
END = "<!-- OFFRE-NOEL-2026:END -->"
OG_AVANT = '<meta property="og:image" content="https://gold-strategies.com/img/logo-gold-strategies.png">'
OG_OFFRE = ('<meta property="og:image" content="https://gold-strategies.com/img/offre-noel-2026/og.jpg">'
            '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">'
            '<meta property="og:image:alt" content="Offre de Noël Gold Strategies : la Formation complète à 690 € '
            'jusqu’au 31 décembre 2026">')
APP = "https://app.gold-strategies.com/#/inscription"

STYLE = """<style>
.gs-noel{position:relative;overflow:hidden;background:#0b0a08 url(/img/offre-noel-2026/decor.webp) right center/auto 100% no-repeat;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
.gs-noel:before{content:"";position:absolute;inset:0;background:linear-gradient(90deg,#0b0a08 0%,#0b0a08 42%,rgba(11,10,8,.6) 64%,rgba(11,10,8,0) 85%);pointer-events:none}
.gs-noel .wrap{position:relative;padding-top:clamp(3.5rem,7vw,5.5rem);padding-bottom:clamp(3.5rem,7vw,5.5rem)}
.gs-noel-txt{max-width:36rem}
.gs-noel .h2{font-size:clamp(1.9rem,3.4vw,2.7rem);max-width:none}
.gs-noel-prix{font-family:'Bodoni Moda',Georgia,serif;font-weight:600;font-size:clamp(3.6rem,9vw,6rem);line-height:1;margin:.2rem 0 1rem;background:linear-gradient(100deg,var(--gold-deep) 0%,var(--gold) 30%,var(--gold-light) 52%,var(--gold) 74%,var(--gold-deep) 100%);-webkit-background-clip:text;background-clip:text;color:transparent}
.gs-noel-prix small{font-family:'IBM Plex Sans',sans-serif;font-weight:500;font-size:.55em;-webkit-text-fill-color:var(--gold);margin-left:.15em}
.gs-noel p{color:var(--paper);line-height:1.6;margin:0 0 1.6rem}
.gs-noel-cta{display:flex;flex-wrap:wrap;gap:.8rem;align-items:center}
.gs-noel-note{font-size:.8125rem;color:var(--muted);margin:1.4rem 0 0!important}
@media (max-width:760px){.gs-noel{background:#0b0a08 url(/img/offre-noel-2026/decor-900.webp) right top/auto 260px no-repeat}
.gs-noel:before{background:linear-gradient(180deg,rgba(11,10,8,0) 0,rgba(11,10,8,.5) 150px,#0b0a08 250px)}
.gs-noel .wrap{padding-top:200px}}
</style>"""


def section(page):
    if page == "accueil":
        boutons = (f'<a href="{APP}" class="btn btn-primary magnetic">Profiter de l’offre <span class="arw">→</span></a>'
                   '<a href="/formation/" class="btn btn-ghost magnetic">Découvrir la formation</a>')
    else:
        boutons = (f'<a href="{APP}" class="btn btn-primary magnetic">Profiter de l’offre <span class="arw">→</span></a>'
                   '<a href="https://t.me/olivertradergold" class="btn btn-ghost magnetic">Poser une question à Oliver</a>')
    return (
        f'{START}{STYLE}<section class="gs-noel" id="offre-noel" aria-labelledby="gs-noel-titre"><div class="wrap">'
        '<div class="gs-noel-txt"><span class="eyebrow">Offre de Noël · jusqu’au 31 décembre</span>'
        '<h2 class="h2" id="gs-noel-titre">La Formation complète, <span class="sh">à votre rythme.</span></h2>'
        '<div class="gs-noel-prix">690<small>€</small></div>'
        '<p>Apprenez une méthode pour trader l’or en autonomie, à votre rythme, dans l’objectif d’un complément '
        'de revenu ou d’un capital. Paiement unique, valable pour toute inscription jusqu’au 31 décembre 2026 '
        'à 23 h 59 ; 999 € à partir du 1<sup>er</sup> janvier 2027.</p>'
        f'<div class="gs-noel-cta">{boutons}</div>'
        '<p class="gs-noel-note">Aucun gain n’est garanti : le trading comporte un risque réel de perte en capital. '
        'Contenu pédagogique, pas un conseil en investissement personnalisé.</p>'
        f'</div></div></section>{END}'
    )


# (fichier, ancre avant laquelle la section est insérée)
SECTIONS = [("index.html", '<section class="gs-video"', "accueil"),
            ("formation/index.html", '<section class="sec">', "formation")]

# Remplacements réversibles du prix : {fichier: [(après l'offre, pendant l'offre)]}
PRIX_FORMATION = [
    ('<h2 class="h2">999 €, <span class="sh">', '<h2 class="h2">690 € jusqu’au 31 décembre, <span class="sh">'),
    ('<div class="price-tag">999 € <span>Paiement unique</span></div>',
     '<div class="price-tag">690 € <span>Paiement unique · offre de Noël jusqu’au 31 décembre, 999 € ensuite</span></div>'),
    ('"offers":{"@type":"Offer","price":"999","priceCurrency":"EUR",',
     '"offers":{"@type":"Offer","price":"690","priceCurrency":"EUR","priceValidUntil":"2026-12-31",'),
]
PRIX = {
    "formation/index.html": PRIX_FORMATION,
    "application/index.html": [('<p class="price">999 € <small>paiement unique</small></p>',
                                '<p class="price">690 € <small>paiement unique</small></p>')],
}


def poser():
    for f, ancre, page in SECTIONS:
        p = ROOT / f
        t = p.read_text(encoding="utf-8")
        if START not in t:
            if t.count(ancre) < 1:
                sys.exit(f"✗ {f} : ancre introuvable {ancre!r}")
            t = t.replace(ancre, section(page) + ancre, 1)
        if OG_AVANT in t:
            t = t.replace(OG_AVANT, OG_OFFRE, 1)
        p.write_text(t, encoding="utf-8")
    for f, paires in PRIX.items():
        p = ROOT / f
        t = p.read_text(encoding="utf-8")
        for avant, offre in paires:
            if avant in t:
                t = t.replace(avant, offre, 1)
        p.write_text(t, encoding="utf-8")
    print("✓ offre de Noël posée (accueil + /formation/ + carte de /application/)")


def retirer():
    for f, _ancre, _page in SECTIONS:
        p = ROOT / f
        t = p.read_text(encoding="utf-8")
        if START in t:
            a, b = t.index(START), t.index(END) + len(END)
            t = t[:a] + t[b:]
        t = t.replace(OG_OFFRE, OG_AVANT)
        p.write_text(t, encoding="utf-8")
    for f, paires in PRIX.items():
        p = ROOT / f
        t = p.read_text(encoding="utf-8")
        for avant, offre in paires:
            t = t.replace(offre, avant)
        p.write_text(t, encoding="utf-8")
    print("✓ offre de Noël retirée (accueil + /formation/ + carte de /application/ à 999 €)")


def etat():
    pose, retire = [], []
    for f, _ancre, _page in SECTIONS:
        t = (ROOT / f).read_text(encoding="utf-8")
        pose += [START in t, OG_OFFRE in t]
        retire += [START not in t, OG_AVANT in t]
    for f, paires in PRIX.items():
        t = (ROOT / f).read_text(encoding="utf-8")
        pose += [o in t for _a, o in paires]
        retire += [a in t for a, _o in paires]
    return all(pose), all(retire)


if __name__ == "__main__":
    if "--retirer" in sys.argv:
        retirer()
    elif "--check" in sys.argv:
        tout_pose, tout_retire = etat()
        print("posée" if tout_pose else "retirée" if tout_retire else "✗ état incohérent")
        sys.exit(0 if (tout_pose or tout_retire) else 1)
    else:
        poser()
