# Vajra video tools

Code-rendered course videos: **Pillow + NumPy particle motion graphics**, slide/code layout, **Gemini TTS** voiceover, **ffmpeg** H.264/AAC MP4 output.

- `video_defs.py` - all scenes, bullets, code samples and narration scripts for the 4 English published videos
- `video_defs_hi.py` - the same 4 videos in Hindi (`course-intro-hi`, `course-basics-hi`, `course-power-hi`, `course-master-hi`); code samples unchanged
- `make_videos.py` - renderer + TTS cache + ffmpeg encoder (`VAJRA_LANG=hi` switches defs, Devanagari fonts (Mangal) and the Hindi Edge voice)

## Run

```powershell
# Python 3.10+, packages: pillow numpy requests imageio-ffmpeg edge-tts
$env:GEMINI_API_KEY = "..."        # never commit this
python make_videos.py tts course-intro      # cache Gemini TTS (voice Kore) per scene
python make_videos.py course-intro          # render course/videos/course-intro.mp4 + .jpg poster
python make_videos.py all                   # render all 4
```

Outputs go to `course/videos/`. Working WAVs/cache go to your OS temp folder (`vajra-video-work/`).

## TTS notes

- Default: Gemini TTS `gemini-2.5-flash-preview-tts`, voice `Kore` (set `VAJRA_PRO_MODEL` not needed - edit the URL for `gemini-2.5-pro-preview-tts` if you have paid quota).
- Free-tier Gemini TTS is limited to 10 requests/day. When quota runs out (HTTP 429, daily quota), the script automatically falls back to Microsoft Edge neural TTS (`en-US-AriaNeural`, `VAJRA_EDGE_VOICE` overrides) so rendering never blocks. Force it with `VAJRA_TTS=edge`.
- The 4 published videos: `course-intro` uses Gemini TTS (Kore); `course-basics`, `course-power` and `course-master` use the Edge neural fallback (same scripts) because the Gemini free daily quota was exhausted during generation. Re-run with Gemini when quota resets to upgrade those voices.
- Hindi versions (`VAJRA_LANG=hi`): rendered with the Edge Hindi neural voice `hi-IN-SwaraNeural` (`VAJRA_TTS=edge`) for the same quota reason; Hindi on-screen text uses the Mangal Devanagari font. To upgrade later, unset `VAJRA_TTS` and re-run — Gemini reads the Hindi narration with a Hindi prompt.

## Add a new lesson

Add a new dict to `VIDEOS` in `video_defs.py` with the same shape as the others (`id`, `module`, `title`, `theme`, `scenes`), render it, then add an entry to `course/videos.js`. See `course/VIDEO_PROMPTS.md` for ready-to-paste prompts.
