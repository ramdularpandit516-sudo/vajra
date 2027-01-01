# -*- coding: utf-8 -*-
"""Code-rendered course videos for Vajra 5.1 Tagra with particle FX + Gemini TTS."""
import os, sys, io, json, math, time, wave, base64, subprocess, hashlib
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import requests
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import imageio_ffmpeg

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
LANG = os.environ.get('VAJRA_LANG', 'en').lower()
if LANG == 'hi':
    from video_defs_hi import VIDEOS, BY_ID
else:
    from video_defs import VIDEOS, BY_ID

import tempfile
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT_DIR = os.path.join(ROOT, 'course', 'videos')
TMP = os.path.join(tempfile.gettempdir(), 'vajra-video-work')
AUDIO = os.path.join(TMP, 'audio')
os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(AUDIO, exist_ok=True)

W, H, FPS = 1280, 720, 30
SR = 24000
FONT_DIR = r'C:\Windows\Fonts'
if LANG == 'hi':
    # Devanagari: Mangal renders cleanly with Pillow (explicit halant, no shaping engine needed)
    REG = os.path.join(FONT_DIR, 'mangal.ttf')
    BOLD = os.path.join(FONT_DIR, 'mangalb.ttf')
    SEMI = os.path.join(FONT_DIR, 'mangalb.ttf')
else:
    REG = os.path.join(FONT_DIR, 'segoeui.ttf')
    BOLD = os.path.join(FONT_DIR, 'segoeuib.ttf')
    SEMI = os.path.join(FONT_DIR, 'seguisb.ttf')
MONO = os.path.join(FONT_DIR, 'consola.ttf')
MONOB = os.path.join(FONT_DIR, 'consolab.ttf')

WHITE = (236, 242, 255)
MUTED = (154, 169, 198)
DIM = (176, 190, 222)
BG_APPROX = np.array([8, 12, 26], float)

_font_cache = {}
def F(path, size):
    key = (path, int(size))
    if key not in _font_cache:
        _font_cache[key] = ImageFont.truetype(path, int(size))
    return _font_cache[key]

def luma_table(k):
    k = max(0.0, min(1.0, k))
    return bytes(int(i * k) for i in range(256))

def ease_out(p):
    p = max(0.0, min(1.0, p))
    return 1 - (1 - p) ** 3

def wrap(text, fnt, maxw):
    words = text.split(' ')
    lines, cur = [], ''
    for w in words:
        t = (cur + ' ' + w).strip()
        if fnt.getlength(t) <= maxw or not cur:
            cur = t
        else:
            lines.append(cur); cur = w
    if cur:
        lines.append(cur)
    return lines

def rounded(draw, box, radius, fill=None, outline=None, width=1):
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)

def gradient_text(text, fnt, colors):
    bbox = fnt.getbbox(text)
    pad = 16
    w = bbox[2] - bbox[0] + pad * 2
    h = bbox[3] - bbox[1] + pad * 2
    mask = Image.new('L', (w, h), 0)
    ImageDraw.Draw(mask).text((pad - bbox[0], pad - bbox[1]), text, font=fnt, fill=255)
    xs = np.linspace(0, 1, w)
    stops = len(colors) - 1
    cols = np.zeros((h, w, 3), float)
    for c in range(3):
        pos = xs * stops
        seg = np.clip(pos.astype(int), 0, stops - 1)
        frac = pos - seg
        vals = np.array([colors[s][c] for s in range(stops + 1)], float)
        row = vals[seg] * (1 - frac) + vals[np.minimum(seg + 1, stops)] * frac
        cols[:, :, c] = row[None, :]
    img = Image.fromarray(cols.astype(np.uint8), 'RGB').convert('RGBA')
    img.putalpha(mask)
    return img, w, h

def paste_center_rgba(base, tile, cx, y):
    x = int(cx - tile.width / 2)
    base.alpha_composite(tile, (max(0, x), int(y)))

# ------------------------------------------------------------------ TTS
def tts_path(vid, idx):
    return os.path.join(AUDIO, '%s_%02d.wav' % (vid, idx))

_last_tts = [0.0]
TTS_GAP = 5.2
_gemini_dead = [False]
TTS_MODE = os.environ.get('VAJRA_TTS', '').lower()  # 'edge' forces fallback voice

