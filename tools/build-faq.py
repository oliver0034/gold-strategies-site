#!/usr/bin/env python3
"""FAQ des pages du site et leur schéma FAQPage (décision d'Olivier du 15/12/2026 : des FAQ
lisibles par les moteurs IA, avec leur balisage — la convention « pas de FAQPage » est levée).

Deux rôles :

1. Blocs FAQ posés par-dessus le build Astro (`BLOCS_ASTRO`) : un rebuild efface tout ce qui
   n'est pas dans les sources Astro, donc ces FAQ sont insérées entre les marqueurs
   FAQ-BLOC par ce script, juste avant la section d'appel à l'action finale.

2. Schéma FAQPage de TOUTES les pages indexables hors blog qui ont une FAQ visible
   (`<details>` + `<summary>`) : le JSON-LD est généré depuis le texte visible et posé
   entre les marqueurs FAQ-SCHEMA avant `</head>`. Il suit donc la FAQ : ajouter ou
   modifier une question, puis relancer le script. Si la page porte déjà un FAQPage hors
   marqueurs (build Astro, ou posé à la main) qui correspond aux questions visibles, le
   script n'en ajoute pas un second ; s'il ne correspond plus, il le signale (à corriger
   dans la page, ou retirer le bloc à la main pour que le script en reprenne la charge).

    python3 tools/build-faq.py            # (ré)insère blocs et schémas
    python3 tools/build-faq.py --check    # code 1 s'il y a quelque chose à faire

Appelé par tools/apply-fixes.py (après les build-guide-*, qui réécrivent le contenu).
Le blog n'est pas traité : chaque article gère sa FAQ dans son propre HTML.
"""

import html
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SKIP_DIRS = {"_astro", "img", "assets", "tools", "astro-patch", ".git", "blog", "node_modules"}

SCHEMA_START = "<!-- FAQ-SCHEMA:START (généré par tools/build-faq.py depuis la FAQ visible — ne pas éditer à la main) -->"
SCHEMA_END = "<!-- FAQ-SCHEMA:END -->"
BLOC_START = "<!-- FAQ-BLOC:START (généré par tools/build-faq.py — ne pas éditer à la main) -->"
BLOC_END = "<!-- FAQ-BLOC:END -->"

# ---------------------------------------------------------------------------------------
# FAQ des pages Astro sans FAQ. Réponses en HTML (liens permis), autoportantes dès la
# première phrase, sans promesse de gain ni conseil personnalisé. Uniquement des faits
# déjà publiés sur le site : à relire si une offre, un horaire ou un prix change.
# ---------------------------------------------------------------------------------------
L = 'style="color:var(--gold)"'

