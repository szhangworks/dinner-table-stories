"""Rebuild the site from the Obsidian notes.

    python build.py         only notes with on_table ticked (use this before publishing)
    python build.py --all   every note that has a picture, for looking at locally

The notes are only read, never changed. Reaches the site: title, size, maker, date, source, Link,
sub-label, "Label", "Text", "Additional Reading", the pictures, and WHICH objects are connected.
Never reaches the site: the words after a connection, "My notes", any other section (such as "Image Effect"), %% comments %%.
"""
import hashlib, html, json, math, re, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image, ImageChops, ImageFilter, ImageOps

SHOWN = ('label', 'text', 'additional reading')       # the only sections visitors see

HERE = Path(__file__).resolve().parent
TABLE = HERE / '../../WhereAreYouFromFrom_obsidian/Table'
ART = HERE / '../Table objects'
IMG = HERE / 'img'
ALL = '--all' in sys.argv
cfg = json.loads((HERE / 'layout.json').read_text(encoding='utf8'))
warnings, written = [], set()
CACHE = HERE / '.cache.json'                       # so that unchanged pictures are not made again
cache = json.loads(CACHE.read_text(encoding='utf8')) if CACHE.exists() else {}
pool = ThreadPoolExecutor(6)
jobs = []

clean = lambda name: re.sub(r'^z_', '', name.strip())


def slug(name):
    s = re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')
    return s or 'object-' + hashlib.md5(name.encode()).hexdigest()[:6]


def read_note(path):
    text = path.read_text(encoding='utf8').replace('\r\n', '\n')
    props, body = {}, text
    m = re.match(r'---\n(.*?)\n---\n?(.*)', text, re.S)
    if m:
        body = m[2]
        for line in m[1].split('\n'):
            p = re.match(r'([\w-]+):\s*(.*)$', line)
            if p:
                props[p[1].lower()] = p[2].strip().strip('"\'')
    body = re.sub(r'%%.*?(%%|\Z)|<!--.*?(-->|\Z)', '', body, flags=re.S)
    sections = {}
    for part in re.split(r'^#{1,2} +', body, flags=re.M)[1:]:
        head, _, rest = part.partition('\n')
        sections[head.strip().lower()] = rest.strip()
    return props, sections, text


def inline(t):
    """The little Markdown the notes use, as safe HTML."""
    keep = []

    def link(url, label):
        keep.append(f'<a href="{html.escape(url)}" target="_blank" rel="noopener">{html.escape(label)}</a>')
        return f'\0{len(keep) - 1}\0'
    t = re.sub(r'!\[\[.*?\]\]|!\[.*?\]\(.*?\)', '', t)
    t = re.sub(r'\[\[(?:[^\]|]*\|)?([^\]]*)\]\]', lambda m: clean(m[1]), t)
    t = re.sub(r'\[([^\]]+)\]\((https?://[^\s)]+)\)', lambda m: link(m[2], m[1]), t)
    t = re.sub(r'https?://[^\s<>]*[^\s<>.,;:!?)\]”"\']', lambda m: link(m[0], m[0]), t)
    t = html.escape(t, quote=False)
    t = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', t)
    t = re.sub(r'(?<!\w)([*_])(\S(?:.*?\S)?)\1(?!\w)', r'<em>\2</em>', t)
    return re.sub(r'\0(\d+)\0', lambda m: keep[int(m[1])], t)


def to_html(t):
    return ''.join('<p>' + inline(p.strip()).replace('\n', '<br>') + '</p>'
                   for p in re.split(r'\n\s*\n', t) if p.strip())


def picture(src, name, sizes):
    """Small WebP copies. Pixels are pasted on a new canvas, so no metadata comes along."""
    files = [f'{name}{s}.webp' for s in sizes]
    written.update(files)
    key = f'{Path(src).name} {Path(src).stat().st_mtime_ns} {sizes}'
    if name in cache and cache[name][0] == key and all((IMG / f).exists() for f in files):
        return cache[name][1]
    Image.MAX_IMAGE_PIXELS = None
    im = ImageOps.exif_transpose(Image.open(src))
    im = im.convert('RGBA' if im.mode in ('RGBA', 'LA', 'P') else 'RGB')
    for suffix, longest in sizes.items():
        c = im.copy()
        c.thumbnail((longest, longest), Image.LANCZOS)
        out = Image.new(c.mode, c.size)
        out.paste(c)
        jobs.append(pool.submit(out.save, IMG / f'{name}{suffix}.webp', quality=82, method=4))
    cache[name] = [key, round(im.width / im.height, 4)]
    return cache[name][1]


def sharp(src, name, close):
    Image.MAX_IMAGE_PIXELS = None
    with Image.open(src) as im:
        if max(im.size) <= 1700:
            return {}
    close.append(name)
    return {'-l': 2600}


