#!/usr/bin/env python3
"""Régénère bundle.json (liste des fichiers embarqués + empreintes SHA-256). À lancer avant chaque mise à jour du site."""
import json, hashlib, time, sys
d = json.load(open('bundle.json'))
files = list(d['files'])
for extra in sys.argv[1:]:
    if extra not in files: files.append(extra)
out = {'v': time.strftime('%Y%m%d%H%M%S', time.gmtime()), 'minNative': d.get('minNative', 1), 'files': {}}
for f in sorted(files, key=lambda x: (x.count('/'), x)):
    out['files'][f] = hashlib.sha256(open(f, 'rb').read()).hexdigest()
json.dump(out, open('bundle.json', 'w'), separators=(',', ':'))
print(out['v'], len(out['files']), 'fichiers')
