# -*- coding: utf-8 -*-
"""Course video definitions for Vajra 5.1 Tagra."""

def S(kind=None, title=None, kicker=None, subtitle=None, bullets=None, code=None,
      narration="", chips=None, lines=None):
    return {
        "kind": kind or ("lesson" if (bullets or code) else "intro"),
        "title": title, "kicker": kicker, "subtitle": subtitle,
        "bullets": bullets or [], "code": code, "narration": narration,
        "chips": chips or [], "lines": lines or [],
    }

VIDEOS = []

# ============================================================ VIDEO 0 — INTRO
VIDEOS.append({
    "id": "course-intro",
    "module": "m0",
    "title": "Welcome to Vajra 5.1 — The Complete Free Course",
    "duration_label": "1:20",
    "theme": {"top": [5, 8, 22], "bottom": [12, 10, 40], "accent": [124, 92, 255], "accent2": [34, 211, 238]},
    "scenes": [
        S("intro", title="VAJRA 5.1", kicker="TAGRA · FREE COMPLETE COURSE",
          subtitle="From your very first line of code to animation, 3D and full-stack websites",
          chips=["11 modules", "67 lessons", "11 projects", "0 install to start"],
          narration="Welcome to Vajra 5.1, codename Tagra! This is the complete free course, where you go from your very first line of code, all the way to animation, 3D, and full stack websites. No install needed to start. Let's jump in!"),
        S("lesson", title="What is Vajra?", kicker="THE BIG PICTURE",
          bullets=[
              "English-first language — your files end in .vj",
              "One tiny engine: browser, VS Code, or terminal",
              "Build charts, animations, 3D, websites and more",
              "11 modules · 67 lessons · 11 real projects",
          ],
          narration="Vajra is an English-first programming language. You save your programs in files ending with dot v j. It reads almost like plain English: say hello, set score, if score is above ten. And one tiny engine runs everywhere: in your browser, inside VS Code, or from the terminal. You will build charts, animations, 3D scenes, full stack websites, and even authorized security lab reports. The course has eleven modules, sixty seven lessons, and eleven real projects."),
        S("lesson", title="Three ways to run Vajra", kicker="HOW TO RUN · PICK ONE",
          bullets=[
              "Browser: open runner.html — zero install",
              "VS Code: install vajra-lang-5.1.0.vsix, press Ctrl+Alt+R",
              "Terminal: node vajra.js run main.vj",
              "Every lesson has a Run in Runner button",
          ],
          narration="You can run Vajra in three ways. First, in your browser. Open the Runner page, type your code, and press Run. Zero install. Second, in VS Code. Install the Vajra extension file, open any dot v j file, and press Control Alt R to run it. Third, from the terminal. Download vajra dot j s, then type: node vajra dot j s run main dot v j. And every lesson on the course page has a Run in Runner button, so you can test examples with one click."),
        S("lesson", title="Your first program", kicker="SAY HELLO · RUN THIS NOW",
          code=r'''say "Hello, Vajra!"
set name "Purav"
say "Welcome, ${name}!"

for i from 1 to 3
  say "Vajra round " + str(i)
end''',
          narration="Here is your first program. Say hello Vajra prints a line. Set name stores text. Inside double quotes, dollar name gets replaced with the value. Then a for loop counts from one to three, and prints a line each time. Type this in the Runner and press Run. That's it. You are already coding."),
        S("lesson", title="What you will build", kicker="THE FUN PART",
          bullets=[
              "Data reports with table + animated plot charts",
              "Cartoon and 3D animations — record as WebM video",
              "Full-stack shop: API + frontend + SQLite",
              "Authorized security labs with a scope guard",
          ],
          narration="Here is a taste of what you will build. Data dashboards with tables and animated charts. Cartoon characters and real 3D animations, which you can record straight to WebM video. Full stack websites with an API, a frontend, and a SQLite database. And authorized security labs, protected by a scope guard so you only test systems you are allowed to test."),
        S("outro", title="Start the course now", kicker="READY?",
          subtitle="Everything is free and runs right in your browser",
          lines=[
              "course.html — 11 modules, 67 lessons, exercises & projects",
              "runner.html — run any example live",
              "Click  Run in Runner  on every code block",
              "ramdularpandit516-sudo.github.io/vajra/course.html",
          ],
          narration="Ready? Open course dot h t m l on the Vajra website, and start with Module zero. Every lesson has an explanation, runnable code, an exercise with a solution, and a project. Click Run in Runner on any code block, and see it work instantly. Let's learn Vajra!"),
    ],
})