def shade(src, name):
    """The dotted shadow under a dish, made from the dish's own outline."""
    a = Image.open(src).convert('RGBA').getchannel('A').resize((1200, 1200))
    disc = Image.new('L', (1440, 1440), 0)
    disc.paste(a, (120, 120))
    disc = disc.filter(ImageFilter.GaussianBlur(26))
    step, dot = 12, Image.new('L', (12, 12))
    dot.putdata([int(127.5 + 63 * (math.cos(math.tau * (x + y) / step) + math.cos(math.tau * (x - y) / step)))
                 for y in range(step) for x in range(step)])
    screen = Image.new('L', disc.size)
    for y in range(0, 1440, step):
        for x in range(0, 1440, step):
            screen.paste(dot, (x, y))
    mask = ImageChops.add(disc, screen, 1, -255).point(lambda v: 235 if v > 0 else 0)
    out = Image.new('RGBA', disc.size, (28, 8, 5, 0))
    out.putalpha(mask)
    out.save(IMG / f'{name}-shade.webp', quality=80, method=4)
    written.add(f'{name}-shade.webp')


def fingerprint(sections):
    """For pictures made from the words under "Image Effect": tells when those words change."""
    t = re.sub(r'(?m)^- \[.*', '', sections.get('image effect', ''))
    return hashlib.md5(' '.join(t.split()).encode()).hexdigest()[:8]


def find_image(value):
    m = re.search(r'\[\[([^\]|]+)', value or '')
    if not m:
        return None
    p = TABLE / 'Images' / m[1].strip()
    if not p.exists():
        warnings.append(f'picture not found: {m[1]}')
        return None
    return p


def public_source(s):
    """Working remarks ("Soybean.pptx, slide 10", "... needed") are not a source for visitors."""
    s = re.sub(r'Soybean\.pptx, slide \d+\.?\s*', '', s or '')
    return re.sub(r'(^|(?<=\. ))[^.]*\bneeded\.?$', '', s).strip()


# ---- read ----
IMG.mkdir(exist_ok=True)
notes = {}
for path in sorted((TABLE / 'Objects').glob('*.md')):
    notes[clean(path.stem)] = read_note(path)

chosen, todo = [], []
for name, (props, sections, _) in notes.items():
    if re.search(r'needed', props.get('source', ''), re.I):
        todo.append(f'{name}: {props["source"]}')
    if not ALL and props.get('on_table', '').lower() != 'true':
        continue
    c = cfg['objects'].get(name, {})
    if not ('quote' in c or 'madeFrom' in c or find_image(props.get('image'))):
        warnings.append(f'left out, no picture yet: {name}')
        continue
    chosen.append(name)

order = list(cfg['objects'])                             # listed first = lowest in the pile
chosen.sort(key=lambda n: order.index(n) if n in order else 999)
lower = {n.lower(): n for n in notes}
pairs = set()
for name, (_, sections, _) in notes.items():
    for line in sections.get('connections', '').split('\n'):
        m = re.match(r'\s*[-*]?\s*\[\[([^\]|#]*)', line)     # only the link itself, nothing after it
        if not m or not m[1].strip():
            continue
        other = lower.get(clean(m[1]).lower())
        if other:
            pairs |= {(name, other), (other, name)}
        elif slug(m[1]) not in [d['id'] for d in cfg['dishes']]:
            warnings.append(f'{name} is connected to "{m[1]}", which has no note')

