#!/usr/bin/env python3
"""Koddaki t('...') / _t('...') metinlerinden İngilizce sözlükte (src/i18n/en.ts) karşılığı olmayanları listeler.
Kullanım: python3 scripts/ceviri-kontrol.py"""
import glob, re, sys
en = open('src/i18n/en.ts', encoding='utf8').read()
keys = set()
for m in re.finditer(r"^\s*(?:'((?:[^'\\]|\\.)*)'|\"((?:[^\"\\]|\\.)*)\"|([^\s:'\"]+)):", en, re.M):
    k = m.group(1) or m.group(2) or m.group(3)
    if k: keys.add(k.replace("\\'", "'"))
used = set()
for f in glob.glob('src/**/*.ts*', recursive=True) + ['src/pages/home/homeLegacy.js']:
    if f.endswith('en.ts') or f.endswith('i18n/index.ts'): continue
    s = open(f, encoding='utf8').read()
    for m in re.finditer(r"\b_?t\(\s*(?:'((?:[^'\\]|\\.)*)'|\"((?:[^\"\\]|\\.)*)\")", s):
        used.add((m.group(1) if m.group(1) is not None else m.group(2)).replace("\\'", "'"))
used |= set(re.findall(r'\{\{([^}@][^}]*)\}\}', open('src/pages/home/homeMarkup.html', encoding='utf8').read()))
eksik = sorted(k for k in used if k not in keys)
for k in eksik: print(repr(k))
print(f'{len(eksik)} eksik çeviri', file=sys.stderr)
sys.exit(1 if eksik else 0)
