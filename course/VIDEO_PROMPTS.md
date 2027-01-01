# 🎬 Vajra 5.1 — Ready-to-paste prompts for more course videos

These prompts are for creating **extra long-form MP4 lessons** (particles + intro + how-to-run + animated code + voiceover) with Gemini / Veo / Flow or any AI video tool — and for regenerating the exact code-rendered videos on this site.

The 4 videos published on this site were **100% generated from code** (no stock footage, no screen recorder, no paid editor):

| Video | Module | What it teaches |
| --- | --- | --- |
| `course-intro.mp4` | m0 | Welcome, what Vajra is, 3 ways to run, first program |
| `course-basics.mp4` | m1 | Variables, strings, logic, loops, tasks, recursion + Turbo |
| `course-power.mp4` | m4 | Lists, maps, classes, modules, errors, tests & the CLI |
| `course-master.mp4` | m7 | Tables, charts, 2D/cartoon/3D animation, full-stack, security labs |

- Watch them in the **particle video gallery**: [`videos.html`](../videos.html)
- Watch inside their modules: [`course.html#videos`](course.html#videos)
- Manifest for adding more: [`course/videos.js`](videos.js)

---

## 1) ✨ Particle intro — brand / title sting (8–10 s)

Copy into Gemini / Veo / Flow (16:9, 1080p or 720p, with sound ON):

> **Prompt:** Create a 9-second cinematic motion-graphics intro for a programming language called "VAJRA 5.1". Deep navy-black background with a subtle radial violet-to-cyan glow. A field of 80 glowing particles in violet `#7c5cff`, cyan `#22d3ee`, soft pink and warm gold slowly drifts, twinkles, and connects into thin constellation lines. On beat 1, the particles pulse outward from the centre and the bold white title **VAJRA 5.1** fades in with a gradient sweep from white to violet to cyan, with a small pill-shaped tag **"TAGRA · FREE COMPLETE COURSE"** above it and a thin glowing accent line below. A tiny clean footer shows "Vajra 5.1 Tagra". Slow cinematic camera push-in, smooth eased animation, crisp modern tech typography (Inter/Segoe UI Bold), no clutter, no watermark. Music: soft futuristic synth riser with a warm sub-bass hit on the title. End with 0.4 s hold on the title.

## 2) 🎥 Full course lesson — long MP4 (2–4 minutes)

AI video tools generate short clips (5–10 s), so build a long lesson as **one scene per prompt** and join the clips in order (or render in one pass with the code generator below). Paste the **series brief** first, then each scene prompt.

### Series brief (paste once, keep the same style)

> **Series brief:** A friendly, premium programming-course video for "Vajra 5.1 (Tagra)". Visual style: dark navy background `#05070f` with subtle violet/cyan radial glows, 80 floating glowing particles that twinkle and connect into thin constellation lines behind all content, clean modern sans-serif typography (Segoe UI / Inter), code in a dark rounded panel with syntax colours (keywords violet, strings amber, numbers cyan) and line-by-line reveal. Colour accents: violet `#7c5cff`, cyan `#22d3ee`, pink `#f472b6`, gold `#facc15`. Calm, confident, upbeat pacing. Narration: warm clear female voice (Kore), natural teacher energy. Every scene ends with a smooth 0.4 s fade.

### Scene A — Hook & what is Vajra (25–35 s)

> **Prompt:** Inside the series style, open with a centered pill label "THE BIG PICTURE" in cyan. Big bold white title "What is Vajra?" slides up. Four bullet lines appear one by one with a small glowing violet/cyan bar on the left: "English-first language — files end in .vj", "One tiny engine: browser, VS Code, or terminal", "Build charts, animations, 3D, websites and more", "11 modules · 67 lessons · 11 real projects". Particle field drifts behind. Narration (Kore, warm): "Vajra is an English-first programming language. Your files end in dot v j, and programs read almost like plain English. One tiny engine runs everywhere — in your browser, inside VS Code, or in the terminal."

### Scene B — Code animation: first program (30–40 s)

> **Prompt:** Series style. Title "Your first program" at the top left with kicker "SAY HELLO · RUN THIS NOW". On the left, a dark rounded code editor panel with three macOS-style dots and filename `main.vj`. Type/reveal these lines one at a time with soft glow on each new line, syntax-highlighted: `say "Hello, Vajra!"`, `set name "Purav"`, `say "Welcome, ${name}!"`, blank line, `for i from 1 to 3`, `  say "Vajra round " + str(i)`, `end`. As each line lands, its tokens glow briefly. On the right, a glass terminal card shows the output appearing line by line: "Hello, Vajra!", "Welcome, Purav!", "Vajra round 1", "Vajra round 2", "Vajra round 3". Narration: "Here is your first program. Say prints a line. Set stores a value. A for loop counts from one to three and prints each round. Type this in the Runner and press Run — you are already coding."

### Scene C — How to run (25–35 s)

> **Prompt:** Series style. Title "Three ways to run Vajra" with kicker "HOW TO RUN · PICK ONE". Three glass cards slide in from below one after another: (1) globe icon, "Browser Runner — zero install", line "Open runner.html → ▶ Run"; (2) VS Code icon, "VS Code extension", line "Install vajra-lang-5.1.0.vsix → Ctrl+Alt+R"; (3) terminal icon, "Terminal (Node.js 18+)", line "node vajra.js run main.vj". Under them a small pill: "Every course code block has ▶ Run in Runner". Particles react around the cards. Narration: "You can run Vajra in three ways. In your browser with the Runner — zero install. In VS Code — install the extension and press Control Alt R. Or in the terminal — node vajra dot j s run main dot v j."

### Scene D — Animated chart & animation teaser (20–30 s)

> **Prompt:** Series style. Title "What you will build". Left side: an animated SVG-style bar chart rising smoothly with three bars (Jan 42, Feb 58, Mar 77) in violet-to-cyan gradient. Right side: a glowing violet circle and a gold star orbiting each other, drawn in a clean 2D animation canvas frame; small caption "anim.scene → Record WebM". Bottom chip row: "table + plot", "anim + anim3d", "server + db", "sec + scope". Narration: "You will build data dashboards with tables and animated charts, cartoon and 3D animations you can record as WebM video, full-stack websites, and authorized security labs."

### Scene E — Outro / call to action (15–20 s)

> **Prompt:** Series style, particles brighter. Centered pill "READY?" then large gradient title "Start the course now" (white → violet → cyan), subtitle "Everything is free and runs right in your browser". Four rounded cards appear one by one: "course.html — 11 modules, 67 lessons, exercises & projects", "runner.html — run any example live", "Click ▶ Run in Runner on every code block", a highlighted violet URL card "ramdularpandit516-sudo.github.io/vajra/course.html". End with 0.5 s hold. Narration: "Ready? Open course dot h t m l and start with Module zero. Every lesson has runnable code, an exercise with a solution, and a project. Let's learn Vajra!"

### Joining the clips into one long MP4

```bash
# 1. Put clips in order in clips/ (sceneA.mp4, sceneB.mp4, ...)
# 2. Concat with ffmpeg (same resolution + fps)
ffmpeg -f concat -safe 0 -i clips/list.txt -c copy course/videos/my-lesson.mp4
# 3. Optional: fast-start + compress
ffmpeg -i course/videos/my-lesson.mp4 -c:v libx264 -crf 23 -preset medium -c:a aac -b:a 128k -movflags +faststart course/videos/my-lesson-web.mp4
```

Keep each final file **under ~90 MB** (site limit ~1 GB), 1280×720 @ 30 fps, H.264 + AAC.

---

## 3) 🗣️ Gemini TTS narration prompt (for any lesson)

Use with `gemini-2.5-flash-preview-tts` (quality: `gemini-2.5-pro-preview-tts`), voice **Kore**. The API returns 24 kHz mono PCM — wrap it in a WAV and mux with ffmpeg.

The free-tier Gemini TTS quota is **10 requests per day** per project. When quota is exhausted the renderer falls back to Edge neural TTS (`en-US-AriaNeural`) so videos still finish; set `VAJRA_TTS=edge` to force the fallback, or re-run later to upgrade to Gemini voice.

> **Prompt:** Read this as a warm, clear, upbeat, friendly coding teacher, natural pace, with energy and a smile:
>
> "Welcome to Part one of the Vajra course: the basics. In the next few minutes you will learn how to store values, make decisions, repeat work with loops, and package logic into reusable tasks. Let's go!"

Request body (server-side only; never paste your API key into a video, page or repo):

```json
{
  "contents": [{ "parts": [{ "text": "Read this as a warm, clear, upbeat, friendly coding teacher, natural pace, with energy and a smile:\n<your narration here>" }] }],
  "generationConfig": {
    "responseModalities": ["AUDIO"],
    "speechConfig": { "voiceConfig": { "prebuiltVoiceConfig": { "voiceName": "Kore" } } }
  }
}
```

Tip: generate **one WAV per scene** and cache it — then the video renderer sets each scene's length from the audio, so voiceover never drifts out of sync.

---

## 4) 🛠️ Re-render or extend the code-generated videos

The exact generator that made the 4 live videos is included in [`video-tools/`](video-tools/):

- `video-tools/video_defs.py` — all scenes, slide text, code samples and narration scripts (edit this to add a new lesson)
- `video-tools/make_videos.py` — Pillow + NumPy particle renderer, Gemini TTS cache, ffmpeg H.264/AAC encoder

```bash
# needs: python 3.10+, pillow, numpy, requests, imageio-ffmpeg, and GEMINI_API_KEY in env
export GEMINI_API_KEY=...              # PowerShell: $env:GEMINI_API_KEY="..."
python video-tools/make_videos.py tts course-intro   # generate/cache Gemini TTS (Kore)
python video-tools/make_videos.py course-intro       # render course/videos/course-intro.mp4 + poster .jpg
```

To add a **new video** to the site:

1. Put the MP4 in `course/videos/` (and optional poster JPG with the same name).
2. Add one entry to `course/videos.js`:

```js
{
  id: "m1-strings-deep-dive",
  module: "m1",
  title: "Strings deep dive — slicing, format & text helpers",
  file: "course/videos/m1-strings-deep-dive.mp4",
  poster: "course/videos/m1-strings-deep-dive.jpg",
  duration: "4:10",
  seconds: 250,
  part: "Deep dive",
  desc: "Extra practice with string methods, format() and the text module."
}
```

3. Commit + push. The video appears automatically in `videos.html`, in `course.html#videos`, **and inside Module 1** (multiple videos per module are supported).