BLOCS_ASTRO = {
    "a-propos/index.html": {
        "ancre": '<section class="sec cta">',
        "eyebrow": "Vos questions",
        "titre": 'Qui est derrière <span class="sh">Gold Strategies</span> ?',
        "qa": [
            ("Qui est Oliver Sev, le fondateur de Gold Strategies ?",
             "Je suis un ancien conseiller financier, inscrit à l'AMF pendant près de 27 ans. "
             "J'ai passé ma carrière à accompagner des particuliers dans leurs décisions financières "
             "et à analyser les marchés au contact d'institutions financières, en France et à "
             "l'international. Gold Strategies transmet cette expérience de terrain sous une forme "
             "pédagogique."),
            ("Gold Strategies donne-t-il des conseils en investissement ?",
             "Non. Mes contenus sont pédagogiques et informatifs : je ne donne pas de conseil en "
             "investissement personnalisé, et Fiducia Conseils n'est plus agréée par l'AMF. "
             "J'explique comment je lis le marché et pourquoi je prends une décision ; la vôtre "
             "reste la vôtre, avec votre propre gestion du risque."),
            ("Pourquoi publier ses résultats, pertes comprises ?",
             "Parce qu'une méthode se juge sur des résultats vérifiables, pas sur des promesses. "
             "Je documente mes trades réels dans un "
             '<a href="/resultats/" %s>journal public</a>, gains et pertes, et mes analyses '
             "hebdomadaires restent en ligne, datées, qu'elles aient eu raison ou tort." % L),
            ("Gold Strategies promet-il un revenu grâce au trading ?",
             "Non, aucun gain ni aucun revenu mensuel n'est promis. Investir comporte un risque "
             "réel de perte en capital, et la majorité des particuliers qui tradent des produits à "
             "effet de levier perdent de l'argent. Ce que je propose, c'est une méthode pour "
             "décider avec un risque mesuré, pas une certitude."),
            ("Faut-il copier des signaux pour suivre Gold Strategies ?",
             "Non. Je ne vous demande pas de copier des signaux les yeux fermés : j'explique le "
             "« pourquoi » de chaque décision pour que vous sachiez la reproduire seul. L'objectif "
             "affiché est l'autonomie, que vous deveniez capable de vous passer de moi."),
            ("Par où commencer avec Gold Strategies ?",
             'Par <a href="/methode/" %s>la méthode</a>, qui part de zéro, puis par les '
             '<a href="/analyses/" %s>analyses gratuites</a> pour la voir appliquée au marché. '
             '<a href="/communaute/" %s>La communauté</a> vient ensuite, si vous voulez apprendre '
             "en direct, à votre rythme." % (L, L, L)),
        ],
    },
    "analyses/index.html": {
        "ancre": '<section class="sec cta">',
        "eyebrow": "Vos questions",
        "titre": 'Nos analyses, <span class="sh">en clair.</span>',
        "qa": [
            ("Où trouver les analyses de l'or de Gold Strategies ?",
             "À deux endroits, en accès libre. Les analyses quotidiennes sont publiées sur le canal "
             "Telegram Gold Strategies, du lundi au vendredi ; l'analyse hebdomadaire complète est "
             'publiée le week-end sur <a href="/blog/" %s>le blog</a>.' % L),
            ("Les analyses de Gold Strategies sont-elles gratuites ?",
             "Oui, le canal Telegram et les analyses hebdomadaires du blog sont gratuits. Les "
             "membres vont plus loin : analyses du matin et du soir sur le canal VIP, sessions en "
             'live, et dans <a href="/application/" %s>Gold Strategies App</a> au niveau Premium, '
             "trois analyses par jour à heure fixe." % L),
            ("Que contient une analyse quotidienne de l'or ?",
             "Une lecture du marché de l'or au fil des séances : le contexte, les niveaux observés "
             "et les scénarios envisagés. Elle montre comment nous lisons le marché, pas ce que "
             "vous devez faire."),
            ("Que couvre l'analyse hebdomadaire du blog ?",
             "L'or, le bitcoin et les indices, replacés dans leur contexte macroéconomique : ce qui "
             "s'est réellement passé dans la semaine et les zones que nous surveillons pour la "
             "suivante. C'est la lecture de fond, là où le canal Telegram suit le quotidien."),
            ("Peut-on suivre ces analyses comme des signaux d'achat ou de vente ?",
             "Non. Nos analyses ont une vocation pédagogique : elles partagent une opinion "
             "argumentée sur le contexte, jamais un ordre personnalisé à exécuter. Elles donnent "
             "le cadre ; la décision reste la vôtre, avec votre gestion du risque."),
            ("Les anciennes analyses restent-elles consultables ?",
             "Oui. Les analyses hebdomadaires restent en ligne, datées, qu'elles aient eu raison "
             "ou tort, et nos résultats réels sont documentés dans le "
             '<a href="/resultats/" %s>journal de trades</a>. La preuve avant la promesse.' % L),
        ],
    },
}


# ---------------------------------------------------------------------------------------
def bloc_astro(cfg):
    items = "".join(
        '<details><summary>%s<i></i></summary><p class="faq-a">%s</p></details>' % (html.escape(q, quote=False), a)
        for q, a in cfg["qa"])
    return (BLOC_START + '<section class="sec" id="faq"><div class="wrap"><div class="sec-head rv">'
            '<span class="eyebrow">%s</span><h2 class="h2">%s</h2></div><div class="faq-list rv">%s'
            "</div></div></section>" % (cfg["eyebrow"], cfg["titre"], items) + BLOC_END)


def texte(fragment):
    """Texte brut d'un fragment HTML : balises retirées, entités décodées, espaces réduits."""
    t = re.sub(r"<[^>]+>", " ", fragment)
    t = html.unescape(t)
    t = re.sub(r"\s+", " ", t).strip()
    return re.sub(r" ([,.)])", r"\1", t)


DETAILS_RE = re.compile(r"<details\b[^>]*>(.*?)</details>", re.S)
SUMMARY_RE = re.compile(r"<summary\b[^>]*>(.*?)</summary>", re.S)


def faq_visible(src):
    """[(question, réponse)] des <details> visibles, hors <script> et hors schéma."""
    corps = re.sub(r"<script\b.*?</script>", "", src, flags=re.S)
    corps = re.sub(r"<head\b.*?</head>", "", corps, flags=re.S)
    out = []
    for m in DETAILS_RE.finditer(corps):
        inner = m.group(1)
        s = SUMMARY_RE.search(inner)
        if not s:
            continue
        # icônes décoratives du summary : <span class="plus">+</span> (legacy), <i></i> (Astro)
        q = texte(re.sub(r'<span class="plus">.*?</span>|<i\b[^>]*>.*?</i>', "", s.group(1), flags=re.S))
        a = texte(inner[s.end():])
        if q and a:
            out.append((q, a))
    return out


def schema(qas):
    data = {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
        {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in qas]}
    js = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    return SCHEMA_START + '<script type="application/ld+json">' + js + "</script>" + SCHEMA_END


LD_RE = re.compile(r'<script type="application/ld\+json"[^>]*>(.*?)</script>', re.S)


