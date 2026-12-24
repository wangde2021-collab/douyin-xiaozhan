"""Build compact, cleaned runtime vocabulary JSON from data/kaoyan-words.json & data/ielts-words.json.
Produces src/data/vocab-full.json with all 4,356 Kaoyan + 3,627 IELTS words.
"""
import json
import os
import re
import unicodedata

POS_RE = re.compile(
    r'\b(?:vt|vi|v|n|adj|adv|prep|conj|pron|num|art|int|aux|modal|pl|abbr)\.'
    r'(?:\s*/\s*(?:vt|vi|v|n|adj|adv|prep|conj|pron|num|art|int|aux|modal|pl|abbr)\.)*\s*'
)

def norm(s: str) -> str:
    s = unicodedata.normalize('NFKC', s or '').strip()
    return re.sub(r'\s+', ' ', s)

def wrap_ipa(s: str) -> str:
    s = norm(s)
    if not s:
        return ''
    s = s.strip('/')
    return f'/{s}/'

def clean_pos_and_zh(raw_m: str, raw_pos: str = ''):
    m = norm(raw_m)
    pos = norm(raw_pos)
    if not pos:
        match = POS_RE.match(m)
        if match:
            pos = match.group(0).strip().replace(' ', '')
            if len(pos) > 10:
                pos = pos.split('.')[0] + '.'
    if not pos:
        pos = 'n.'

    # Replace inline POS markers with semicolons so senses stay cleanly separated
    body = POS_RE.sub('；', m)
    body = re.sub(r'\([^)]*\)', '', body)
    body = re.sub(r'（[^）]*）', '', body)
    body = re.sub(r'\[[^\]]*\]', '', body)
    body = body.strip(' ；;，,、。')

    parts = [p.strip(' ；;，,、。') for p in re.split(r'[；;，,]', body) if p.strip(' ；;，,、。')]
    if not parts:
        parts = [m[:10]]

    short = parts[0]
    if len(short) > 8:
        sub = [x.strip() for x in short.split('、') if x.strip()]
        short = sub[0][:8] if sub else short[:8]
    elif len(parts) > 1 and len(short) + 1 + len(parts[1]) <= 8:
        short = f'{short}；{parts[1]}'

    # Richer meaning for bottom prompt card / review modal (up to ~26 chars)
    full_zh = '；'.join(parts[:3])
    if len(full_zh) > 26:
        full_zh = '；'.join(parts[:2])[:26]

    return pos, short, full_zh

def main():
    base = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    with open(os.path.join(base, 'data', 'kaoyan-words.json'), encoding='utf-8') as f:
        kaoyan_raw = json.load(f)
    with open(os.path.join(base, 'data', 'ielts-words.json'), encoding='utf-8') as f:
        ielts_raw = json.load(f)

    # Kaoyan: put 基础词 (2500) before 必考词 (1856) so difficulty ramps naturally
    kaoyan_sorted = sorted(kaoyan_raw, key=lambda x: (0 if x.get('tier') == '基础词' else 1, int(x.get('lesson', 0))))
    kaoyan_out = []
    for x in kaoyan_sorted:
        en = norm(x['word'])
        pos, short_zh, full_zh = clean_pos_and_zh(x['meaning'])
        ipa = wrap_ipa(x.get('phonetic_uk') or x.get('phonetic_us') or '')
        tag = norm(x.get('category') or x.get('tier') or '')
        # Compact tuple: [en, shortZh, pos, ipa, fullZh, tag]
        kaoyan_out.append([en, short_zh, pos, ipa, full_zh, tag])

    # IELTS: sorted by lesson / id (1..182 lessons, 3627 words)
    ielts_sorted = sorted(ielts_raw, key=lambda x: (int(x.get('lesson', 0)), int(x.get('id', 0))))
    ielts_out = []
    for x in ielts_sorted:
        en = norm(x['w'])
        pos, short_zh, full_zh = clean_pos_and_zh(x['m'], x.get('pos', ''))
        ipa = wrap_ipa(x.get('p', ''))
        tag = norm(x.get('group') or f"第{x.get('lesson', '')}课")
        ielts_out.append([en, short_zh, pos, ipa, full_zh, tag])

    out_path = os.path.join(base, 'src', 'data', 'vocab-full.json')
    payload = {'kaoyan': kaoyan_out, 'ielts': ielts_out}
    with open(out_path, 'w', encoding='utf-8') as f:
        json.dump(payload, f, ensure_ascii=False, separators=(',', ':'))

    size_kb = os.path.getsize(out_path) / 1024
    print(f'Wrote {out_path}: kaoyan={len(kaoyan_out)}, ielts={len(ielts_out)}, size={size_kb:.1f} KB')
    assert len(kaoyan_out) == 4356
    assert len(ielts_out) == 3627
    assert all(row[0] and row[1] for row in kaoyan_out + ielts_out)

if __name__ == '__main__':
    main()
