# मोटू — खान का अपना असिस्टेंट (Phase 1: बात + याद)

Khan ka apna assistant, malik sirf Khan. Motu computer par baitha typing karta hai,
white typing area me black text type hota hai, cute keyboard keys dabti hain,
status: सुन रहा हूँ / सोच रहा हूँ / काम कर रहा हूँ / बोल रहा हूँ।

## Files
- `server.js` — zero-dependency Node server (PORT env, /health, PIN, POST /api/chat)
- `public/index.html` — ek halki page, koi bundle nahi (phone par blank screen na ho)
- `public/motu.webp` — Motu character (480px, ~25KB)
- `memory.md` — Khan ke kaam ki yaad (Khanzaada, T Khan, Noor, rules); server system prompt me jata hai
- `render.yaml` — Render free plan

## PIN
- Pehli baar Khan khud apna PIN (4-8 number) set karta hai, salted scrypt hash server par.
- **Limit:** Render free par disk nahi, to server restart/redeploy par PIN reset ho jayega aur Khan ko dobara set karna padega. Pakka rakhna ho to disk add karke env `DATA_FILE=/data/data.json` set karo (disk ka kharch pehle Khan ko bata kar ijazat se).
- PIN kabhi chat me mat mango.

## Brain
Free no-key chain (pehla jawab dene wala jeet-ta hai, page ke neeche naam dikhta hai):
APIsFreeLLM (uncensored; Muse network par 403 child_safety aaya tha, Render IP par chal sakta hai)
→ Vireonix → FLM → Pollinations. Koi keyword/fixed-jumle brain nahi; sab down hon to saaf Hindi error.
Free brain ki roz limit hai, jawab ~10-14 second lag sakta hai. Mazboot paid brain Phase 4 me,
exact total bata kar Khan ki ijazat se hi.

## Deploy (Render build minutes reset ke baad, free)
1. GitHub par naya public repo `khan-assistant`, saari files isi structure me upload
   (server.js, package.json, render.yaml, README.md, memory.md root par; public/index.html, public/motu.webp).
2. Render → New Web Service → repo → plan **Free** ($0), build khaali/`npm install`, start `npm start`.
3. Deploy ke baad link kholo: PIN screen → Khan apna PIN set kare → hara कॉल button → mic Allow → baat.
4. Free tier soyega: pehla open ~1 minute lag sakta hai. Jaagta rakhne ka chhota pack sirf Khan ki ijazat + exact total ke baad.

## Limits (saaf)
- Haath ki movement photo par animation hai (bob/tilt + keyboard keys), asal video movement nahi.
- Mic/TTS asal check Khan ke phone par hi hoga.
- Exact Muse copy nahi; 2x tez / zyada knowledge guarantee nahi.
- Minor/harm/fraud/theft/virus/spoofing system nahi banta.

## Power (Khan: "कोशिश करने को पावरफुल बनाना है")
Free/no-spend me jitna powerful ho sakta hai, utna kiya:
- Sabse khula free dimag (APIsFreeLLM uncensored) pehle, 10s timeout; phir Vireonix/FLM/Pollinations
  teeno ki race — jo pehle jawab de wahi, taaki reply tez mile (local test ~13-16s, race se kam hona chahiye).
- Poori memory snapshot (memory.md) har jawab me system prompt ke saath; chat history 30 messages tak yaad.
- Jawab lamba ho sakta hai (max 700 tokens), fixed-jumle brain bilkul nahi.

### Paid mazboot dimag kya dega (sirf Khan ki ijazat + exact total pehle)
- Groq gpt-oss-120b (~$0.33/$0.71 per 1M tokens) ya DeepSeek V3.2/Coder (~$0.28/$0.40, $0.14/$0.28):
  code samajhna, bade app fix, tez aur zyada sahi jawab, roz ki free limit khatm.
- Venice uncensored (~$0.10/$0.45 per 1M): bado wali khuli baat bina rok.
- Andaza: roz ~100 chhote jawab = mahine ke kuch dollar ke dayre me; monthly cap server par lagega.
- Prices Dec 2026 readings hain, lagate waqt phir check honge. Bina Khan ki saaf ijazat koi paid dimag nahi lagega.

## Builder power (Khan: "कोई और एप्लीकेशन/वेबसाइट बनाऊँ ये बना पाए")
- Motu nayi app/website ka poora code likh sakta hai (HTML/CSS/JS/Node, halki single-page pehle),
  file-by-file, har step simple Hindi me samjhakar.
- UI me "नई वेबसाइट/ऐप बनाओ" button hai jo ye baat shuru karta hai.
- Gate hamesha: pehle demo/test → Khan OK → tab GitHub commit/deploy. Bina OK live nahi,
  bina ijazat + exact total kharch nahi.
- Phase plan: Phase 3 (GitHub gate) ke saath builder flow judega — Motu code likhega,
  demo/test banega, Khan phone par check karega, OK ke baad deploy.
- **Sach limit:** badi apps me galti ho sakti hai, ek baar me perfect guarantee nahi;
  isliye test gate aur Khan ki phone check hamesha zaroori hai.