# ============================================================ VIDEO 1 — BASICS
VIDEOS.append({
    "id": "course-basics",
    "module": "m1",
    "title": "Part 1 — Vajra Basics: Values, Logic, Loops & Tasks",
    "duration_label": "2:40",
    "theme": {"top": [6, 10, 26], "bottom": [10, 12, 44], "accent": [124, 92, 255], "accent2": [34, 211, 238]},
    "scenes": [
        S("intro", title="Vajra Basics", kicker="PART 1 · MODULES 0 TO 3",
          subtitle="Values & strings · logic & loops · tasks, lambdas & recursion",
          chips=["let / const / set", "if / elif / else", "for · while · repeat", "def · with →"],
          narration="Welcome to Part one of the Vajra course: the basics. In the next few minutes, you will learn how to store values, make decisions, repeat work with loops, and package logic into reusable tasks. Let's go!"),
        S("lesson", title="Variables with let, set and const", kicker="MODULE 1 · VALUES",
          bullets=[
              "let, const and var are friendly aliases for set",
              'Interpolation: "Hello ${name}" inserts a value',
              "str() converts a number to text; + joins text",
          ],
          code=r'''let name = "Purav"
const year = 2027
set score = 42

say "Hi ${name}, welcome to ${year}!"
say "Score: " + str(score) + " / 50"''',
          narration="Variables are named boxes for values. In Vajra 5.1 you can write let, const, or var to create one, and set still works too. Use const when the value should not change. To join text and numbers, use the plus sign, and wrap numbers in str. Inside a string, dollar name inserts a variable directly. Say prints the result."),
        S("lesson", title="Numbers & string superpowers", kicker="MODULE 1 · MATH & TEXT",
          bullets=[
              "Operators: + - * / % **  (remainder and power)",
              "round(x, places) rounds decimals neatly",
              "Dot methods: .trim() .title() .upper() .split() .replace()",
          ],
          code=r'''set price = 499
set qty = 3
set total = price * qty
say "Total: Rs." + str(total)
say "GST 18%: " + str(round(total * 0.18, 2))
say "  purav raj  ".trim().title().upper()
say "Hi {}, you have {} points".format("Asha", 120)''',
          narration="Numbers work like a calculator: plus, minus, multiply, divide, percent for remainder, and double star for power. Round rounds decimals. Strings are even better. Trim removes extra spaces, title capitalizes words, and upper makes everything capital. The format method replaces curly braces with the values you pass. And the text module has helpers like slug and title."),
        S("lesson", title="Decisions: if, elif, else", kicker="MODULE 2 · LOGIC",
          bullets=[
              "Compare with symbols or English: is, above, below, in",
              "elif (or elseif) adds another branch; end closes the block",
              "One-line choice: pass if score >= 40 else fail",
          ],
          code=r'''let score = 78
if score >= 90 then
  say "Grade A"
elif score >= 70
  say "Grade B"
else
  say "Keep going!"
end
say "pass" if score >= 40 else "fail"''',
          narration="Make decisions with if. The condition can use symbols like greater than, or English words like is, above, and below. Else if in Python, or elif, adds another branch. End closes the block. For a quick choice on one line, use the short form: pass if score is above forty else fail."),
        S("lesson", title="Loops: for, repeat, while", kicker="MODULE 2 · REPEAT WORK",
          bullets=[
              "for i from 1 to 5 — both ends included",
              "repeat 3 times — fixed number of rounds",
              "stop exits a loop early (like break)",
          ],
          code=r'''for i from 1 to 5
  say "7 x " + str(i) + " = " + str(i * 7)
end

repeat 3 times
  say "Vajra!"
end

set n = 3
while n above 0
  say "Countdown " + str(n)
  n -= 1
end''',
          narration="Loops repeat work. For i from one to five counts both ends included. Repeat three times does something a fixed number of times. While keeps going as long as its condition is true. Inside any loop, the word stop exits early, just like break. Try editing the loop limit and the multiplier to see the output change."),
        S("lesson", title="Tasks and lambdas", kicker="MODULE 3 · REUSABLE LOGIC",
          bullets=[
              "def add(a, b = 1) — parentheses and defaults",
              "Classic: task greet with name … end",
              "Lambdas: with x => x * 2",
          ],
          code=r'''def add(a, b = 1)
  give a + b
end

task greet with name
  say "Hello, " + name
end

set double = with x => x * 2
say str(add(4, 6))
say str(double(21))
greet("Vajra")''',
          narration="A task is a reusable block of code. Use def with parentheses and default values, or the classic task name with parameters. The word give sends a value back. Lambdas are tiny unnamed tasks: with x arrow x times two. Vajra also has map, filter, and reduce methods that love lambdas. Under the hood, pure numeric code automatically runs on a fast path called Turbo mode, so loops and recursion fly."),
        S("lesson", title="Recursion with Turbo speed", kicker="MODULE 3 · TASKS CALLING THEMSELVES",
          bullets=[
              "Every recursion needs a base case so it stops",
              "Turbo mode: automatic fast path for numeric code",
              "No flags, no setup — the same code just runs faster",
          ],
          code=r'''def fib(n)
  if n below 2
    give n
  end
  give fib(n - 1) + fib(n - 2)
end

set out = ""
for i from 0 to 10
  out += str(fib(i)) + " "
end
say out''',
          narration="Recursion means a task calls itself. Every recursive task needs a base case so it stops, like if n is below two, give n back. Then fib calls itself twice with smaller numbers. This is where Turbo mode shines: recursive and loop heavy code runs on the fast synchronous path, with no flags and no code changes."),
        S("lesson", title="Run it now", kicker="HOW TO RUN · PART 1",
          bullets=[
              "Runner: open runner.html, press Run or Ctrl+Enter",
              "VS Code: install vajra-lang-5.1.0.vsix, press Ctrl+Alt+R",
              "Terminal: node vajra.js run main.vj",
              "Syntax check: node vajra.js check main.vj",
          ],
          narration="Time to practice. In the browser, open runner dot h t m l and press Run, or Control plus Enter. In VS Code, install the Vajra extension and press Control Alt R. From the terminal, type node vajra dot j s run main dot v j. And every lesson on the course page has a Run in Runner button, so you can try each example with one click."),
        S("outro", title="Next up: Part 2", kicker="KEEP GOING",
          subtitle="Lists & maps · classes & modules · errors, tests & the CLI",
          lines=[
              "Module 4 — Lists & maps",
              "Module 5 — Classes, inheritance & modules",
              "Module 6 — Errors, tests & the CLI",
          ],
          narration="You now know the core of Vajra. In part two, we go further with lists and maps, classes and inheritance, and testing from the command line. See you there!"),
    ],
})

