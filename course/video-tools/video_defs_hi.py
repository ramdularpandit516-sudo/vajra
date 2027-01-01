# -*- coding: utf-8 -*-
"""Hindi course video definitions for Vajra 5.1 Tagra (same scenes/code as video_defs.py)."""

def S(kind=None, title=None, kicker=None, subtitle=None, bullets=None, code=None,
      narration="", chips=None, lines=None):
    return {
        "kind": kind or ("lesson" if (bullets or code) else "intro"),
        "title": title, "kicker": kicker, "subtitle": subtitle,
        "bullets": bullets or [], "code": code, "narration": narration,
        "chips": chips or [], "lines": lines or [],
    }

VIDEOS = []

# ============================================================ VIDEO 0 — INTRO (हिंदी)
VIDEOS.append({
    "id": "course-intro-hi",
    "module": "m0",
    "title": "Vajra 5.1 में स्वागत है — पूरा मुफ़्त कोर्स",
    "duration_label": "1:20",
    "theme": {"top": [5, 8, 22], "bottom": [12, 10, 40], "accent": [124, 92, 255], "accent2": [34, 211, 238]},
    "scenes": [
        S("intro", title="VAJRA 5.1", kicker="TAGRA · मुफ़्त पूरा कोर्स",
          subtitle="आपके पहले कोड से एनिमेशन, 3D और फुल-स्टैक वेबसाइट तक",
          chips=["11 मॉड्यूल", "67 पाठ", "11 प्रोजेक्ट", "शुरू करने के लिए 0 इंस्टॉल"],
          narration="Vajra 5.1 में आपका स्वागत है, कोडनेम टैगरा! यह पूरा मुफ़्त कोर्स है, जहाँ आप अपने पहले कोड से शुरू करके एनिमेशन, 3D और फुल-स्टैक वेबसाइट तक पहुँचेंगे। शुरू करने के लिए कोई इंस्टॉल नहीं चाहिए। चलिए शुरू करते हैं!"),
        S("lesson", title="Vajra क्या है?", kicker="बड़ी तस्वीर",
          bullets=[
              "English-first भाषा — आपकी फाइलें .vj में खत्म होती हैं",
              "एक छोटा इंजन: ब्राउज़र, VS Code, या टर्मिनल",
              "चार्ट, एनिमेशन, 3D, वेबसाइट और बहुत कुछ बनाएँ",
              "11 मॉड्यूल · 67 पाठ · 11 असली प्रोजेक्ट",
          ],
          narration="Vajra एक English-first प्रोग्रामिंग भाषा है। आप अपने प्रोग्राम ऐसी फाइलों में सेव करते हैं जिनके अंत में डॉट v j आता है। यह लगभग सादी English जैसी पढ़ी जाती है: say hello, set score, if score is above ten। और एक ही छोटा इंजन हर जगह चलता है: आपके ब्राउज़र में, VS Code के अंदर, या टर्मिनल से। आप चार्ट, एनिमेशन, 3D सीन, फुल-स्टैक वेबसाइट और यहाँ तक कि अनुमति वाले सिक्योरिटी लैब रिपोर्ट भी बनाएँगे। इस कोर्स में ग्यारह मॉड्यूल, सड़सठ पाठ और ग्यारह असली प्रोजेक्ट हैं।"),
        S("lesson", title="Vajra चलाने के तीन तरीके", kicker="कैसे चलाएँ · एक चुनें",
          bullets=[
              "ब्राउज़र: runner.html खोलें — बिल्कुल इंस्टॉल नहीं",
              "VS Code: vajra-lang-5.1.0.vsix इंस्टॉल करें, Ctrl+Alt+R दबाएँ",
              "टर्मिनल: node vajra.js run main.vj",
              "हर पाठ में Run in Runner बटन है",
          ],
          narration="आप Vajra तीन तरीकों से चला सकते हैं। पहला, अपने ब्राउज़र में। Runner पेज खोलें, कोड लिखें और Run दबाएँ। बिल्कुल इंस्टॉल नहीं। दूसरा, VS Code में। Vajra एक्सटेंशन फाइल इंस्टॉल करें, कोई भी डॉट v j फाइल खोलें और Control Alt R दबाकर चलाएँ। तीसरा, टर्मिनल से। vajra dot j s डाउनलोड करें, फिर टाइप करें: node vajra dot j s run main dot v j। और कोर्स पेज के हर पाठ में Run in Runner बटन है, ताकि आप उदाहरण एक क्लिक में आज़मा सकें।"),
        S("lesson", title="आपका पहला प्रोग्राम", kicker="HELLO कहें · अभी चलाएँ",
          code=r'''say "Hello, Vajra!"
set name "Purav"
say "Welcome, ${name}!"

for i from 1 to 3
  say "Vajra round " + str(i)
end''',
          narration="यह रहा आपका पहला प्रोग्राम। Say hello Vajra एक लाइन छापता है। Set name टेक्स्ट स्टोर करता है। डबल कोट्स के अंदर dollar name उसकी वैल्यू से बदल जाता है। फिर एक for लूप एक से तीन तक गिनता है और हर बार एक लाइन छापता है। इसे Runner में टाइप करें और Run दबाएँ। बस! आप पहले से कोडिंग कर रहे हैं।"),
        S("lesson", title="आप क्या बनाएँगे", kicker="मज़ेदार हिस्सा",
          bullets=[
              "table + animated plot चार्ट के साथ डेटा रिपोर्ट",
              "कार्टून और 3D एनिमेशन — WebM वीडियो में रिकॉर्ड करें",
              "फुल-स्टैक दुकान: API + फ्रंटएंड + SQLite",
              "scope guard के साथ अनुमति वाले सिक्योरिटी लैब",
          ],
          narration="यह देखिए कि आप क्या बनाएँगे। table और animated चार्ट के साथ डेटा डैशबोर्ड। कार्टून किरदार और असली 3D एनिमेशन, जिन्हें आप सीधे WebM वीडियो में रिकॉर्ड कर सकते हैं। API, फ्रंटएंड और SQLite डेटाबेस के साथ फुल-स्टैक वेबसाइट। और अनुमति वाले सिक्योरिटी लैब, scope guard से सुरक्षित ताकि आप केवल उन सिस्टम्स को टेस्ट करें जिनकी अनुमति है।"),
        S("outro", title="अभी कोर्स शुरू करें", kicker="तैयार हैं?",
          subtitle="सब कुछ मुफ़्त है और सीधे आपके ब्राउज़र में चलता है",
          lines=[
              "course.html — 11 मॉड्यूल, 67 पाठ, अभ्यास और प्रोजेक्ट",
              "runner.html — कोई भी उदाहरण लाइव चलाएँ",
              "हर कोड ब्लॉक पर Run in Runner क्लिक करें",
              "ramdularpandit516-sudo.github.io/vajra/course.html",
          ],
          narration="तैयार हैं? Vajra वेबसाइट पर course dot h t m l खोलें और Module zero से शुरू करें। हर पाठ में समझाया गया है, चलने वाला कोड है, समाधान के साथ अभ्यास है और एक प्रोजेक्ट है। किसी भी कोड ब्लॉक पर Run in Runner क्लिक करें और तुरंत नतीजा देखें। चलिए Vajra सीखते हैं!"),
    ],
})