def faqpage_hors_marqueurs(src):
    """Questions des FAQPage présents hors marqueurs (None s'il n'y en a pas)."""
    if SCHEMA_START in src:
        src = src[:src.index(SCHEMA_START)] + src[src.index(SCHEMA_END) + len(SCHEMA_END):]
    noms, trouve = [], False
    for m in LD_RE.finditer(src):
        if "FAQPage" not in m.group(1):
            continue
        trouve = True
        try:
            d = json.loads(m.group(1))
        except ValueError:
            noms.append("<JSON invalide>")
            continue
        for it in (d if isinstance(d, list) else d.get("@graph", [d])):
            if isinstance(it, dict) and it.get("@type") == "FAQPage":
                noms += [texte(q.get("name", "")) for q in it.get("mainEntity", [])]
    return noms if trouve else None


def pages():
    for path in sorted(ROOT.rglob("index.html")):
        rel = path.relative_to(ROOT)
        if rel.parts[0] in SKIP_DIRS:
            continue
        src = path.read_text(encoding="utf-8")
        if re.search(r'<meta[^>]+noindex', src):
            continue
        yield path, rel.as_posix(), src


def remplacer(src, start, end, bloc):
    deb, fin = src.index(start), src.index(end) + len(end)
    return src[:deb] + bloc + src[fin:]


def traiter(rel, src):
    """Retourne (nouveau_src, [messages], [alertes])."""
    out, msgs, alertes = src, [], []

    cfg = BLOCS_ASTRO.get(rel)
    if cfg:
        bloc = bloc_astro(cfg)
        if BLOC_START in out:
            if out[out.index(BLOC_START):out.index(BLOC_END) + len(BLOC_END)] != bloc:
                out = remplacer(out, BLOC_START, BLOC_END, bloc)
                msgs.append("bloc FAQ mis à jour")
        elif out.count(cfg["ancre"]) == 1:
            out = out.replace(cfg["ancre"], bloc + cfg["ancre"], 1)
            msgs.append("bloc FAQ inséré")
        else:
            alertes.append("ancre du bloc FAQ introuvable ou multiple (le build Astro a changé ?)")

    qas = faq_visible(out)
    existant = faqpage_hors_marqueurs(out)
    a_nous = SCHEMA_START in out

    if not qas:
        if a_nous:
            out = remplacer(out, SCHEMA_START, SCHEMA_END, "")
            msgs.append("schéma FAQPage retiré (plus de FAQ visible)")
        return out, msgs, alertes

    if existant is not None:
        if a_nous:   # un FAQPage du build est revenu : le nôtre ferait doublon
            out = remplacer(out, SCHEMA_START, SCHEMA_END, "")
            msgs.append("schéma FAQPage retiré (un FAQPage hors marqueurs existe déjà)")
        if existant != [q for q, _ in qas]:
            alertes.append("FAQPage hors marqueurs différent de la FAQ visible (%d questions balisées, %d visibles)"
                           % (len(existant), len(qas)))
        return out, msgs, alertes

    bloc = schema(qas)
    if a_nous:
        if out[out.index(SCHEMA_START):out.index(SCHEMA_END) + len(SCHEMA_END)] != bloc:
            out = remplacer(out, SCHEMA_START, SCHEMA_END, bloc)
            msgs.append("schéma FAQPage mis à jour (%d questions)" % len(qas))
    elif out.count("</head>") == 1:
        # Avant le premier JSON-LD de l'en-tête (sinon juste avant </head>) : d'autres scripts
        # (build-accueil-anim.py) exigent que LEUR bloc soit le dernier avant </head>.
        fin_head = out.index("</head>")
        pos = out.find('<script type="application/ld+json"', 0, fin_head)
        pos = fin_head if pos < 0 else pos
        out = out[:pos] + bloc + out[pos:]
        msgs.append("schéma FAQPage inséré (%d questions)" % len(qas))
    else:
        alertes.append("</head> introuvable ou multiple : schéma non posé")
    return out, msgs, alertes


def main():
    check = "--check" in sys.argv
    a_faire, nb_alertes, vus = 0, 0, set()
    for path, rel, src in pages():
        vus.add(rel)
        out, msgs, alertes = traiter(rel, src)
        for a in alertes:
            print("⚠ %s — %s" % (rel, a))
        nb_alertes += len(alertes)
        if out != src:
            a_faire += 1
            if check:
                print("✗ %s — %s" % (rel, " ; ".join(msgs)))
            else:
                path.write_text(out, encoding="utf-8")
                print("FAQ : %s — %s" % (rel, " ; ".join(msgs)))
    for rel in BLOCS_ASTRO:
        if rel not in vus:
            print("⚠ %s — page absente ou en noindex : bloc FAQ non posé" % rel)
            nb_alertes += 1
    if check:
        if a_faire or nb_alertes:
            print("✗ FAQ : %d page(s) à mettre à jour, %d alerte(s) — lancer tools/build-faq.py" % (a_faire, nb_alertes))
            return 1
        print("✓ FAQ et schémas FAQPage à jour.")
        return 0
    print("%d page(s) modifiée(s), %d alerte(s)." % (a_faire, nb_alertes))
    return 1 if nb_alertes else 0


if __name__ == "__main__":
    sys.exit(main())
