// Vajra course - video lessons manifest.
// To add a lesson video later:
//   1) Put your video file in course/videos/  (e.g. course/videos/m0-intro.mp4, H.264 MP4)
//      Keep each file under ~90 MB so GitHub Pages / git stays happy, or host it elsewhere (use "embed").
//   2) Add an entry below. Examples:
//      { id: "m0-intro", module: "m0", lang: "en", title: "Welcome to Vajra", file: "course/videos/m0-intro.mp4", poster: "course/videos/m0-intro.jpg", duration: "3:20", seconds: 200 },
//      { id: "m1-strings", module: "m1", lang: "en", title: "Strings & numbers", embed: "https://www.youtube.com/embed/VIDEO_ID", duration: "8:10", seconds: 490 }
//      { id: "m2-extra", module: "m2", lang: "hi", title: "Extra lesson (Hindi)", file: "course/videos/m2-extra.mp4", duration: "4:05" }
//   3) Commit + push - course.html (module slots + video wall) and videos.html (particle gallery) pick it up automatically.
// module ids: m0, m1, m2, m3, m4, m5, m6, m7, m8, m9, m10
// lang: "en" = English, "hi" = हिंदी. The 8 videos below were 100% code-generated
// (Pillow particles + slides + voiceover TTS + ffmpeg). English narration: Gemini TTS (intro)
// + Edge neural fallback for Parts 1-3 (Gemini daily quota). Hindi narration: Edge hi-IN-SwaraNeural
// (Gemini daily quota was exhausted when the Hindi versions were rendered - same fallback path).
window.VAJRA_COURSE_VIDEOS = [
  {"id": "course-intro", "module": "m0", "lang": "en", "title": "Welcome to Vajra 5.1 - The Complete Free Course", "file": "course/videos/course-intro.mp4", "poster": "course/videos/course-intro.jpg", "duration": "2:26", "seconds": 146, "part": "Intro", "desc": "What Vajra is, the 3 ways to run it, your first program, and what you will build."},
  {"id": "course-basics", "module": "m1", "lang": "en", "title": "Part 1 - Vajra Basics: Values, Logic, Loops & Tasks", "file": "course/videos/course-basics.mp4", "poster": "course/videos/course-basics.jpg", "duration": "3:26", "seconds": 206, "part": "Part 1", "desc": "Variables, strings, if/elif/else, loops, tasks & lambdas, recursion + Turbo speed."},
  {"id": "course-power", "module": "m4", "lang": "en", "title": "Part 2 - Lists, Maps, Classes, Modules & Testing", "file": "course/videos/course-power.mp4", "poster": "course/videos/course-power.jpg", "duration": "2:54", "seconds": 174, "part": "Part 2", "desc": "Lists & comprehensions, maps & nested data, classes & inheritance, modules, errors, tests & CLI."},
  {"id": "course-master", "module": "m7", "lang": "en", "title": "Part 3 - Data, Animation, 3D, Full-Stack & Security Labs", "file": "course/videos/course-master.mp4", "poster": "course/videos/course-master.jpg", "duration": "5:12", "seconds": 312, "part": "Part 3", "desc": "Tables & charts, 2D animation + cartoons, real 3D with WebM recording, full-stack APIs and authorized security labs."},
  {"id": "course-intro-hi", "module": "m0", "lang": "hi", "title": "Vajra 5.1 में स्वागत है - पूरा मुफ़्त कोर्स", "file": "course/videos/course-intro-hi.mp4", "poster": "course/videos/course-intro-hi.jpg", "duration": "3:17", "seconds": 197, "part": "Intro · हिंदी", "desc": "Vajra क्या है, इसे चलाने के तीन तरीके, आपका पहला प्रोग्राम, और आप क्या बनाएँगे।"},
  {"id": "course-basics-hi", "module": "m1", "lang": "hi", "title": "Part 1 - Vajra की बुनियाद: वैल्यू, लॉजिक, लूप और task", "file": "course/videos/course-basics-hi.mp4", "poster": "course/videos/course-basics-hi.jpg", "duration": "4:13", "seconds": 253, "part": "Part 1 · हिंदी", "desc": "वेरिएबल, स्ट्रिंग, if/elif/else, लूप, task और lambda, recursion + Turbo गति।"},
  {"id": "course-power-hi", "module": "m4", "lang": "hi", "title": "Part 2 - List, Map, Class, Module और Testing", "file": "course/videos/course-power-hi.mp4", "poster": "course/videos/course-power-hi.jpg", "duration": "3:30", "seconds": 210, "part": "Part 2 · हिंदी", "desc": "List और comprehension, map और nested डेटा, class और inheritance, module, error, test और CLI।"},
  {"id": "course-master-hi", "module": "m7", "lang": "hi", "title": "Part 3 - डेटा, एनिमेशन, 3D, फुल-स्टैक और सिक्योरिटी लैब", "file": "course/videos/course-master-hi.mp4", "poster": "course/videos/course-master-hi.jpg", "duration": "6:11", "seconds": 371, "part": "Part 3 · हिंदी", "desc": "Table और चार्ट, 2D एनिमेशन + कार्टून, WebM रिकॉर्डिंग के साथ असली 3D, फुल-स्टैक API और अनुमति वाले सिक्योरिटी लैब।"},
];