# ============================================================ VIDEO 1 — BASICS (हिंदी)
VIDEOS.append({
    "id": "course-basics-hi",
    "module": "m1",
    "title": "Part 1 — Vajra की बुनियाद: वैल्यू, लॉजिक, लूप और task",
    "duration_label": "2:40",
    "theme": {"top": [6, 10, 26], "bottom": [10, 12, 44], "accent": [124, 92, 255], "accent2": [34, 211, 238]},
    "scenes": [
        S("intro", title="Vajra की बुनियाद", kicker="PART 1 · मॉड्यूल 0 से 3",
          subtitle="वैल्यू और स्ट्रिंग · लॉजिक और लूप · task, lambda और recursion",
          chips=["let / const / set", "if / elif / else", "for · while · repeat", "def · with →"],
          narration="Vajra कोर्स के Part one में आपका स्वागत है: बुनियाद। अगले कुछ मिनटों में आप सीखेंगे कि वैल्यू स्टोर कैसे करें, फैसले कैसे लें, लूप से काम दोहराएँ और लॉजिक को दोबारा इस्तेमाल होने वाले task में कैसे पैक करें। चलिए शुरू करते हैं!"),
        S("lesson", title="let, set और const से वेरिएबल", kicker="मॉड्यूल 1 · वैल्यू",
          bullets=[
              "let, const और var, set के दोस्ताना alias हैं",
              'Interpolation: "Hello ${name}" वैल्यू डालता है',
              "str() नंबर को टेक्स्ट बनाता है; + टेक्स्ट जोड़ता है",
          ],
          code=r'''let name = "Purav"
const year = 2027
set score = 42

say "Hi ${name}, welcome to ${year}!"
say "Score: " + str(score) + " / 50"''',
          narration="वेरिएबल वैल्यू के लिए नाम वाले बॉक्स हैं। Vajra 5.1 में आप let, const या var लिखकर वेरिएबल बना सकते हैं, और set भी काम करता है। जब वैल्यू बदलनी नहीं चाहिए तो const इस्तेमाल करें। टेक्स्ट और नंबर जोड़ने के लिए plus चिह्न इस्तेमाल करें, और नंबरों को str में लपेटें। स्ट्रिंग के अंदर dollar name सीधे वेरिएबल डालता है। Say नतीजा छापता है।"),
        S("lesson", title="नंबर और स्ट्रिंग की ताकत", kicker="मॉड्यूल 1 · MATH और TEXT",
          bullets=[
              "ऑपरेटर: + - * / % **  (बाकी और पॉवर)",
              "round(x, places) दशमलव को साफ़ गोल करता है",
              "Dot method: .trim() .title() .upper() .split() .replace()",
          ],
          code=r'''set price = 499
set qty = 3
set total = price * qty
say "Total: Rs." + str(total)
say "GST 18%: " + str(round(total * 0.18, 2))
say "  purav raj  ".trim().title().upper()
say "Hi {}, you have {} points".format("Asha", 120)''',
          narration="नंबर कैलकुलेटर की तरह काम करते हैं: plus, minus, multiply, divide, बाकी के लिए percent और power के लिए double star। Round दशमलव को गोल करता है। स्ट्रिंग और भी बेहतर हैं। Trim फालतू स्पेस हटाता है, title शब्दों के पहले अक्षर बड़े करता है, और upper सब कुछ बड़ा कर देता है। Format method curly braces को उन वैल्यू से बदलता है जो आप देते हैं। और text मॉड्यूल में slug और title जैसे helper हैं।"),
        S("lesson", title="फैसले: if, elif, else", kicker="मॉड्यूल 2 · लॉजिक",
          bullets=[
              "Symbols या English से तुलना करें: is, above, below, in",
              "elif (या elseif) एक और branch जोड़ता है; end ब्लॉक बंद करता है",
              "एक-लाइन विकल्प: pass if score >= 40 else fail",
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
          narration="if से फैसले लें। शर्त में greater than जैसे symbols, या is, above और below जैसे English शब्द इस्तेमाल हो सकते हैं। Python में else if, यानी elif, एक और branch जोड़ता है। End ब्लॉक बंद करता है। एक लाइन में जल्दी विकल्प के लिए छोटा रूप इस्तेमाल करें: pass if score is above forty else fail।"),
        S("lesson", title="लूप: for, repeat, while", kicker="मॉड्यूल 2 · काम दोहराएँ",
          bullets=[
              "for i from 1 to 5 — दोनों सिरे शामिल",
              "repeat 3 times — तय संख्या में राउंड",
              "stop लूप को जल्दी रोकता है (break की तरह)",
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
          narration="लूप काम दोहराते हैं। For i from one to five दोनों सिरे शामिल करके गिनता है। Repeat three times तय संख्या में काम करता है। While तब तक चलता है जब तक उसकी शर्त सही है। किसी भी लूप के अंदर stop शब्द जल्दी बाहर निकल जाता है, बिल्कुल break की तरह। लूप की सीमा और गुणक बदलकर देखिए कि आउटपुट कैसे बदलता है।"),
        S("lesson", title="Task और lambda", kicker="मॉड्यूल 3 · दोबारा इस्तेमाल होने वाला लॉजिक",
          bullets=[
              "def add(a, b = 1) — कोष्ठक और default वैल्यू",
              "पुराना तरीका: task greet with name … end",
              "Lambda: with x => x * 2",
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
          narration="Task कोड का दोबारा इस्तेमाल होने वाला ब्लॉक है। कोष्ठक और default वैल्यू के साथ def इस्तेमाल करें, या मापदंडों के साथ पुराना task नाम इस्तेमाल करें। Give शब्द वैल्यू वापस भेजता है। Lambda छोटे बिना-नाम वाले task हैं: with x arrow x times two। Vajra में map, filter और reduce method भी हैं जिन्हें lambda पसंद हैं। अंदर से, शुद्ध नंबर वाला कोड अपने आप Turbo mode नाम के तेज़ रास्ते पर चलता है, इसलिए लूप और recursion उड़ते हैं।"),
        S("lesson", title="Turbo गति के साथ recursion", kicker="मॉड्यूल 3 · TASK खुद को बुलाता है",
          bullets=[
              "हर recursion को रुकने के लिए base case चाहिए",
              "Turbo mode: नंबर कोड के लिए अपने आप तेज़ रास्ता",
              "कोई flag नहीं, कोई सेटअप नहीं — वही कोड बस तेज़ चलता है",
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
          narration="Recursion का मतलब है task खुद को बुलाए। हर recursive task को रुकने के लिए base case चाहिए, जैसे if n is below two, give n वापस करो। फिर fib छोटे नंबरों के साथ खुद को दो बार बुलाता है। यहाँ Turbo mode चमकता है: recursive और लूप-भारी कोड तेज़ synchronous रास्ते पर चलता है, बिना किसी flag और बिना कोड बदलाव के।"),
        S("lesson", title="अभी चलाएँ", kicker="कैसे चलाएँ · PART 1",
          bullets=[
              "Runner: runner.html खोलें, Run या Ctrl+Enter दबाएँ",
              "VS Code: vajra-lang-5.1.0.vsix इंस्टॉल करें, Ctrl+Alt+R दबाएँ",
              "टर्मिनल: node vajra.js run main.vj",
              "Syntax जाँच: node vajra.js check main.vj",
          ],
          narration="अभ्यास का समय है। ब्राउज़र में runner dot h t m l खोलें और Run दबाएँ, या Control plus Enter। VS Code में Vajra एक्सटेंशन इंस्टॉल करें और Control Alt R दबाएँ। टर्मिनल से node vajra dot j s run main dot v j टाइप करें। और कोर्स पेज के हर पाठ में Run in Runner बटन है, ताकि आप हर उदाहरण एक क्लिक में आज़मा सकें।"),
        S("outro", title="आगे: Part 2", kicker="आगे बढ़ते रहें",
          subtitle="List और map · class और module · error, test और CLI",
          lines=[
              "Module 4 — List और map",
              "Module 5 — Class, inheritance और module",
              "Module 6 — Error, test और CLI",
          ],
          narration="अब आप Vajra का मूल जानते हैं। Part two में हम list और map, class और inheritance और command line से testing के साथ आगे बढ़ेंगे। वहाँ मिलते हैं!"),
    ],
})

# ============================================================ VIDEO 2 — POWER (हिंदी)
VIDEOS.append({
    "id": "course-power-hi",
    "module": "m4",
    "title": "Part 2 — List, Map, Class, Module और Testing",
    "duration_label": "2:50",
    "theme": {"top": [8, 8, 24], "bottom": [18, 10, 42], "accent": [168, 85, 247], "accent2": [56, 189, 248]},
    "scenes": [
        S("intro", title="Collection, Class और Testing", kicker="PART 2 · मॉड्यूल 4 से 6",
          subtitle="List और map · class और inheritance · module · error · test और CLI",
          chips=["list और map", "class extends", "use as", "try / catch", "assert + test ."],
          narration="Part two में आपका स्वागत है। अब जब आप बुनियाद जानते हैं, चलिए list और map, class और inheritance, module, error handling और automated test के साथ आगे बढ़ते हैं। ये वही टूल हैं जो छोटे script को असली प्रोग्राम बनाते हैं।"),
        S("lesson", title="List काम में", kicker="मॉड्यूल 4 · LIST",
          bullets=[
              "push, pop, sort, reverse, slice xs[1:4]",
              "Comprehension: [n * n for n in range(1, 6)]",
              "range(a, b) में b शामिल नहीं; for i from a to b में शामिल है",
          ],
          code=r'''set xs = [30, 10, 50, 20]
xs.push(60)
xs.sort()
say str(xs)
say "first: " + str(xs[0])
say "sum: " + str(sum(xs))

set squares = [n * n for n in range(1, 6)]
say str(squares)''',
          narration="List क्रम वाली वैल्यू स्टोर करता है। Square brackets से बनाएँ। Push आइटम जोड़ता है, sort उसे क्रम में लगाता है, और index zero पहला आइटम पढ़ता है। Sum सब जोड़ देता है। Vajra में list comprehension भी है: n times n for n in range one to six। याद रखें, range अपने अंत को शामिल नहीं करता, इसलिए one to six से one से five तक मिलता है।"),
        S("lesson", title="Map और nested डेटा", kicker="मॉड्यूल 4 · MAP",
          bullets=[
              'Map: {name: "Asha", age: 21} — m.name या m["name"] से पढ़ें',
              "keys(), values(), items(), has(), set(), del()",
              "json.build(value) और json.parse(text) डेटा बदलते हैं",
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
          narration="Map नाम वाले फील्ड key colon value से स्टोर करता है। उन्हें dot name या square brackets से पढ़ें, dot assignment से अपडेट करें, या नई key जोड़ने के लिए set बुलाएँ। असली डेटा आमतौर पर map की list होता है, जैसे डेटाबेस की rows। उन पर लूप चलाएँ, lambda के साथ map और filter इस्तेमाल करें, और json dot build से टेक्स्ट में बदलें।"),
        S("lesson", title="Class और inheritance", kicker="मॉड्यूल 5 · CLASS",
          bullets=[
              "class Dog extends Animal — दोबारा इस्तेमाल और बदलें",
              "super(...) parent constructor बुलाता है; super.speak() method",
              'new Dog("Bruno") ऑब्जेक्ट बनाता है; me यह ऑब्जेक्ट है',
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
          narration="Class ऑब्जेक्ट के नक्शे हैं। Class के अंदर me ऑब्जेक्ट को दर्शाता है, और init constructor है। New से ऑब्जेक्ट बनाएँ। Child class parent को extends करती है, उसके task विरासत में पाती है, और sound जैसी वैल्यू बदल सकती है। वह super से parent को बुला सकती है। इससे आपका कोड साफ़ और दोबारा इस्तेमाल होने वाला रहता है।"),
        S("lesson", title="फाइलों में module", kicker="मॉड्यूल 5 · MULTI-FILE",
          bullets=[
              'कोई भी .vj फाइल module है: use "lib/greet.vj" as greet',
              "Runner कई फाइलें और share link सपोर्ट करता है",
              "build इस्तेमाल हुए हर module को एक HTML में जोड़ता है",
          ],
          code=r'''// lib/greet.vj
task shout with word
  give word.upper() + "!"
end

// main.vj
use "lib/greet.vj" as greet
say greet.shout("vajra")''',
          narration="जैसे प्रोग्राम बढ़ते हैं, उन्हें फाइलों में बाँटें। कोई भी डॉट v j फाइल module हो सकती है। Main में use, कोट्स में path, as greet लिखें। फिर greet dot shout बुलाएँ। Runner कई फाइलें सपोर्ट करता है, और CLI standalone HTML फाइल बनाते समय इस्तेमाल हुए हर module को जोड़ देता है।"),
        S("lesson", title="बिना डर error संभालें", kicker="मॉड्यूल 6 · TRY / CATCH",
          bullets=[
              'throw "message" error उठाता है',
              "try / catch e / finally / end — finally हमेशा चलता है",
              "सादी English में error पढ़ें: वे सुधार सुझाते हैं",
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
          narration="Error होते हैं। Throw से अपना error उठाएँ, और try और catch से पकड़ें। Finally ब्लॉक हमेशा चलता है, जो cleanup के लिए एकदम सही है। Vajra के error मैसेज सादी English में लिखे हैं, line नंबर और सुझावों जैसे did you mean sort के साथ, इसलिए उन्हें ध्यान से पढ़ें।"),
        S("lesson", title="Test और CLI", kicker="मॉड्यूल 6 · SHIP करें",
          bullets=[
              'assert(condition, "message") व्यवहार जाँचता है',
              "Test फाइलों का नाम *.test.vj रखें और node vajra.js test . चलाएँ",
              "new प्रोजेक्ट ढाँचा बनाता है; build standalone HTML बनाता है",
          ],
          code=r'''node vajra.js run main.vj
node vajra.js test .
node vajra.js check main.vj
node vajra.js new shop --fullstack
node vajra.js build main.vj
node vajra.js serve main.vj''',
          narration="Test बस कोड हैं। शर्त और मैसेज के साथ assert लिखें। Test को dot test dot v j में खत्म होने वाली फाइलों में सेव करें, और सब चलाने के लिए node vajra dot j s test dot चलाएँ। CLI में syntax के लिए check, प्रोजेक्ट ढाँचे के लिए new, standalone HTML के लिए build और web server के लिए serve भी है। अगले भाग में हम डेटा डैशबोर्ड, एनिमेशन, 3D सीन, फुल-स्टैक वेबसाइट और सिक्योरिटी लैब बनाएँगे।"),
        S("outro", title="आगे: Part 3", kicker="मज़ेदार हिस्सा",
          subtitle="डेटा और चार्ट · 2D और 3D एनिमेशन · फुल-स्टैक वेबसाइट · सिक्योरिटी लैब",
          lines=[
              "Module 7 — डेटा: table, stats और plot चार्ट",
              "Module 8 — एनिमेशन, कार्टून और 3D (WebM रिकॉर्ड)",
              "Module 9 — फुल-स्टैक वेबसाइट",
              "Module 10 — अनुमति वाले सिक्योरिटी लैब",
          ],
          narration="आगे मज़ेदार हिस्सा है: डेटा table, animated चार्ट, वीडियो रिकॉर्डिंग के साथ 2D और 3D एनिमेशन, फुल-स्टैक वेबसाइट और अनुमति वाले सिक्योरिटी लैब। चलिए बनाते हैं!"),
    ],
})

# ============================================================ VIDEO 3 — MASTER (हिंदी)
VIDEOS.append({
    "id": "course-master-hi",
    "module": "m7",
    "title": "Part 3 — डेटा, एनिमेशन, 3D, फुल-स्टैक और सिक्योरिटी लैब",
    "duration_label": "3:40",
    "theme": {"top": [5, 10, 24], "bottom": [8, 16, 44], "accent": [34, 211, 238], "accent2": [244, 114, 182]},
    "scenes": [
        S("intro", title="डेटा, एनिमेशन और फुल-स्टैक", kicker="PART 3 · मॉड्यूल 7 से 10",
          subtitle="डैशबोर्ड · WebM वीडियो के साथ कार्टून और 3D दुनिया · असली वेबसाइट · अनुमति वाले सिक्योरिटी लैब",
          chips=["table + plot", "anim + anim3d", "server + db", "sec + scope"],
          narration="Part three में आपका स्वागत है, पावर टूल। आप CSV डेटा को animated चार्ट में बदलेंगे, कार्टून और 3D सीन बनाएँगे जिन्हें वीडियो में रिकॉर्ड कर सकते हैं, API और डेटाबेस के साथ फुल-स्टैक वेबसाइट भेजेंगे, और अनुमति वाले सिक्योरिटी लैब सुरक्षित तरीके से देखेंगे।"),
        S("lesson", title="Table और CSV", kicker="मॉड्यूल 7 · डेटा",
          bullets=[
              "table.csv(text) नंबर अपने आप बदलता है",
              "where, sortBy, map, groupAgg, join, summary, toCsv",
              "table.rows(t) छापने या लूप के लिए सादे map देता है",
          ],
          code=r'''set sales table.csv("team,sales\n dev,120\n ops,80\n dev,150")
set byTeam table.groupAgg(sales, "team", {sales: ["sum", "mean"]})
say json.build(table.rows(byTeam))
set top table.sortBy(sales, "sales", "desc")
say str(table.rows(table.head(top, 2)))''',
          narration="Table मॉड्यूल एक छोटी spreadsheet जैसा है। Table dot csv comma से अलग टेक्स्ट पढ़ता है और नंबर अपने आप बदलता है। Rows क्रम में लगाने के लिए table dot sortBy, lambda से filter के लिए table dot where, सारांश के लिए table dot groupAgg, जैसे हर team की कुल और औसत बिक्री, और दो table जोड़ने के लिए table dot join इस्तेमाल करें। Table dot rows सादे map देता है जिन पर आप लूप चला सकते हैं या JSON में बदल सकते हैं।"),
        S("lesson", title="plot के साथ animated चार्ट", kicker="मॉड्यूल 7 · चार्ट",
          bullets=[
              "plot.bar / line / pie / donut / area → animated SVG",
              "विकल्प: labelKey, valueKey, title, width, height, colors",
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
          narration="चार्ट बने-बनाए हैं। अपने डेटा और विकल्पों के साथ plot dot bar, line, pie, donut या area बुलाएँ। Plot एक self-contained animated SVG चार्ट देता है: कोई चार्ट लाइब्रेरी नहीं, कोई सेटअप नहीं। चार्ट दिखाने के लिए show करें और preview में देखें। Runner में Preview टैब खोलें और share करने योग्य रिपोर्ट पेज के लिए Download HTML क्लिक करें। Command line पर node vajra dot j s render report dot v j चलाएँ।"),
        S("lesson", title="anim के साथ 2D एनिमेशन", kicker="मॉड्यूल 8 · एनिमेशन",
          bullets=[
              "anim.scene({w, h, duration, fps, gradient})",
              "आकार: rect, circle, ellipse, triangle, star, polygon, path, line, text, image",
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
          narration="अब एनिमेशन। एनिमेशन तत्वों और ट्रैक्स की timeline है। width, height, duration और frames per second के साथ scene बनाएँ। तत्व जोड़ें: rectangle, circle, ellipse, triangle, star, polygon, path, line, text और image। Keyframe list से किसी भी property को एनिमेट करें, जैसे x one hundred sixty से one thousand तक, inOutCubic, outBounce या outElastic जैसी easing के साथ। फिर scene दिखाएँ। Player में play करें, scrub करें, PNG frame सेव करें और पूरी चीज़ WebM वीडियो में रिकॉर्ड करें।"),
        S("lesson", title="आकारों से कार्टून किरदार", kicker="मॉड्यूल 8 · कार्टून",
          bullets=[
              "circle, path और polygon से किरदार बनाएँ",
              "outBounce + yoyo + repeat = उछलता कार्टून मोशन",
              "अपना कार्टून सेव करने के लिए player में Record WebM दबाएँ",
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
          narration="कार्टून इसी तरह बनते हैं: सरल आकारों से किरदार बनाएँ। सिर के लिए एक circle, कान और आँखों के लिए छोटे circle, मुस्कान के लिए मुड़ा हुआ path और टोपी के लिए triangle। हिस्सों को list में रखें, फिर लूप चलाकर हर एक को outBounce, yoyo और repeat से उछलते कार्टून हॉप के लिए एनिमेट करें। रंग बदलें, पूँछ जोड़ें और इसे अपना बनाएँ।"),
        S("lesson", title="anim3d के साथ असली 3D", kicker="मॉड्यूल 8 · 3D",
          bullets=[
              "anim3d.scene({grid: true, yaw, pitch, zoom}) + box / sphere",
              "x, y, z, rx, ry, rz, scale, opacity एनिमेट करें; camera घुमाएँ",
              "show w → Record WebM vajra-3d.webm सेव करता है",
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
          narration="3D के लिए anim3d मॉड्यूल इस्तेमाल करें। यह software 3D इंजन है, इसलिए कोई WebGL सेटअप नहीं है। Grid, gradient और camera-setting के साथ scene बनाएँ। Width, height और depth वाले box और shaded sphere जोड़ें। Position, rotation, scale और opacity एनिमेट करें, और animateCamera से camera घुमाएँ। Scene दिखाएँ, फिर अपना 3D वीडियो सेव करने के लिए Record WebM दबाएँ। Terminal से node vajra dot j s render scene dot v j से render करें।"),
        S("lesson", title="फुल-स्टैक API", kicker="मॉड्यूल 9 · वेबसाइट",
          bullets=[
              "server.create() + get / post / put / delete route",
              "app.handle(req) route को memory में टेस्ट करता है — port नहीं चाहिए",
              'static("public") + serve(3000) + db SQLite',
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
          narration="फुल-स्टैक वेबसाइट app से शुरू होती हैं: server dot create। Route get, post, put, patch, delete इस्तेमाल करते हैं। Path parameter जैसे colon id, query string और JSON body आपके handler को मिलते हैं। डेटा और status code के साथ server dot json वापस करें। जादुई method है app dot handle: यह memory में असली router से request भेजता है, कोई port नहीं चाहिए, इसलिए आपके API test ब्राउज़र और CLI दोनों में चलते हैं। असली चीज़ के लिए, फ्रंटएंड फाइलों के लिए app dot static बुलाएँ, और port three thousand खोलने के लिए app dot serve। Scaffold कमांड, node vajra dot j s new shop dash dash fullstack, आपके लिए API, फ्रंटएंड और test बना देता है। db मॉड्यूल से SQLite जोड़ें और भेजें।"),
        S("lesson", title="अनुमति वाले सिक्योरिटी लैब", kicker="मॉड्यूल 10 · पहले नैतिकता",
          bullets=[
              'किसी भी network call से पहले scope "host" ज़रूरी है',
              "sec.identify, crack, rot13, xorHex / unxorHex",
              "sec.ports (CLI) और sec.headerAudit — केवल scope के अंदर",
          ],
          code=r'''scope "lab.local"

set h "5d41402abc4b2a76b9719d911017c592"
say sec.identify(h)
say str(sec.crack(h, ["admin", "hello"]))
say sec.rot13("Vajra")

set enc = sec.xorHex("lab note", "key")
say enc
say sec.unxorHex(enc, "key")''',
          narration="Vajra में आपके अपने सिस्टम, CTF चुनौतियों और अनुमति वाले bug bounty प्रोग्राम के लिए अनुमति वाला सिक्योरिटी टूलकिट भी है। किसी भी network call से पहले आपको scope घोषित करना होगा। Scope के बाहर का कोई भी host साफ़ error के साथ ब्लॉक हो जाता है। sec मॉड्यूल में identify, wordlist से crack, rot thirteen, xorHex और command line से ports और headerAudit जैसे helper हैं। नियम सरल है: केवल वही टेस्ट करें जिसका स्वामित्व आपका है या टेस्ट करने की लिखित अनुमति है।"),
        S("lesson", title="चलाएँ और भेजें — चेकलिस्ट", kicker="कैसे चलाएँ · PART 3",
          bullets=[
              "Runner: Run दबाएँ; show आउटपुट के लिए Preview टैब",
              "एनिमेशन: Preview → Record WebM या PNG frame",
              "टर्मिनल: node vajra.js render anim.vj → HTML player खोलें",
              "फुल-स्टैक: new shop --fullstack → test . → serve main.vj",
          ],
          narration="यह रही सब कुछ चलाने की त्वरित संदर्भ सूची। Runner में चलाने के लिए Run दबाएँ, और वेबसाइट, चार्ट, एनिमेशन और 3D सीन के लिए Preview टैब खोलें। Preview टैब में अपना एनिमेशन सेव करने के लिए Record WebM या PNG इस्तेमाल करें। Terminal में standalone player HTML बनाने के लिए node vajra dot j s render anim dot v j चलाएँ। फुल-स्टैक के लिए new dash dash fullstack से scaffold करें, node vajra dot j s test dot से test चलाएँ, और node vajra dot j s serve main dot v j से server शुरू करें।"),
        S("outro", title="बहुत बढ़िया! अब 11 प्रोजेक्ट बनाएँ", kicker="ग्रेजुएशन",
          subtitle="course.html खोलें · एक प्रोजेक्ट चुनें · जो बनाएँ शेयर करें",
          lines=[
              "11 मॉड्यूल · 67 पाठ · 11 प्रोजेक्ट — 100% मुफ़्त",
              "हर उदाहरण ब्राउज़र Runner में लाइव चलता है",
              "ramdularpandit516-sudo.github.io/vajra/course.html",
              "Vajra 5.1 Tagra — खुशी से कोड करें!",
          ],
          narration="यही पूरा कोर्स है। ग्यारह मॉड्यूल, सड़सठ पाठ और ग्यारह प्रोजेक्ट। course dot h t m l खोलें, अपना अगला प्रोजेक्ट चुनें और कुछ शानदार बनाएँ। जो बनाएँ, वह शेयर करें। खुशी से कोड करें!"),
    ],
})

BY_ID = {v["id"]: v for v in VIDEOS}