# ============================================================ VIDEO 2 — POWER
VIDEOS.append({
    "id": "course-power",
    "module": "m4",
    "title": "Part 2 — Lists, Maps, Classes, Modules & Testing",
    "duration_label": "2:50",
    "theme": {"top": [8, 8, 24], "bottom": [18, 10, 42], "accent": [168, 85, 247], "accent2": [56, 189, 248]},
    "scenes": [
        S("intro", title="Collections, Classes & Testing", kicker="PART 2 · MODULES 4 TO 6",
          subtitle="Lists & maps · classes & inheritance · modules · errors · tests & CLI",
          chips=["lists & maps", "class extends", "use as", "try / catch", "assert + test ."],
          narration="Welcome to Part two. Now that you know the basics, let's level up with lists and maps, classes and inheritance, modules, error handling, and automated tests. These are the tools that turn small scripts into real programs."),
        S("lesson", title="Lists in action", kicker="MODULE 4 · LISTS",
          bullets=[
              "push, pop, sort, reverse, slice xs[1:4]",
              "Comprehension: [n * n for n in range(1, 6)]",
              "range(a, b) excludes b; for i from a to b includes it",
          ],
          code=r'''set xs = [30, 10, 50, 20]
xs.push(60)
xs.sort()
say str(xs)
say "first: " + str(xs[0])
say "sum: " + str(sum(xs))

set squares = [n * n for n in range(1, 6)]
say str(squares)''',
          narration="A list stores ordered values. Create one with square brackets. Push adds an item, sort puts it in order, and index zero reads the first item. Sum adds everything together. Vajra also has list comprehensions: n times n for n in range one to six. Remember, range excludes its end, so one to six gives one through five."),
        S("lesson", title="Maps and nested data", kicker="MODULE 4 · MAPS",
          bullets=[
              "Maps: {name: \"Asha\", age: 21} — read m.name or m[\"name\"]",
              "keys(), values(), items(), has(), set(), del()",
              "json.build(value) and json.parse(text) convert data",
          ],
          code=r'''set user = {name: "Asha", age: 21, city: "Pune"}
user.age = 22
user.set("role", "mentor")
say user.name + " is " + str(user["age"])
say str(user.keys())

set cart = [
  {name: "Mug", price: 349, qty: 2},
  {name: "Sticker", price: 99, qty: 3}
]
for item in cart
  say item.name + " = Rs." + str(item.price * item.qty)
end''',
          narration="Maps store named fields with key colon value. Read them with dot name or square brackets, update with dot assignment, or call set to add a new key. Real data is usually a list of maps, like rows from a database. Loop over them, use map and filter with lambdas, and convert to text with json dot build."),
        S("lesson", title="Classes and inheritance", kicker="MODULE 5 · CLASSES",
          bullets=[
              "class Dog extends Animal — reuse and override",
              "super(...) calls the parent constructor; super.speak() a method",
              "new Dog(\"Bruno\") creates an object; me is this object",
          ],
          code=r'''class Animal
  set sound = "..."
  task init with name
    me.name = name
  end
  task speak
    give me.name + " says " + me.sound
  end
end

class Dog extends Animal
  set sound = "woof"
end

set d = new Dog("Bruno")
say d.speak()''',
          narration="Classes are blueprints for objects. Inside a class, me refers to the object, and init is the constructor. Create an object with new. A child class extends a parent, inherits its tasks, and can override a value like sound. It can call the parent with super. This keeps your code clean and reusable."),
        S("lesson", title="Modules across files", kicker="MODULE 5 · MULTI-FILE",
          bullets=[
              "Any .vj file is a module: use \"lib/greet.vj\" as greet",
              "The Runner supports multiple files and share links",
              "build bundles every used module into one HTML file",
          ],
          code=r'''// lib/greet.vj
task shout with word
  give word.upper() + "!"
end

// main.vj
use "lib/greet.vj" as greet
say greet.shout("vajra")''',
          narration="As programs grow, split them into files. Any dot v j file can be a module. In main, write use, the path in quotes, as greet. Then call greet dot shout. The Runner supports multiple files, and the CLI bundles every used module when you build a standalone HTML file."),
        S("lesson", title="Errors without fear", kicker="MODULE 6 · TRY / CATCH",
          bullets=[
              "throw \"message\" raises an error",
              "try / catch e / finally / end — finally always runs",
              "Read plain-English errors: they suggest fixes",
          ],
          code=r'''def divide(a, b)
  if b is 0
    throw "cannot divide by zero"
  end
  give a / b
end

try
  say str(divide(10, 2))
  say str(divide(10, 0))
catch e
  say "Caught: " + e
finally
  say "cleanup done"
end''',
          narration="Errors happen. Raise your own with throw, and catch them with try and catch. The finally block always runs, which is perfect for cleanup. Vajra error messages are written in plain English, with line numbers and suggestions like did you mean sort, so read them carefully."),
        S("lesson", title="Tests and the CLI", kicker="MODULE 6 · SHIP IT",
          bullets=[
              "assert(condition, \"message\") checks behaviour",
              "Name test files *.test.vj and run node vajra.js test .",
              "new scaffolds a project; build makes standalone HTML",
          ],
          code=r'''node vajra.js run main.vj
node vajra.js test .
node vajra.js check main.vj
node vajra.js new shop --fullstack
node vajra.js build main.vj
node vajra.js serve main.vj''',
          narration="Tests are just code. Write assert with a condition and a message. Save tests in files ending dot test dot v j, and run node vajra dot j s test dot, to run them all. The CLI also has check for syntax, new to scaffold a project, build for a standalone HTML file, and serve for web servers. In the next part, we build data dashboards, animations, 3D scenes, full stack websites and security labs."),
        S("outro", title="Next up: Part 3", kicker="THE FUN PART",
          subtitle="Data & charts · 2D & 3D animation · full-stack websites · security labs",
          lines=[
              "Module 7 — Data: table, stats & plot charts",
              "Module 8 — Animation, cartoon & 3D (record WebM)",
              "Module 9 — Full-stack websites",
              "Module 10 — Authorized security labs",
          ],
          narration="Next up is the fun part: data tables, animated charts, 2D and 3D animation with video recording, full stack websites, and authorized security labs. Let's build!"),
    ],
})

