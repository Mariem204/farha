#!/usr/bin/env python3
"""Empreintes des fichiers CSS/JS du site (assets/) dans index.html.

Le CSS et les scripts de la page d'accueil sont dans assets/ (site.css, js/*.js) et index.html
les appelle avec une empreinte : /assets/js/app.js?v=<empreinte>. Vercel les garde en cache un an
chez les visiteurs ; une nouvelle empreinte = nouvelle adresse = le navigateur recharge le fichier.

À lancer après chaque modification d'un fichier de assets/ (et avant chaque mise en prod) :
    python3 scripts/assets.py           met à jour les empreintes dans index.html
    python3 scripts/assets.py --check   vérifie seulement (code de sortie 1 si une empreinte est périmée)
"""
import hashlib, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGES = ['index.html']
REF = re.compile(r'(["\'])/(assets/[A-Za-z0-9_./-]+\.(?:css|js))\?v=([0-9a-f]*)\1')

def digest(rel):
    with open(os.path.join(ROOT, rel), 'rb') as f:
        return hashlib.sha256(f.read()).hexdigest()[:10]

def main(check):
    stale = []
    for page in PAGES:
        p = os.path.join(ROOT, page)
        src = open(p, encoding='utf-8').read()
        def fix(m):
            want = digest(m.group(2))
            if want != m.group(3):
                stale.append(page + ' → /' + m.group(2))
            return m.group(1) + '/' + m.group(2) + '?v=' + want + m.group(1)
        out = REF.sub(fix, src)
        if not check and out != src:
            open(p, 'w', encoding='utf-8').write(out)
    for s in stale:
        print(('périmée : ' if check else 'mise à jour : ') + s)
    if check and stale:
        sys.exit(1)

if __name__ == '__main__':
    main('--check' in sys.argv[1:])