def edge_tts_to_wav(narration, path):
    """Fallback TTS (Microsoft Edge neural voice) -> 24 kHz mono s16 WAV."""
    import asyncio
    import edge_tts
    mp3 = path + '.mp3'
    async def run():
        voice = os.environ.get('VAJRA_EDGE_VOICE', 'hi-IN-SwaraNeural' if LANG == 'hi' else 'en-US-AriaNeural')
        c = edge_tts.Communicate(narration, voice, rate='+4%')
        await c.save(mp3)
    asyncio.run(run())
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    rc = subprocess.run([ffmpeg, '-y', '-loglevel', 'error', '-i', mp3, '-ac', '1', '-ar', str(SR), '-c:a', 'pcm_s16le', path]).returncode
    try:
        os.remove(mp3)
    except Exception:
        pass
    return rc == 0 and os.path.exists(path) and os.path.getsize(path) > 2000

def gen_tts(vid, idx, narration):
    path = tts_path(vid, idx)
    if os.path.exists(path) and os.path.getsize(path) > 2000:
        return True
    if TTS_MODE == 'edge' or _gemini_dead[0]:
        ok = edge_tts_to_wav(narration, path)
        print('  TTS %s#%d %s edge' % (vid, idx, 'ok' if ok else 'FAILED'), flush=True)
        return ok
    key = os.environ.get('GEMINI_API_KEY')
    if not key:
        _gemini_dead[0] = True
        ok = edge_tts_to_wav(narration, path)
        print('  TTS %s#%d %s edge (no key)' % (vid, idx, 'ok' if ok else 'FAILED'), flush=True)
        return ok
    url = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=' + key
    if LANG == 'hi':
        prompt = ('Read this Hindi narration in Hindi, as a warm, clear, upbeat, friendly coding teacher, natural pace, '
                  'with energy and a smile. Keep English tech words (Vajra, Runner, VS Code, WebM) pronounced naturally:\n' + narration)
    else:
        prompt = ('Read this as a warm, clear, upbeat, friendly coding teacher, natural pace, '
                  'with energy and a smile:\n' + narration)
    body = {
        'contents': [{'parts': [{'text': prompt}]}],
        'generationConfig': {
            'responseModalities': ['AUDIO'],
            'speechConfig': {'voiceConfig': {'prebuiltVoiceConfig': {'voiceName': 'Kore'}}},
        },
    }
    for attempt in range(8):
        wait = _last_tts[0] + TTS_GAP - time.time()
        if wait > 0:
            time.sleep(wait)
        _last_tts[0] = time.time()
        try:
            r = requests.post(url, json=body, timeout=180)
            if r.status_code == 429:
                daily = ('per day limit' in r.text) or ('Free Tier' in r.text and 'per day' in r.text)
                delay = 20 + attempt * 10
                try:
                    import re as _re
                    mm = _re.search(r'retry in ([0-9hms.]+)', r.text) or _re.search(r'"retryDelay"\s*:\s*"(\d+)s"', r.text)
                    if mm and mm.group(1).isdigit():
                        delay = max(delay, int(mm.group(1)) + 2)
                except Exception:
                    pass
                if daily or delay > 120:
                    _gemini_dead[0] = True
                    print('  TTS %s#%d Gemini quota exhausted -> fallback Edge neural voice' % (vid, idx), flush=True)
                    ok = edge_tts_to_wav(narration, path)
                    print('  TTS %s#%d %s edge' % (vid, idx, 'ok' if ok else 'FAILED'), flush=True)
                    return ok
                print('  TTS %s#%d 429 -> wait %ds' % (vid, idx, delay), flush=True)
                time.sleep(delay)
                continue
            if r.status_code != 200:
                print('  TTS %s#%d failed status %s' % (vid, idx, r.status_code), flush=True)
                time.sleep(5 + attempt * 4)
                continue
            j = r.json()
            parts = j['candidates'][0]['content']['parts']
            chunks = [base64.b64decode(p['inlineData']['data']) for p in parts if 'inlineData' in p]
            pcm = b''.join(chunks)
            if len(pcm) < 1000:
                continue
            with wave.open(path, 'wb') as w:
                w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
                w.writeframes(pcm)
            print('  TTS %s#%d ok (%.1fs)' % (vid, idx, len(pcm) / 2 / SR), flush=True)
            return True
        except Exception as e:
            print('  TTS %s#%d error %s' % (vid, idx, type(e).__name__), flush=True)
            time.sleep(5 + attempt * 4)
    ok = edge_tts_to_wav(narration, path)
    print('  TTS %s#%d %s edge fallback' % (vid, idx, 'ok' if ok else 'FAILED'), flush=True)
    return ok

def read_wav(path):
    with wave.open(path, 'rb') as w:
        assert w.getnchannels() == 1 and w.getsampwidth() == 2
        if w.getframerate() != SR:
            raise RuntimeError('unexpected sample rate %s' % w.getframerate())
        return np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).copy()

