#!/usr/bin/env python3
"""Check every direct quotation in data/commentary.json against its online source.

Fetches each source once (cached in .cache/), normalises both texts to lowercase
letters only, and looks for every quoted segment (segments are split at "…").
OCR scans that cannot match letter-for-letter are accepted only above a high
similarity threshold and are reported as "ocr". Writes data/verification.json.
"""
import datetime
import difflib
import hashlib
import html
import json
import os
import re
import sys
import unicodedata
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'data')
CACHE = os.path.join(ROOT, '.cache')
UA = 'Mozilla/5.0 (compatible; prepare-the-way quote checker; +https://github.com/krystion/prepare-the-way)'
OCR_THRESHOLD = 0.96
REF = re.compile(r'\b(?:[123] )?[A-Z][a-z]+(?: of [A-Z][a-z]+| [A-Z][a-z]+)? \d+:\d+(?:-\d+)?(?:, ?\d+(?:-\d+)?)*')


def fetch(url):
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, hashlib.sha1(url.encode()).hexdigest())
    if os.path.exists(path) and os.path.getsize(path) > 0:
        with open(path, 'rb') as f:
            return f.read()
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=120) as r:
        body = r.read()
    with open(path, 'wb') as f:
        f.write(body)
    return body


def to_text(raw, kind, joinlines=False):
    s = raw.decode('utf-8', errors='replace')
    if kind == 'html':
        s = re.sub(r'(?is)<(script|style).*?</\1>', ' ', s)
        if joinlines:
            s = re.sub(r'(?i)<br\s*/?>', ' ', s)
        s = re.sub(r'<[^>]+>', ' ', s)
        s = html.unescape(s)
    return re.sub(r'\s+', ' ', s)


def letters(s):
    s = s.replace('æ', 'ae').replace('Æ', 'Ae').replace('œ', 'oe').replace('Œ', 'Oe')
    s = unicodedata.normalize('NFKD', s)
    s = ''.join(ch for ch in s if not unicodedata.combining(ch))
    return re.sub(r'[^a-z]', '', s.lower())


def segments(text):
    return [p for p in (letters(x) for x in re.split(r'…|\.\.\.', text)) if len(p) >= 12]


def find(seg, src, ocr):
    if seg in src:
        return 'exact', 1.0
    if not ocr:
        return 'failed', 0.0
    best = 0.0
    step = 16
    seen = set()
    for off in range(0, max(1, len(seg) - step), step):
        probe = seg[off:off + step]
        pos = src.find(probe)
        while pos != -1 and len(seen) < 400:
            start = max(0, pos - off - 40)
            if start not in seen:
                seen.add(start)
                window = src[start:start + len(seg) + 80]
                sm = difflib.SequenceMatcher(None, seg, window, autojunk=False)
                score = sum(b.size for b in sm.get_matching_blocks()) / len(seg)
                best = max(best, score)
            pos = src.find(probe, pos + 1)
        if best >= 0.995:
            break
    return ('ocr' if best >= OCR_THRESHOLD else 'failed'), round(best, 4)


def main():
    sources = json.load(open(os.path.join(DATA, 'sources.json')))
    entries = json.load(open(os.path.join(DATA, 'commentary.json')))
    readings = json.load(open(os.path.join(DATA, 'readings.json')))
    texts, src_report = {}, {}
    for key, s in sources.items():
        if s.get('kind') == 'summary':
            continue
        try:
            raw = fetch(s['url'])
            t = to_text(raw, s['kind'], s.get('joinlines', False))
            if key.startswith('na-'):
                t = REF.sub(' ', t)
            texts[key] = letters(t)
            src_report[key] = {'ok': True, 'bytes': len(raw)}
        except Exception as e:  # noqa: BLE001
            src_report[key] = {'ok': False, 'error': str(e)[:200]}
    results, failed = {}, []
    for e in entries:
        if e['mode'] != 'quote':
            results[e['id']] = {'status': 'summary'}
            continue
        src = texts.get(e['source'])
        if src is None:
            results[e['id']] = {'status': 'unreachable'}
            failed.append(e['id'])
            continue
        ocr = sources[e['source']].get('ocr', False)
        statuses, scores = [], []
        for seg in segments(e['text']):
            st, sc = find(seg, src, ocr)
            statuses.append(st)
            scores.append(sc)
        status = 'failed' if 'failed' in statuses or not statuses else ('ocr' if 'ocr' in statuses else 'exact')
        results[e['id']] = {'status': status, 'segments': len(statuses), 'min_score': min(scores) if scores else 0}
        if status == 'failed':
            failed.append(e['id'])
    reading_results = {}
    hay = {'isa': 'hay-isa40', 'ps': 'hay-ps84', 'pet': 'hay-2pet3', 'mark': 'hay-mark1'}
    for r in readings['readings']:
        src = texts.get(hay[r['id']], '')
        ok = sum(1 for v in r['verses'] if letters(v['t']) in src)
        reading_results[r['id']] = {'verses': len(r['verses']), 'matched': ok}
        if ok != len(r['verses']):
            failed.append('reading:' + r['id'])
    counts = {}
    for v in results.values():
        counts[v['status']] = counts.get(v['status'], 0) + 1
    report = {
        'generated': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
        'counts': counts,
        'sources': src_report,
        'readings': reading_results,
        'entries': results,
    }
    with open(os.path.join(DATA, 'verification.json'), 'w') as f:
        json.dump(report, f, indent=1)
    print(json.dumps({'counts': counts, 'readings': reading_results}, indent=1))
    if failed:
        print('FAILED:', ', '.join(failed))
        for k, v in src_report.items():
            if not v['ok']:
                print('source error', k, v['error'])
        sys.exit(1)


if __name__ == '__main__':
    main()
