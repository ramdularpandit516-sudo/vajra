# Vajra Course — adding video lessons

The complete text course is live at **https://ramdularpandit516-sudo.github.io/vajra/course.html**.

Video lessons can be added at any time without touching the page markup:

1. Put each video file inside `course/videos/` (H.264 `.mp4` works in every browser).
   - Keep a single file under ~90 MB (git push / GitHub soft limits). For bigger videos, upload to YouTube and use `embed` instead.
2. Open `course/videos.js` and add an entry:
   ```js
   window.VAJRA_COURSE_VIDEOS = [
     { id: "m0-welcome", module: "m0", lang: "en", title: "Welcome to Vajra", file: "course/videos/m0-welcome.mp4", poster: "course/videos/m0-welcome.jpg", duration: "3:20", seconds: 200 },
     { id: "m1-strings", module: "m1", title: "Strings & numbers", embed: "https://www.youtube.com/embed/VIDEO_ID", duration: "8:10" }
   ];
   ```
   - `module`: `m0` .. `m11` (matches the module cards on the course page).
   - `file`: path relative to the site root (served by GitHub Pages).
   - `embed`: optional iframe URL (YouTube / Vimeo / any embeddable host).
   - `poster`: optional thumbnail image path.
3. Commit and push to `main`. GitHub Pages updates in ~1 minute.

The page renders **every** video for a module inside its module section (multiple videos per module are supported) and all videos in the “Video lessons” wall. Modules with no videos yet show a “video coming soon” slot. The same manifest also powers the particle gallery at **https://ramdularpandit516-sudo.github.io/vajra/videos.html**.

## Module tests and the official certificate

- Every module on `course.html` ends with a **must-pass test**: 5 random questions drawn from that module's 8-question bank, with shuffled options. **4/5 (80%) passes**; a failed attempt starts a **20-second cooldown** before a fresh random test can be taken. There is no manual completion button — passing the test is the only way a module is marked complete.
- Anti-cheat measures: the bank is encoded in `course/tests.js`, correct answers are never present in the page markup, quiz text cannot be selected or copied while a test is open, and explanations are shown only after you submit.
- Passing all 12 module tests unlocks the **official Certificate of Completion** in `course.html#certificate` and on [`certificate.html`](../certificate.html). It is rendered in the browser with a 1600×1132 canvas (`course/certificate.js` + `course/cert-flow.js`), carries the learner's name, course details, issue date, a unique certificate ID, the Vajra gold seal and the **signature of founder Purav Raj** (`course/certificate/signature.png`), and can be downloaded as PNG or printed / saved as PDF. A sample is at `course/certificate/sample-certificate.png`. Progress and the certificate record are stored in `localStorage` (`vajraCourseProgress_v2`, `vajraCert_v1`).

## Videos already included (code-generated)

| id | module | file | duration |
| --- | --- | --- | --- |
| `course-intro` | m0 | `course/videos/course-intro.mp4` | 2:26 |
| `course-basics` | m1 | `course/videos/course-basics.mp4` | 3:26 |
| `course-power` | m4 | `course/videos/course-power.mp4` | 2:54 |
| `course-master` | m7 | `course/videos/course-master.mp4` | 5:12 |

All four are rendered from code (Pillow particle network + slides + code reveal, TTS voiceover, ffmpeg H.264/AAC) using `course/video-tools/`. `course-intro` is narrated by **Gemini TTS (Kore)**; Part 1-3 use the **Edge neural TTS fallback** (same scripts) because the Gemini free-tier daily limit of 10 TTS requests was exhausted. Re-run `course/video-tools` after quota resets to upgrade them to Gemini TTS. Ready-to-paste prompts for making more long-form videos are in [`VIDEO_PROMPTS.md`](VIDEO_PROMPTS.md).