# ------------------------------------------------------------------ background
def make_bg(theme):
    yy, xx = np.mgrid[0:H, 0:W].astype(float)
    ty = (yy / (H - 1))
    top = np.array(theme['top'], float)
    bot = np.array(theme['bottom'], float)
    img = top[None, None, :] * (1 - ty[:, :, None]) + bot[None, None, :] * ty[:, :, None]
    # radial glows
    def glow(cx, cy, rad, color, strength):
        d = np.sqrt(((xx - cx) / rad) ** 2 + ((yy - cy) / rad) ** 2)
        f = np.clip(1 - d, 0, 1) ** 2 * strength
        c = np.array(color, float)
        return f[:, :, None] * c[None, None, :]
    acc = np.array(theme['accent'], float)
    acc2 = np.array(theme['accent2'], float)
    img = img + glow(140, 90, 620, acc, 0.42)
    img = img + glow(W - 120, 110, 560, acc2, 0.22)
    img = img + glow(W * 0.5, H + 160, 760, acc, 0.18)
    # subtle grid dots
    grid = ((xx.astype(int) % 48 == 0) & (yy.astype(int) % 48 == 0)).astype(float)
    img = img + grid[:, :, None] * 14
    img = np.clip(img, 0, 255).astype(np.uint8)
    return Image.fromarray(img, 'RGB')

# ------------------------------------------------------------------ particles
class Particles:
    def __init__(self, seed, theme, n=86):
        rng = np.random.default_rng(seed)
        self.n = n
        self.x = rng.uniform(0, W, n)
        self.y = rng.uniform(0, H, n)
        self.vx = rng.normal(0, 0.42, n)
        self.vy = rng.normal(0, 0.42, n)
        self.r = rng.uniform(1.1, 3.0, n)
        self.ph = rng.uniform(0, 6.283, n)
        palette = [tuple(theme['accent']), tuple(theme['accent2']), (244, 114, 182), (250, 204, 21), (226, 232, 240)]
        self.cols = [palette[i] for i in rng.integers(0, len(palette), n)]
        self.cols_arr = np.array(self.cols, float)

    def draw(self, img, t, boost=1.0):
        self.x += self.vx
        self.y += self.vy
        self.x = np.where(self.x < -20, W + 18, np.where(self.x > W + 20, -18, self.x))
        self.y = np.where(self.y < -20, H + 18, np.where(self.y > H + 20, -18, self.y))
        d = ImageDraw.Draw(img)
        xs, ys = self.x, self.y
        dx = xs[:, None] - xs[None, :]
        dy = ys[:, None] - ys[None, :]
        d2 = dx * dx + dy * dy
        mask = np.triu((d2 < 138 ** 2) & (d2 > 4), 1)
        ii, jj = np.where(mask)
        for i, j in zip(ii, jj):
            if abs(self.x[i] - self.x[j]) > 200 or abs(self.y[i] - self.y[j]) > 150:
                continue
            dist = math.sqrt(d2[i, j])
            a = (1 - dist / 138.0) * 0.42
            mid = (self.cols_arr[i] + self.cols_arr[j]) * 0.5
            col = tuple(int(c) for c in (BG_APPROX * (1 - a) + mid * a))
            d.line([(xs[i], ys[i]), (xs[j], ys[j])], fill=col, width=1)
        for i in range(self.n):
            a = (0.5 + 0.45 * math.sin(t * 2.3 + self.ph[i])) * boost
            a = max(0.12, min(1.0, a))
            c = self.cols[i]
            r = self.r[i]
            for rad, alpha in ((r * 3.2, a * 0.16), (r * 1.8, a * 0.36), (max(0.7, r * 0.72), a * 0.95)):
                col = tuple(int(v) for v in (BG_APPROX * (1 - alpha) + np.array(c, float) * alpha))
                x0, y0 = xs[i] - rad, ys[i] - rad
                d.ellipse([x0, y0, x0 + 2 * rad, y0 + 2 * rad], fill=col)

# ------------------------------------------------------------------ syntax colors
KEYWORDS = set('''let const var set say if elif elseif else then end for in from to while repeat times stop task def function fn with give return class extends new super use as try catch finally throw show scope me true false null and or not is above below otherwise when done give'''.split())
MODULES = set('''anim anim3d plot table matrix sec server web text json math random stats hash encode http db env path os date csv regex crypto web'''.split())
BCOL = (139, 154, 184)