# ---- write ----
objects, credits = [], []
for name in chosen:
    props, sections, _ = notes[name]
    c, sid = cfg['objects'].get(name, {}), slug(name)
    close = []                                          # pictures with an extra sharp copy for looking closely
    size = props.get('size', '').upper()
    back = sections.get('text', '')
    if 'text' not in sections:
        sys.exit(f'STOP, no "## Text" heading in the note: {name}. Do not publish.')
    if not back:
        warnings.append(f'no text yet: {name}')
    label = sections.get('label', '')
    if re.fullmatch(r'check link\.?', label, re.I):         # a reminder, not a label
        warnings.append(f'the label only says "{label}", so it is not shown: {name}')
        label = ''
    o = {'id': sid, 'title': name, 'size': size if size in ('S', 'M', 'L') else c.get('sizeIfEmpty', 'M'),
         'label': to_html(label), 'text': to_html(back),
         'reading': to_html(sections.get('additional reading', '')), 'links': [slug(n) for n in chosen if (name, n) in pairs],
         'dish': slug(props['dish']) if props.get('dish') else cfg['dishes'][0]['id']}
    for k in ('x', 'y', 'width', 'turn', 'look', 'quote'):
        if k in c:
            o[k] = c[k]
    effect = slug(props['effect']) if props.get('effect') else ''
    if effect and (HERE / 'effects' / f'{effect}.js').exists():
        o['effect'] = effect
    elif effect:
        warnings.append(f'the effect "{props["effect"]}" does not exist yet, shown as normal: {name}')
    if 'madeFrom' in c and c['madeFrom'] != fingerprint(sections):
        warnings.append(f'the words on the paper changed in the note, the picture must be made again: {name}')
    if 'quote' in c:
        o['ratio'] = round(600 / 172, 4)
        if c['quote'] not in back:
            warnings.append(f'the sentence on the paper strip is no longer in the note: {name}')
    else:
        src = ART / c['art'] if 'art' in c else find_image(props['image'])
        o['ratio'] = picture(src, sid, {'': 1600, '-s': 900} | sharp(src, sid, close))
    sub = find_image(props.get('sub-image'))
    if sub:
        art = cfg['subImages'].get(sub.name, {}).get('art')
        src = ART / art if art else sub
        o['sub'] = picture(src, sid + '-2', {'': 1400} | ({} if c.get('keepSubWithText') else sharp(src, sid + '-2', close)))
        if props.get('sub-label'):
            o['subLabel'] = inline(props['sub-label'])
        o['subAlone'] = not c.get('keepSubWithText')       # may it fill the screen without the text?
    if close:
        o['sharp'] = close
    words = len(re.sub(r'https?://\S+', '', back).split())
    if words > 100:
        warnings.append(f'{words} words, the text scrolls: {name}')
    objects.append(o)
    line = ', '.join(html.escape(x) for x in (props.get('maker'), props.get('date')) if x)
    src = inline(public_source(props.get('source')))
    url = props.get('link', '')
    if re.match(r'https?://\S+$', url):
        src += (' ' if src else '') + inline(url)
    credits.append(f'<li><strong>{html.escape(name)}</strong>' + (f'<br>{line}' if line else '')
                   + (f'<br>{src}' if src else '') + '</li>')

dishes = [{'id': d['id'], 'title': d['title'],
           'ratio': picture(HERE / d['image'], 'dish-' + d['id'], {'': 1500, '-s': 800})} for d in cfg['dishes']]
for d in cfg['dishes']:
    shade(HERE / d['image'], 'dish-' + d['id'])
picture(ART / 'table wood.jpg', 'table', {'': 2400})

for j in jobs:
    j.result()
CACHE.write_text(json.dumps(cache), encoding='utf8')

data = 'window.TABLE = ' + json.dumps({'dishes': dishes, 'objects': objects}, ensure_ascii=False, indent=1) + ';\n'
(HERE / 'data.js').write_text(data, encoding='utf8')
page = (HERE / 'credits.template.html').read_text(encoding='utf8')
(HERE / 'credits.html').write_text(page.replace('<!--SOURCES-->', '\n'.join(credits)), encoding='utf8')
for f in IMG.iterdir():
    if f.name not in written:
        f.unlink()

# ---- check that nothing private got out ----
def runs(text, n=5):
    """Every run of five words, never across a tag, a quotation mark or a line."""
    found = set()
    for piece in re.split(r'<[^>]+>|["\n]', html.unescape(text)):
        w = re.findall(r'\w+', piece.lower())
        found |= {' '.join(w[i:i + n]) for i in range(len(w) - n + 1)}
    return found


public, private = runs('\n'.join(list(notes) + [c.get('quote', '') for c in cfg['objects'].values()])), {}
for name in chosen:
    props, sections, _ = notes[name]
    public |= runs('\n'.join(sections.get(k, '') for k in SHOWN)) | runs('\n'.join(props.values()))
    public |= runs(', '.join(props.get(k, '') for k in ('maker', 'date')))
for name, (props, sections, text) in notes.items():
    hidden = [text] if name not in chosen else [v for k, v in sections.items() if k not in SHOWN]
    for h in hidden:
        for r in runs(re.sub(r'!?\[\[.*?\]\]', '\n', h)):
            private.setdefault(r, name)
leaks = set()
for f in HERE.rglob('*'):
    if f.suffix in ('.js', '.html', '.json', '.css', '.md', '.py') and '.git' not in f.parts and f != CACHE:
        for r in runs(f.read_text(encoding='utf8')):
            if r in private and r not in public:
                leaks.add(f'{f.name}: "{r}" (from {private[r]})')

print(f'{len(objects)} objects on the table' + (' (ALL notes, not only the ticked ones)' if ALL else ''))
for w in dict.fromkeys(warnings):
    print('  note:', w)
if todo:
    print('Still need a source or record:')
    for t in todo:
        print('  -', t)
if leaks:
    print('STOP, private text found in the site. Do not publish:')
    for l in sorted(leaks):
        print('  !', l)
    sys.exit(1)
print('Private text check: clean')