# ============================================================ VIDEO 3 — MASTER
VIDEOS.append({
    "id": "course-master",
    "module": "m7",
    "title": "Part 3 — Data, Animation, 3D, Full-Stack & Security Labs",
    "duration_label": "3:40",
    "theme": {"top": [5, 10, 24], "bottom": [8, 16, 44], "accent": [34, 211, 238], "accent2": [244, 114, 182]},
    "scenes": [
        S("intro", title="Data, Animation & Full-Stack", kicker="PART 3 · MODULES 7 TO 10",
          subtitle="Dashboards · cartoons & 3D worlds with WebM video · real websites · authorized security labs",
          chips=["table + plot", "anim + anim3d", "server + db", "sec + scope"],
          narration="Welcome to Part three, the power tools. You will turn CSV data into animated charts, build cartoon and 3D scenes you can record as video, ship a full stack website with an API and database, and explore authorized security labs safely."),
        S("lesson", title="Tables and CSV", kicker="MODULE 7 · DATA",
          bullets=[
              "table.csv(text) converts numbers automatically",
              "where, sortBy, map, groupAgg, join, summary, toCsv",
              "table.rows(t) gives plain maps to print or loop",
          ],
          code=r'''set sales table.csv("team,sales\n dev,120\n ops,80\n dev,150")
set byTeam table.groupAgg(sales, "team", {sales: ["sum", "mean"]})
say json.build(table.rows(byTeam))
set top table.sortBy(sales, "sales", "desc")
say str(table.rows(table.head(top, 2)))''',
          narration="The table module is like a mini spreadsheet. Table dot csv reads comma separated text, and automatically converts numbers. Use table dot sortBy to order rows, table dot where to filter with a lambda, table dot groupAgg to summarise, like total and average sales per team, and table dot join to combine two tables. Table dot rows gives plain maps you can loop over or convert to JSON."),
        S("lesson", title="Animated charts with plot", kicker="MODULE 7 · CHARTS",
          bullets=[
              "plot.bar / line / pie / donut / area → animated SVG",
              "Options: labelKey, valueKey, title, width, height, colors",
              "show chart → Preview → Download HTML",
          ],
          code=r'''set data [
  {month: "Jan", sales: 42},
  {month: "Feb", sales: 58},
  {month: "Mar", sales: 77}
]
set chart plot.bar(data, {
  labelKey: "month",
  valueKey: "sales",
  title: "Monthly sales"
})
show chart''',
          narration="Charts are built in. Call plot dot bar, line, pie, donut, or area with your data and options. Plot returns a self-contained animated SVG chart: no chart library, no setup. Show the chart to see it in the preview. In the Runner, open the Preview tab and click Download HTML to get a shareable report page. On the command line, run node vajra dot j s render report dot v j."),
        S("lesson", title="2D animation with anim", kicker="MODULE 8 · ANIMATION",
          bullets=[
              "anim.scene({w, h, duration, fps, gradient})",
              "Shapes: rect, circle, ellipse, triangle, star, polygon, path, line, text, image",
              "s.animate(el, {x: [from, to], rotate: [0, 360]}, {duration, ease})",
          ],
          code=r'''set s anim.scene({w: 1280, h: 720, duration: 4,
  fps: 60, title: "First animation"})
set dot anim.circle({x: 160, y: 360, r: 70, color: "#7c5cff"})
set star anim.star({x: 900, y: 200, points: 5, r: 60,
  color: "#facc15"})
set label anim.text("Vajra", {x: 620, y: 110, size: 72,
  color: "#ffffff"})

s.add([dot, star, label])
s.animate(dot, {x: [160, 1000], rotate: [0, 360]},
  {duration: 3, ease: "inOutCubic"})
s.animate(star, {rotate: [0, 360]},
  {duration: 4, ease: "linear"})
show s''',
          narration="Now for animation. Animation is a timeline of elements and tracks. Create a scene with width, height, duration, and frames per second. Add elements: rectangles, circles, ellipses, triangles, stars, polygons, paths, lines, text, and images. Animate any property with keyframe lists, like x from one hundred sixty to one thousand, using easings such as inOutCubic, outBounce, or outElastic. Then show the scene. The player lets you play, scrub, save a PNG frame, and record the whole thing as a WebM video."),
        S("lesson", title="Cartoon characters from shapes", kicker="MODULE 8 · CARTOON",
          bullets=[
              "Build a character from circles, paths and polygons",
              "outBounce + yoyo + repeat = bouncy cartoon motion",
              "Press Record WebM in the player to save your cartoon",
          ],
          code=r'''set s anim.scene({w: 960, h: 540, duration: 3,
  gradient: ["#ffe8f0", "#d7ecff"]})
set head anim.circle({x: 480, y: 250, r: 90, color: "#f9a8d4"})
set ear anim.circle({x: 410, y: 170, r: 32, color: "#f472b6"})
set eye anim.circle({x: 450, y: 235, r: 14, color: "#111827"})
set smile anim.path({d: "M 430 285 Q 480 325 530 285",
  stroke: "#9d174d", strokeWidth: 7})
set hat anim.polygon({
  points: [[480, 90], [570, 165], [390, 165]],
  color: "#22d3ee"})

s.add([head, ear, eye, smile, hat])
for part in [head, ear, eye, smile, hat]
  s.animate(part, {y: [0, -36]},
    {duration: 0.5, ease: "outBounce", repeat: 5, yoyo: true})
end
show s''',
          narration="Cartoons are made the same way: build a character from simple shapes. A circle for the head, smaller circles for ears and eyes, a curved path for the smile, and a triangle for the hat. Group the parts in a list, then loop and animate each one with outBounce, yoyo, and repeat for a bouncy cartoon hop. Change the colors, add a tail, and make it yours."),
        S("lesson", title="Real 3D with anim3d", kicker="MODULE 8 · 3D",
          bullets=[
              "anim3d.scene({grid: true, yaw, pitch, zoom}) + box / sphere",
              "Animate x, y, z, rx, ry, rz, scale, opacity; move camera",
              "show w → Record WebM saves vajra-3d.webm",
          ],
          code=r'''set w anim3d.scene({w: 1280, h: 720, duration: 6, grid: true,
  gradient: ["#050816", "#150b33"]})
set cube w.add(anim3d.box({x: 0, y: 0, z: 0, w: 160, h: 160, d: 160,
  color: "#7c5cff"}))
set ball w.add(anim3d.sphere({x: 190, y: 0, z: 0, r: 38,
  color: "#22d3ee"}))

w.animate(cube, {ry: [0, 360]}, {duration: 6, ease: "linear"})
w.animate(ball, {x: [190, 0, -190, 0, 190]}, {duration: 6})
w.animateCamera({yaw: 30, zoom: 1.12},
  {duration: 3, ease: "inOutSine", yoyo: true, repeat: 1})
show w''',
          narration="For 3D, use the anim3d module. It's a software 3D engine, so there is no WebGL setup. Create a scene with a grid, gradient, and camera settings. Add boxes with width, height, and depth, and shaded spheres. Animate position, rotation, scale, and opacity, and move the camera with animateCamera. Show the scene, then press Record WebM to save your three D video. From the terminal, render it with node vajra dot j s render scene dot v j."),
        S("lesson", title="Full-stack API", kicker="MODULE 9 · WEBSITES",
          bullets=[
              "server.create() + get / post / put / delete routes",
              "app.handle(req) tests routes in memory — no port needed",
              "static(\"public\") + serve(3000) + db SQLite",
          ],
          code=r'''set app server.create()
set items [{id: 1, name: "Sticker", price: 99}]

task listItems with req
  give server.json(items)
end

task addItem with req
  set item {id: len(items) + 1, name: str(req.body.name)}
  items.push(item)
  give server.json(item, 201)
end

app.get("/api/items", listItems)
app.post("/api/items", addItem)
app.static("public")

set r app.handle({method: "GET", path: "/api/items"})
say str(r.status) + " " + r.body''',
          narration="Full stack websites start with an app: server dot create. Routes use get, post, put, patch, delete. Path parameters like colon id, query strings, and JSON bodies are passed to your handler. Return server dot json with data and a status code. The magic method is app dot handle: it sends a request through the real router in memory, no port needed, so your API tests run in the browser and in the CLI. For the real thing, call app dot static to serve frontend files, and app dot serve to open port three thousand. The scaffold command, node vajra dot j s new shop dash dash fullstack, creates the API, frontend, and tests for you. Add SQLite with the db module, and ship it."),
        S("lesson", title="Authorized security labs", kicker="MODULE 10 · ETHICS FIRST",
          bullets=[
              "scope \"host\" is required before any network call",
              "sec.identify, crack, rot13, xorHex / unxorHex",
              "sec.ports (CLI) and sec.headerAudit — scoped only",
          ],
          code=r'''scope "lab.local"

set h "5d41402abc4b2a76b9719d911017c592"
say sec.identify(h)
say str(sec.crack(h, ["admin", "hello"]))
say sec.rot13("Vajra")

set enc = sec.xorHex("lab note", "key")
say enc
say sec.unxorHex(enc, "key")''',
          narration="Vajra also includes an authorized security toolkit for your own systems, CTF challenges, and permitted bug bounty programs. Before any network call, you must declare a scope. Any host outside your scope is blocked with a clear error. The sec module has helpers like identify, crack against a wordlist, rot thirteen, xorHex, and ports and headerAudit from the command line. The rule is simple: only test what you own or have written permission to test."),
        S("lesson", title="Run & ship checklist", kicker="HOW TO RUN · PART 3",
          bullets=[
              "Runner: press Run; Preview tab for show output",
              "Animation: Preview → Record WebM or PNG frame",
              "Terminal: node vajra.js render anim.vj → open HTML player",
              "Full-stack: new shop --fullstack → test . → serve main.vj",
          ],
          narration="Here is your quick reference for running everything. In the Runner, hit Run to execute, and open the Preview tab for websites, charts, animations, and 3D scenes. In the Preview tab, use Record WebM or PNG to save your animation. In the terminal, run node vajra dot j s render anim dot v j to generate a standalone player HTML. For full stack, scaffold with new dash dash fullstack, run tests with node vajra dot j s test dot, and start the server with node vajra dot j s serve main dot v j."),
        S("outro", title="You did it! Now build the 11 projects", kicker="GRADUATION",
          subtitle="Open course.html · pick a project · share what you build",
          lines=[
              "11 modules · 67 lessons · 11 projects — 100% free",
              "Every example runs live in the browser Runner",
              "ramdularpandit516-sudo.github.io/vajra/course.html",
              "Vajra 5.1 Tagra — happy coding!",
          ],
          narration="That's the whole course. Eleven modules, sixty seven lessons, and eleven projects. Open course dot h t m l, pick your next project, and build something awesome. Share what you make. Happy coding!"),
    ],
})

BY_ID = {v["id"]: v for v in VIDEOS}