def tokenize_code(line):
    """Return list of (text, color) segments."""
    if line.strip().startswith('//') or line.strip().startswith('#'):
        return [(line, (112, 132, 166))]
    out = []
    i = 0
    n = len(line)
    while i < n:
        ch = line[i]
        if ch == '"':
            j = i + 1
            while j < n:
                if line[j] == '\\':
                    j += 2; continue
                if line[j] == '"':
                    j += 1; break
                j += 1
            out.append((line[i:j], (250, 204, 120)))
            i = j
            continue
        if ch.isdigit():
            j = i + 1
            while j < n and (line[j].isdigit() or line[j] == '.'):
                j += 1
            out.append((line[i:j], (103, 232, 249)))
            i = j
            continue
        if ch.isalpha() or ch == '_':
            j = i + 1
            while j < n and (line[j].isalnum() or line[j] == '_'):
                j += 1
            word = line[i:j]
            if word in KEYWORDS:
                col = (196, 181, 253)
            elif word in MODULES:
                col = (103, 232, 249)
            elif line[j:j + 1] == '(':
                col = (134, 239, 172)
            else:
                col = WHITE
            out.append((word, col))
            i = j
            continue
        out.append((ch, (206, 216, 238)))
        i += 1
    return out

def draw_code_line_tile(line, line_no, fnt, avail_w, max_len_font):
    # compute width for tile
    tw = int(fnt.getlength(line)) + 70
    th = int(fnt.size * 1.62)
    tile = Image.new('RGBA', (max(60, tw), th), (0, 0, 0, 0))
    d = ImageDraw.Draw(tile)
    lh = int(fnt.size * 1.55)
    # line number
    num = str(line_no)
    d.text((0, max(0, (th - lh) // 2)), num, font=fnt, fill=(84, 102, 138, 220))
    x = 44
    for text, col in tokenize_code(line):
        d.text((x, max(0, (th - lh) // 2)), text, font=fnt, fill=col + (255,))
        x += fnt.getlength(text)
    return tile

# ------------------------------------------------------------------ scene builders
def build_intro(scene, theme, audio_dur):
    theme_acc = tuple(theme['accent'])
    theme_acc2 = tuple(theme['accent2'])
    base = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(base)
    d.rectangle([0, 0, W, H], fill=(5, 8, 20, 72))
    # brand
    fb = F(BOLD, 20)
    d.text((64, 40), 'VAJRA 5.1', font=fb, fill=(255, 255, 255, 255))
    d.text((64 + fb.getlength('VAJRA 5.1 ') + 6, 40), 'TAGRA', font=F(SEMI, 18), fill=(34, 211, 238, 255))
    # kicker pill
    fk = F(BOLD, 20)
    kick = scene.get('kicker') or ''
    kw = fk.getlength(kick) + 44
    kx = int(W / 2 - kw / 2)
    rounded(d, [kx, 150, kx + kw, 192], 21, fill=(theme_acc[0], theme_acc[1], theme_acc[2], 44),
            outline=(theme_acc2[0], theme_acc2[1], theme_acc2[2], 200), width=2)
    d.text((W / 2 - fk.getlength(kick) / 2, 158), kick, font=fk, fill=(210, 240, 255, 255))
    # title gradient (autofit)
    title = scene.get('title') or ''
    size = 100
    while size > 52:
        ft = F(BOLD, size)
        if ft.getlength(title) <= 1120:
            break
        size -= 2
    ft = F(BOLD, size)
    gt, gw, gh = gradient_text(title, ft, [(255, 255, 255), (196, 209, 255), (124, 92, 255), (34, 211, 238)])
    paste_center_rgba(base, gt, W / 2, 220)
    # accent line
    ly = 220 + gh - 8
    line_w = 240
    d.rounded_rectangle([W / 2 - line_w / 2, ly, W / 2 + line_w / 2, ly + 6], radius=3, fill=(124, 92, 255, 255))
    d.rounded_rectangle([W / 2, ly, W / 2 + line_w / 2, ly + 6], radius=3, fill=(34, 211, 238, 255))
    # subtitle
    fsub = F(REG, 28)
    sub = scene.get('subtitle') or ''
    slines = wrap(sub, fsub, 980)
    y = ly + 26
    for ln in slines:
        d.text((W / 2 - fsub.getlength(ln) / 2, y), ln, font=fsub, fill=(198, 211, 236, 255))
        y += 38
    # chips row
    chips = scene.get('chips') or []
    if chips:
        fc = F(SEMI, 20)
        gap = 14
        widths = [fc.getlength(c) + 34 for c in chips]
        total = sum(widths) + gap * (len(chips) - 1)
        cx = W / 2 - total / 2
        cy = min(y + 30, 560)
        for c, cw in zip(chips, widths):
            rounded(d, [cx, cy, cx + cw, cy + 44], 22, fill=(255, 255, 255, 16),
                    outline=(255, 255, 255, 54), width=1)
            d.text((cx + 17, cy + 8), c, font=fc, fill=(224, 232, 250, 255))
            cx += cw + gap
    return {'base': base, 'tiles': []}

def build_outro(scene, theme, audio_dur):
    theme_acc = tuple(theme['accent'])
    theme_acc2 = tuple(theme['accent2'])
    base = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(base)
    d.rectangle([0, 0, W, H], fill=(5, 8, 20, 112))
    fk = F(BOLD, 19)
    kick = scene.get('kicker') or 'THANK YOU'
    kw = fk.getlength(kick) + 40
    kx = int(W / 2 - kw / 2)
    rounded(d, [kx, 96, kx + kw, 134], 19, fill=(theme_acc[0], theme_acc[1], theme_acc[2], 44),
            outline=(theme_acc2[0], theme_acc2[1], theme_acc2[2], 190), width=2)
    d.text((W / 2 - fk.getlength(kick) / 2, 103), kick, font=fk, fill=(210, 240, 255, 255))
    title = scene.get('title') or ''
    size = 84
    while size > 44:
        ft = F(BOLD, size)
        if ft.getlength(title) <= 1130:
            break
        size -= 2
    ft = F(BOLD, size)
    gt, gw, gh = gradient_text(title, ft, [(255, 255, 255), (190, 205, 255), (124, 92, 255), (34, 211, 238)])
    paste_center_rgba(base, gt, W / 2, 162)
    y = 162 + gh + 6
    sub = scene.get('subtitle') or ''
    fsub = F(REG, 27)
    for ln in wrap(sub, fsub, 980):
        d.text((W / 2 - fsub.getlength(ln) / 2, y), ln, font=fsub, fill=(194, 208, 234, 255))
        y += 36
    # lines as cards (tiles, sequential reveal)
    tiles = []
    lines = scene.get('lines') or []
    fy = F(SEMI, 23)
    start_y = y + 28
    cy = start_y
    for i, ln in enumerate(lines):
        is_url = 'ramdularpandit' in ln or ln.endswith('.html') or ln.startswith('course.html') or ln.startswith('runner.html')
        fnt = F(MONO, 20) if is_url else fy
        tw = fnt.getlength(ln)
        card_w = min(1080, tw + 76)
        card_h = 58
        x = int(W / 2 - card_w / 2)
        tile = Image.new('RGBA', (int(card_w) + 4, card_h + 4), (0, 0, 0, 0))
        td = ImageDraw.Draw(tile)
        acc = (34, 211, 238) if i % 2 else (124, 92, 255)
        if is_url:
            rounded(td, [2, 2, int(card_w) + 1, card_h + 1], 16, fill=(124, 92, 255, 70),
                    outline=(124, 92, 255, 210), width=2)
            td.text(((card_w + 4 - tw) / 2, 16), ln, font=fnt, fill=(236, 242, 255, 255))
        else:
            rounded(td, [2, 2, int(card_w) + 1, card_h + 1], 16, fill=(12, 18, 36, 215),
                    outline=(255, 255, 255, 42), width=1)
            td.ellipse([22, 24, 34, 36], fill=acc + (255,))
            td.text((50, 14), ln, font=fnt, fill=(228, 236, 252, 255))
        tiles.append({'img': tile, 'x': x, 'y': cy, 't0': 0.55 + i * 0.42, 'dur': 0.35, 'slide': 14})
        cy += card_h + 12
    return {'base': base, 'tiles': tiles}

def build_lesson(scene, theme, audio_dur, vid_title):
    theme_acc = tuple(theme['accent'])
    theme_acc2 = tuple(theme['accent2'])
    base = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(base)
    d.rectangle([0, 0, W, H], fill=(5, 8, 20, 112))
    # add soft top gradient scrim for header readability
    scrim = Image.new('RGBA', (W, 190), (4, 6, 16, 0))
    sa = np.linspace(190, 20, 190).astype(np.uint8)
    arr = np.zeros((190, W, 4), np.uint8)
    arr[:, :, 0] = 4; arr[:, :, 1] = 7; arr[:, :, 2] = 18; arr[:, :, 3] = sa[:, None]
    base.alpha_composite(Image.fromarray(arr, 'RGBA'), (0, 0))
    # header
    kicker = (scene.get('kicker') or '').upper()
    fk = F(BOLD, 17)
    d.text((64, 38), kicker, font=fk, fill=theme_acc2 + (255,))
    title = scene.get('title') or ''
    ft = F(BOLD, 44)
    tlines = wrap(title, ft, 1150)
    ty = 64
    for ln in tlines:
        d.text((64, ty), ln, font=ft, fill=WHITE + (255,))
        ty += 52
    content_top = ty + 14
    content_bottom = 664
    # layout columns
    bullets = scene.get('bullets') or []
    code = scene.get('code')
    has_code = bool(code)
    has_bullets = bool(bullets)
    if has_code and has_bullets:
        bx, bw = 60, 400
        px, pw = 486, 734
    elif has_code:
        bx, bw = 60, 0
        px, pw = 90, 1100
    else:
        bx, bw = 70, 1140
        px, pw = 0, 0
    bullets_tiles = []
    if has_bullets:
        # choose font size that fits
        avail_h = content_bottom - content_top
        chosen = None
        for size in (24, 23, 22, 21, 20, 19, 18, 17, 16):
            fb = F(SEMI, size)
            lh = int(size * 1.42)
            wrapped = [wrap(b, fb, bw - 34) for b in bullets]
            gap = int(size * 0.62)
            total = sum(len(w) * lh for w in wrapped) + gap * (len(wrapped) - 1) + 10
            if total <= avail_h:
                chosen = (fb, size, lh, wrapped, gap)
                break
        if chosen is None:
            fb = F(SEMI, 16); size = 16; lh = int(size * 1.42)
            wrapped = [wrap(b, fb, bw - 34) for b in bullets]; gap = int(size * 0.62)
            chosen = (fb, size, lh, wrapped, gap)
        fb, size, lh, wrapped, gap = chosen
        y = content_top + 6
        total_items = len(wrapped)
        span = max(0.35, min(6.0, audio_dur * 0.58))
        for i, wl in enumerate(wrapped):
            th = len(wl) * lh + 12
            tile = Image.new('RGBA', (int(bw), int(th)), (0, 0, 0, 0))
            td = ImageDraw.Draw(tile)
            acc = theme_acc if i % 2 == 0 else theme_acc2
            # accent bar
            td.rounded_rectangle([2, 6, 7, min(th - 8, 6 + len(wl) * lh - 4)], radius=3, fill=acc + (255,))
            yy = 2
            for ln in wl:
                td.text((24, yy), ln, font=fb, fill=(230, 238, 252, 255))
                yy += lh
            t0 = 0.5 + i * (span / max(1, total_items))
            bullets_tiles.append({'img': tile, 'x': bx, 'y': y, 't0': t0, 'dur': 0.32, 'slide': 14})
            y += th + gap
    code_tiles = []
    if has_code:
        code_lines = code.split('\n')
        max_lines = max(1, len(code_lines))
        # panel
        py = content_top
        ph = content_bottom - py
        rounded(d, [px, py, px + pw, py + ph], 16, fill=(7, 11, 24, 240), outline=(90, 108, 170, 180), width=1)
        # window dots + filename
        for k, col in enumerate([(248, 113, 113), (251, 191, 36), (52, 211, 153)]):
            d.ellipse([px + 18 + k * 20, py + 16, px + 29 + k * 20, py + 27], fill=col + (255,))
        fname = 'terminal' if code.strip().startswith('node vajra') else 'main.vj'
        ff = F(MONO, 15)
        d.text((px + 92, py + 12), fname, font=ff, fill=(130, 146, 178, 255))
        d.line([(px + 1, py + 42), (px + pw - 1, py + 42)], fill=(255, 255, 255, 22), width=1)
        code_top = py + 52
        avail_w = pw - 86
        avail_h = ph - 62
        longest = max(code_lines, key=lambda s: len(s)) if code_lines else ''
        chosen_size = 12
        for size in range(22, 11, -1):
            fm = F(MONO, size)
            lh = int(size * 1.55)
            if fm.getlength(longest) <= avail_w and max_lines * lh <= avail_h:
                chosen_size = size
                break
        fm = F(MONO, chosen_size)
        lh = int(chosen_size * 1.55)
        if fm.getlength(longest) > avail_w:
            chosen_size = max(10, int(chosen_size * avail_w / fm.getlength(longest)))
            fm = F(MONO, chosen_size)
            lh = int(chosen_size * 1.55)
        if max_lines * lh > avail_h:
            lh = max(14, avail_h // max_lines)
        code_x = px + 20
        start_y = code_top + 2
        interval = min(0.17, max(0.045, (audio_dur * 0.72) / max(1, len([l for l in code_lines if l.strip()]))))
        li = 0
        line_tiles_info = []
        fml = F(MONO, chosen_size)
        for n, ln in enumerate(code_lines):
            tile = Image.new('RGBA', (pw - 36, lh + 2), (0, 0, 0, 0))
            td = ImageDraw.Draw(tile)
            num_col = (76, 94, 130, 230)
            td.text((0, 0), str(n + 1), font=fml, fill=num_col)
            x = 38
            for text, col in tokenize_code(ln):
                td.text((x, 0), text, font=fml, fill=col + (255,))
                x += fml.getlength(text)
            if ln.strip():
                t0 = 0.85 + li * interval
                li += 1
            else:
                t0 = 0.85 + li * interval
            code_tiles.append({'img': tile, 'x': code_x, 'y': start_y + n * lh, 't0': t0, 'dur': 0.16, 'slide': 8})
    return {'base': base, 'tiles': bullets_tiles + code_tiles}

# ------------------------------------------------------------------ timeline
def build_video(video_id):
    v = BY_ID[video_id]
    vid = v['id']
    scenes = v['scenes']
    print('== %s: %d scenes, TTS...' % (vid, len(scenes)), flush=True)
    # 1) TTS sequential (rate-limit friendly)
    results = [gen_tts(vid, i, sc['narration']) for i, sc in enumerate(scenes)]
    if not all(results):
        raise RuntimeError('TTS failed for %s' % vid)
    # 2) timeline
    lead, tail = 0.50, 0.95
    tl = []
    t = 0.0
    audio_parts = []
    total_samples = 0
    for i, sc in enumerate(scenes):
        pcm = read_wav(tts_path(vid, i))
        adur = len(pcm) / SR
        raw_len = lead + adur + tail
        nframes = int(math.ceil(raw_len * FPS))
        s_len = nframes / FPS
        tl.append({'scene': sc, 'idx': i, 'start': t, 'len': s_len, 'frames': nframes, 'audio': adur, 'pcm': pcm, 'lead': lead})
        t += s_len
        total_samples = int(round(t * SR))
    # combined wav
    combined = np.zeros(total_samples, dtype=np.int16)
    for item in tl:
        pos = int(round((item['start'] + item['lead']) * SR))
        pcm = item['pcm']
        end = min(total_samples, pos + len(pcm))
        combined[pos:end] = pcm[:end - pos]
    wav_path = os.path.join(TMP, vid + '.wav')
    with wave.open(wav_path, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(combined.tobytes())
    total_dur = t
    total_frames = int(round(total_dur * FPS))
    print('   duration %.1fs (%d frames), building scenes...' % (total_dur, total_frames), flush=True)
    # 3) build static scene assets
    theme = v['theme']
    for item in tl:
        sc = item['scene']
        kind = sc['kind']
        if kind == 'intro':
            assets = build_intro(sc, theme, item['audio'])
        elif kind == 'outro':
            assets = build_outro(sc, theme, item['audio'])
        else:
            assets = build_lesson(sc, theme, item['audio'], v['title'])
        item['base'] = assets['base']
        item['tiles'] = assets['tiles']
    bg = make_bg(theme)
    particles = Particles(1234 + sum(ord(c) for c in vid), theme)
    # gradient caches
    acc = theme['accent']; acc2 = theme['accent2']
    brand_font = F(SEMI, 15)
    right_font = F(REG, 15)
    right_text = v['title'][:60]
    # 4) render function
    def render_frame(t):
        # locate scene
        si = 0
        for k in range(len(tl)):
            if tl[k]['start'] <= t < tl[k]['start'] + tl[k]['len']:
                si = k
                break
        else:
            si = len(tl) - 1 if t >= tl[-1]['start'] + tl[-1]['len'] else 0
        item = tl[si]
        local = t - item['start']
        sc = item['scene']
        frame = bg.copy()
        boost = 1.22 if sc['kind'] == 'intro' else (1.0 if sc['kind'] == 'outro' else 0.92)
        particles.draw(frame, t, boost=boost)
        ov = item['base'].copy()
        for tile in item['tiles']:
            el = local - tile['t0']
            if el <= 0:
                continue
            p = min(1.0, el / tile['dur'])
            e = ease_out(p)
            img = tile['img']
            if e < 0.999:
                timg = img.copy()
                timg.putalpha(timg.getchannel('A').point(luma_table(e)))
                del img
                img = timg
            yoff = int((1 - e) * tile['slide'])
            x, y = int(tile['x']), int(tile['y'] + yoff)
            if y < 0:
                y = 0
            if y + img.height > H:
                img = img.crop((0, 0, img.width, H - y))
            if img.height > 0:
                ov.alpha_composite(img, (x, y))
        # fade in/out
        k = 1.0
        fin, fout = 0.42, 0.26
        if local < fin:
            k = min(k, local / fin)
        rem = item['len'] - local
        if rem < fout:
            k = min(k, rem / fout)
        if k < 0.999:
            ov.putalpha(ov.getchannel('A').point(luma_table(max(0.0, k))))
        frame.paste(ov.convert('RGB'), (0, 0), ov.getchannel('A'))
        # footer + progress
        dr = ImageDraw.Draw(frame)
        dr.text((64, 676), 'Vajra 5.1  Tagra', font=brand_font, fill=(138, 154, 186))
        rt_w = right_font.getlength(right_text)
        dr.text((W - 64 - rt_w, 676), right_text, font=right_font, fill=(118, 132, 162))
        bar_y = 704
        dr.rounded_rectangle([64, bar_y, W - 64, bar_y + 4], radius=2, fill=(32, 43, 74))
        frac = max(0.0, min(1.0, t / total_dur))
        fx = int(64 + (W - 128) * frac)
        if fx > 68:
            dr.rounded_rectangle([64, bar_y, fx, bar_y + 4], radius=2, fill=(124, 92, 255))
            dr.ellipse([fx - 6, bar_y - 4, fx + 6, bar_y + 8], fill=(34, 211, 238))
        return frame
    # poster
    poster_t = min(2.4, tl[0]['len'] * 0.6)
    poster = render_frame(poster_t)
    poster_path = os.path.join(OUT_DIR, vid + '.jpg')
    poster.save(poster_path, 'JPEG', quality=88, optimize=True)
    # 5) encode
    mp4_path = os.path.join(OUT_DIR, vid + '.mp4')
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    cmd = [ffmpeg, '-y', '-loglevel', 'error',
           '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '%dx%d' % (W, H), '-r', str(FPS), '-i', '-',
           '-i', wav_path,
           '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p',
           '-c:a', 'aac', '-ar', '44100', '-ac', '1', '-b:a', '112k',
           '-shortest', '-movflags', '+faststart', mp4_path]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.PIPE)
    t0 = time.time()
    try:
        for f in range(total_frames):
            t = f / FPS
            img = render_frame(t)
            proc.stdin.write(img.tobytes())
            if f % 300 == 0 and f > 0:
                el = time.time() - t0
                print('   %s frame %d/%d (%.0fs elapsed)' % (vid, f, total_frames, el), flush=True)
        proc.stdin.close()
        err = proc.stderr.read().decode('utf-8', 'replace')
        rc = proc.wait()
        if rc != 0:
            raise RuntimeError('ffmpeg failed: ' + err[:500])
    except Exception:
        try:
            proc.kill()
        except Exception:
            pass
        raise
    size_mb = os.path.getsize(mp4_path) / (1024 * 1024)
    meta = {'id': vid, 'title': v['title'], 'module': v['module'], 'duration': total_dur, 'file': 'course/videos/%s.mp4' % vid,
            'poster': 'course/videos/%s.jpg' % vid, 'poster_t': poster_t, 'size_mb': round(size_mb, 2),
            'scenes': [{'idx': it['idx'], 'start': round(it['start'], 2), 'len': round(it['len'], 2)} for it in tl]}
    with open(os.path.join(TMP, vid + '.json'), 'w', encoding='utf-8') as fh:
        json.dump(meta, fh, ensure_ascii=False, indent=1)
    print('DONE %s: %.1fs %.2f MB -> %s (render %.0fs)' % (vid, total_dur, size_mb, mp4_path, time.time() - t0), flush=True)
    return meta

if __name__ == '__main__':
    vid = sys.argv[1]
    if vid == 'all':
        allmeta = [build_video(v['id']) for v in VIDEOS]
        print('ALL DONE', [m['id'] for m in allmeta])
    elif vid == 'tts':
        only = sys.argv[2:] if len(sys.argv) > 2 else [v['id'] for v in VIDEOS]
        ok = True
        for v in VIDEOS:
            if v['id'] not in only:
                continue
            print('== TTS %s (%d scenes)' % (v['id'], len(v['scenes'])), flush=True)
            for i, sc in enumerate(v['scenes']):
                if not gen_tts(v['id'], i, sc['narration']):
                    ok = False
                    print('!! failed %s#%d' % (v['id'], i), flush=True)
        print('TTS_DONE ok=%s' % ok, flush=True)
        sys.exit(0 if ok else 1)
    else:
        build_video(vid)
