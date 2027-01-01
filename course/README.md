# Vajra Course — adding video lessons

The complete text course is live at **https://ramdularpandit516-sudo.github.io/vajra/course.html**.

Video lessons can be added at any time without touching the page markup:

1. Put each video file inside `course/videos/` (H.264 `.mp4` works in every browser).
   - Keep a single file under ~90 MB (git push / GitHub soft limits). For bigger videos, upload to YouTube and use `embed` instead.
2. Open `course/videos.js` and add an entry:
   ```js
   window.VAJRA_COURSE_VIDEOS = [
     { id: "m0-welcome", module: "m0", title: "Welcome to Vajra", file: "course/videos/m0-welcome.mp4", duration: "3:20" },
     { id: "m1-strings", module: "m1", title: "Strings & numbers", embed: "https://www.youtube.com/embed/VIDEO_ID", duration: "8:10" }
   ];
   ```
   - `module`: `m0` .. `m10` (matches the module cards on the course page).
   - `file`: path relative to the site root (served by GitHub Pages).
   - `embed`: optional iframe URL (YouTube / Vimeo / any embeddable host).
   - `poster`: optional thumbnail image path.
3. Commit and push to `main`. GitHub Pages updates in ~1 minute.

The page renders each video inside its module section and in the “Video lessons” wall at the top. Until then, every module shows a “video coming soon” slot.
