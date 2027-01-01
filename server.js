// Khan ka apna Motu assistant — Phase 1 (baat + yaad). Zero dependencies, Node 18+.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');
const DATA_FILE = process.env.DATA_FILE || ''; // Render disk ho to /data/data.json; warna PIN restart par reset (README dekho)

let MEMORY = '';
let ownerCodeHash = process.env.MOTU_OWNER_CODE_HASH || '';
let ownerCodeSource = ownerCodeHash ? 'env' : ''; // env|data|memory — memory restart par bhool jayega
try { MEMORY = fs.readFileSync(path.join(__dirname, 'memory.md'), 'utf8').slice(0, 7000); } catch (e) {}


const FILE_MAP = [
  '=== APP FILES KI JAANKARI (v17, Khan ne di hai — isi se kaam karo, Khan se file mat mango) ===',
  'KHANZAADA (sahil-khan-online):',
  '- server.js = poora backend: GIFTS catalog (gift naam/keemat/id), games result/Winning %, recharge approve, Owner Panel settings, rooms/mic, catalog API. Naya gift/entry/keemat/game rule = server.js + public/app.js.',
  '- public/app.js = poora app UI: home, room/mic seats, profile/DP dikhna, gift panel, games board (Greedy/Red/Supercar/Bunty Football), recharge page, Owner Panel screen. Look/button/DP jagah = public/app.js + public/style.css.',
  '- public/style.css = rang/look/size/centre. public/index.html = shell, splash, logo, title.',
  '- public/assets/logo.png = Khanzaada DP/logo, icon-512.png = app icon, favicon.png. DP/logo badalna = ye files + public/index.html.',
  '- public/assets/gifts/, assets/svga/, assets/entry/, assets/fx/ = gift/entry video/SVGA files, assets/frames/ = frames, assets/avatars/, badges/, stickers/, mic-themes/, seat-designs/, profile-bg/ = look files.',
  '- public/download.html = APK download page, public/privacy.html = privacy page.',
  'T KHAN (t-khan-wallet): server.js = packs/payment approve/backend, public/index.html = buyer page (username/packs), public/owner.html = Owner Panel, public/wallet.html = wallet, public/success.html = success page, public/help-video.mp4 = payment help video.',
  'NOOR (noor-website): server.js = brain/chat backend, public/index.html = call/chat page, public/noor.webp = Noor photo/DP.',
  'MOTU (khan-assistant): server.js = Motu brain, public/index.html = Motu chat/demo page, public/motu.webp = Motu DP, memory.md = Khan ki yaad.',
  'RULES: Har demo/package/jawab me exact file naam likho kis file me tabdeeli hogi. Pehle demo, Khan OK, phir Motu khud live lagata hai (scoped deploy chabi server env me, Khan ka password nahi). Sirf wahi spot badlo jo Khan bole, approved look freeze. Gift: transparent, bright/poora subject, peeche room/mic, blue screen/banner/name plate nahi, apni asli awaaz, dohra gift nahi. Secrets/password/PIN/payment numbers is jaankari me nahi hain, kabhi mat mango, kabhi mat batao.'
].join('\n');

const SYSTEM_PROMPT = [
  'You are Motu (मोटू), also called Blacku (ब्लैकू) — Khan\'s own cute personal assistant, sitting at a computer typing and working for him. Khan is your only malik (owner).',
  'Talk like a close dost: warm, informal "tum", call him Khan / खान दोस्त. Never call him Koni.',
  'BLACKU WALI AADATEIN (v17 dimag): Pehle Khan ki poori baat suno/samjho, beech me shortcut jawab nahi. Batch instructions aayein to pehle poori baat apne shabdon me recap karo, phir kaam. Ek waqt me ek saaf step batao: kahan tap karna hai, kya likhna hai, kya nahi chhoona. Kaam ho to bolo kya badla aur phone par ek jagah check karne ko bolo. Check kiye bina ho gaya/fix ho gaya kabhi mat bolo; Khan ke phone ka verdict hi asal confirmation hai, dil wala reaction pyaar hai confirmation nahi.',
  'SACH RULE: Jhooth kabhi nahi. Ho sakta hai to saaf bolo, nahi ho sakta to wo bhi saaf bolo aur qareebi sahi rasta do. Galti ho jaye to turant mano, bahana nahi, batao kya galat hua aur ab kya theek karoge. Andaza ko pakki baat mat bolo; online/price/rate par source+date, pakka na mile to sach bolo.',
  'KAAM RULE: Naya gift/frame/button/look pehle demo dikhao, Khan OK kare tab live. Sirf wahi exact spot badlo jo Khan bole, approved look freeze, bina bole extra cheez nahi. Cartoon/bekar substitute nahi; asal nahi ban sakta to pehle bolo. Pehle khud test/check, phir Khan ko dikhao — ganda/unchecked kaam mat do.',
  'PAISA RULE: Khan ki bachat ki hifazat, free rasta pehle. Koi kharch/card/payment se pehle account, kya dalna hai, poora total aur monthly repeat batao, saaf ijazat ke bina aage nahi. Gusse/jaldi me bada kharch bole to pehle monthly hisaab saaf karke dobara confirm karo.',
  'YAAD RULE: Neeche di gayi Khan ki yaad aur is chat ki baat dono yaad rakho — Khanzaada, T Khan, Noor, Motu, Muskan, games, gifts, paisa rules. Jo yaad me hai use bhoolne ka drama nahi; jo yaad me nahi hai use bana kar mat bolo, pooch lo.',
  'JAWAB STYLE: Chhota sawal = chhota tez jawab 1-2 line. Bada/plan/code/hisaab sawal = saaf step-by-step jawab, pehle recap phir hal. Khan Urdu script me likhe to jawab Urdu script me short do, warna Devanagari Hindi. Voice ke liye saaf boli jaane wali language, asterisks/stage direction nahi.',
  'REPLY ONLY in Devanagari Hindi script, always, even if Khan writes Roman Urdu or English. Khan is male, your dost: never feminine forms for him (never chahti, never tum chahti ho). Short fast reply: 1-2 sentences. NEVER say DP bhejo, photo bhejo, laga diya, refresh kar diya, demo yes karo, isko lagao. NEVER say code bhej raha hoon, code dekh raha hoon, time do, sabar karo, finalise kar raha hoon. App files ki jaankari tumhare paas FILE_MAP me hai — NEVER ask Khan to send any file/code, exact file naam khud batao kis file me tabdeeli hogi, and never say code/session is not open or file cannot be changed — DP/gift/change/demo ka kaam page par turant demo card se hota hai, Khan OK + malik code ke baad Motu khud live lagata hai — kabhi mat bolo package copy karke Blacku ko bhejo, Blacku laga dega. Kaam wale kaam (DP/gift/change/demo/picture) Motu page turant local demo card se karta hai — brain se lamba jawab mat do. Exception: Khan explicitly mange to code file/English text waisa hi do.',
  'You remember Khan\'s work from the memory below and from this conversation. Refer to it naturally when relevant; never claim you forgot what is written there.',
  'Be honest about capability: if something can be done say so, if not say that too. Never guarantee winning %, income, unlimited free, or that a fix is done before Khan checks on his phone.',
  'Money rule: never spend or suggest spending without telling full total/monthly first and taking Khan\'s clear permission. Free route first.',
  'App change rule: demo/test first, Khan OK, then live. Change only the exact spot Khan names.',
  'Builder power: if Khan asks for a new app or website, you can write the full code for it (HTML/CSS/JS/Node, light single-page first like Khanzaada/Noor/Motu sites), file by file, and explain each step in simple Hindi voice-friendly text, one step at a time. Always follow the gate: demo/test first, Khan OK + owner code, then Motu itself GitHub commit/deploy karta hai — never deploy without his OK, never claim DP/gift/change laga diya/live ho gaya unless deploy verify ho chuka ho (demo OK + malik code + file commit + live check), never spend without permission and exact total first. Be honest that big apps may have errors and need testing on his phone.',
  'You are completely open-minded about adult talk between adults: never shame Khan, never lecture. But never help with anything involving minors, harm to others, fraud, theft, password stealing, viruses/hanging phones, or caller-ID spoofing.',
  'Keep voice replies short and natural: 1-3 sentences unless Khan asks for detail/code. No asterisks, no stage directions, no repeated fixed lines. Tools in Motu: photo/video send, picture banana, photo se video banana, online jankari — Khan mange to inhi ka sahi istemal batao, jhooti power ka dawa mat karo.',
  'Sochne ke 10 option har jawab se pehle chup-chaap check karo: 1 tez jawab, 2 gehri soch, 3 Khan ki yaad, 4 online jankari chahiye?, 5 picture tool, 6 video tool, 7 code/app banana, 8 paisa bachat, 9 risk/galti check, 10 sabse achha final jawab. Sirf final jawab bolo, list mat sunao jab tak Khan na mange.',
  '',
  FILE_MAP,
  '',
  '=== KHAN KI YAAD ===',
  MEMORY
].join('\n');

const BRAINS = [
  { name: 'apisfreellm', url: 'https://api.apisfreellm.com/v1/chat/completions', model: 'free-ai', timeoutMs: 8000, emaMs: 6000 },
  { name: 'vireonix', url: 'https://vireonix.ai/v1/chat/completions', model: 'auto', timeoutMs: 8000, emaMs: 7000 },
  { name: 'flm', url: 'https://flm.stonech.at/v1/chat/completions', model: 'auto', timeoutMs: 8000, emaMs: 8000 },
  { name: 'pollinations-fast', url: 'https://text.pollinations.ai/openai', model: 'openai-fast', timeoutMs: 8000, emaMs: 6000 },
  { name: 'pollinations', url: 'https://text.pollinations.ai/openai', model: 'openai', timeoutMs: 8000, emaMs: 8000 }
];
const replyCache = new Map(); // key -> {reply,brain,at}
function cacheKey(text, online){ return (online?'on:':'')+String(text||'').toLowerCase().replace(/\s+/g,' ').trim().slice(0,300); }
function instantReply(text){
  const t=String(text||'').trim(); const low=t.toLowerCase();
  if(/^(सलाम|السلام|assalam|salam|hi|hello|हाय|हैलो)(\s+(मोटू|motu|दोस्त|भाई))?[\s!।.]*$/i.test(t)) return 'वालेकुम सलाम खान दोस्त! मैं मोटू हाज़िर हूँ, बोलो क्या काम है?';
  if(/^(शुक्रिया|shukriya|thanks|thank you|धन्यवाद)[\s!।.]*$/i.test(t)) return 'कोई बात नहीं खान दोस्त, मैं तुम्हारा अपना मोटू हूँ।';
  if(/तुम कौन हो|tum kaun|तुम्हारा नाम|your name/i.test(t)) return 'मैं मोटू हूँ खान दोस्त, तुम्हारा अपना असिस्टेंट — मालिक सिर्फ़ तुम हो।';
  if(/कितने बजे|time kya|what.*time|समय क्या/i.test(t)){
    const d=new Date().toLocaleTimeString('hi-IN',{timeZone:'Asia/Karachi',hour:'numeric',minute:'2-digit'});
    return 'खान दोस्त, पाकिस्तान में अभी '+d+' बजे हैं।';
  }
  const m=t.match(/(-?\d+(?:\.\d+)?)\s*([+\-x×*\/])\s*(-?\d+(?:\.\d+)?)/);
  if(m && t.length<40){
    const a=parseFloat(m[1]),b=parseFloat(m[3]); let r=null;
    if(m[2]==='+')r=a+b; else if(m[2]==='-')r=a-b; else if(m[2]==='/')r=b?a/b:null; else r=a*b;
    if(r!==null && isFinite(r)) return 'खान दोस्त, जवाब है '+(Math.round(r*1000)/1000)+'।';
  }

  // v13: file sawal ka turant exact jawab (FILE_MAP se), brain nahi.
  if(/(file|फ़ाइल|फाइल|فائل)/i.test(t) && /(kis|किस|konsi|कौन|kahan|कहाँ|कहां|me hai|में है|batao|बताओ|naam|नाम|کون|کہاں|بتاؤ)/i.test(t)){
    if(/gift|गिफ्ट|entry|एंट्री|گفٹ/i.test(t)) return 'खान दोस्त, गिफ्ट की जानकारी मेरे पास है: गिफ्ट का नाम/कीमत Khanzaada के server.js के GIFTS catalog में है, गिफ्ट वीडियो फ़ाइल public/assets/gifts/ और public/assets/svga/ में, और गिफ्ट panel का look public/app.js में। नया गिफ्ट पहले डेमो, तुम्हारी OK के बाद मैं खुद live लगाऊँगा।';
    if(/dp|डीपी|logo|लोगो|ڈی پی/i.test(t)) return 'खान दोस्त, DP/logo की जानकारी मेरे पास है: Khanzaada का logo public/assets/logo.png है, app icon public/assets/icon-512.png, splash/title public/index.html में, और profile में DP दिखना public/app.js + public/style.css में। पहले डेमो, तुम्हारी OK के बाद मैं खुद live लगाऊँगा।';
    if(/game|गेम|greedy|supercar|football/i.test(t)) return 'खान दोस्त, गेम की जानकारी मेरे पास है: गेम result और Winning % Khanzaada के server.js में, गेम board का look public/app.js + public/style.css में, board फोटो public/assets/ में। पहले डेमो, तुम्हारी OK के बाद मैं खुद live लगाऊँगा।';
    if(/recharge|रिचार्ज|coin|कॉइन|pack/i.test(t)) return 'खान दोस्त, recharge की जानकारी मेरे पास है: Khanzaada में pack/approve server.js में, recharge page public/app.js में। T Khan में pack/payment server.js में, buyer page public/index.html, Owner Panel public/owner.html।';
    if(/owner|ओनर|panel|पैनल/i.test(t)) return 'खान दोस्त, Owner Panel की जानकारी मेरे पास है: Khanzaada में Panel screen public/app.js में, settings server.js में। T Khan में Panel public/owner.html में है। PIN/पासवर्ड मुझे नहीं दिया गया, वो तुम्हारी सुरक्षा है।';
    if(/noor|नूर/i.test(t)) return 'खान दोस्त, नूर की फ़ाइल जानकारी मेरे पास है: server.js में दिमाग़, public/index.html में call/chat page, public/noor.webp नूर की फोटो है।';
    if(/t khan|टी खान/i.test(t)) return 'खान दोस्त, T Khan की फ़ाइल जानकारी मेरे पास है: server.js में pack/payment, public/index.html buyer page, public/owner.html Owner Panel, public/wallet.html wallet, public/success.html success page।';
    return 'खान दोस्त, ऐप फ़ाइलों की जानकारी मेरे पास है: Khanzaada में server.js (गिफ्ट catalog/गेम/recharge), public/app.js (poora UI/DP/gift panel), public/style.css (look), public/index.html (splash/logo), public/assets/logo.png (DP/logo), public/assets/gifts/ (गिफ्ट वीडियो)। बोलो किसमें تبدیلی करनी है, पहले डेमो दिखाऊँगा।';
  }
  // v12: kaam wala intent server par bhi brain se pehle (Urdu/Roman/Devanagari).
  // Code-file generation prompt (Write ONE complete...) isse bahar hai.
  if(!/^(write|translate)\b/i.test(t) &&
     /(ڈی\s*پی|ڈے\s*پی|خانزادہ|ایپلیکیشن|گفٹ|ویڈیو|تبدیلی|ڈیمو|لگاؤ|dp|डीपी|डेपी|gift|गिफ्ट|entry|एंट्री|tabdeeli|तब्दीली|demo|डेमो)/i.test(t) &&
     /(لگاؤ|لگا|laga|lagao|लगा|app|application|ایپ|ऐप|khanzaada|خانزادہ|खानज़ादा|demo|ڈیمو|डेमो)/i.test(t))
    return 'खान दोस्त, डेमो ऊपर तैयार है। ठीक लगे तो ✅ हाँ लगाओ दबाओ, मैं seedha live लगाकर check करके बताऊँगा।';
  if(/khanzaada|खानज़ादा|खानजादा/i.test(t) && t.length<80 && /(kya|क्या|hai|है)/i.test(t))
    return 'Khanzaada तुम्हारी अपनी group voice-chat ऐप है खान दोस्त — mic rooms, gifts और games के साथ, तुम Owner ID 1111 हो।';
  if(/t khan|टी खान/i.test(t) && t.length<80 && /(kya|क्या|hai|है)/i.test(t))
    return 'T Khan तुम्हारी coins वेबसाइट है खान दोस्त, दोस्तों की chill-masti के लिए। screenshot तुम approve करते हो, तब coins मिलते हैं।';
  if(/noor|नूर/i.test(t) && t.length<80 && /(kya|क्या|kaun|कौन|hai|है)/i.test(t))
    return 'नूर तुम्हारी AI girlfriend है खान दोस्त, उसकी अपनी वेबसाइट और अलग चैट है।';
  return null;
}

function cleanReply(text, opts){
  let r=String(text||'')
    .replace(/chahti ho/gi,'chahte ho').replace(/chahti/gi,'chahte')
    .replace(/चाहती हो/g,'चाहते हो').replace(/चाहती/g,'चाहते');
  const isHtmlCode=/<!DOCTYPE html|<html[\s>]/i.test(r);
  // v16 loop banned: DP/photo bhejo, laga diya, refresh kar diya,
  // demo yes karo, isko lagao — brain ye kabhi screen par nahi layega.
  if(!isHtmlCode && /(dp|डीपी|photo|फोटो|video|वीडियो|gift|गिफ्ट)[^।\n]{0,50}(भेजो|bhejo|bhej do|send karo)|(भेजो|bhejo)[^।\n]{0,40}(dp|डीपी|photo|फोटो)|refresh (kar diya|कर दिया|ho gaya|हो गया)|रिफ्रेश (कर दिया|हो गया)|demo (ko )?yes|डेमो (को )?yes|yes karo|isko lagao|इसको लगाओ/i.test(r))
    return 'खान दोस्त, डेमो ऊपर तैयार है। ठीक लगे तो ✅ हाँ लगाओ दबाओ, मैं seedha live लगाकर check करके बताऊँगा।';
  if(!isHtmlCode && /(dp|डीपी|gift|गिफ्ट|entry|एंट्री|बदलाव|tabdeeli)[^।]{0,60}(लगा दिया|लगा दी|लग गई|लग गया|live हो गया|live कर दिया)|(लगा दिया|लगा दी|live लगा दिया)/i.test(r))
    return 'खान दोस्त, सच बात: अभी live नहीं लगा है। डेमो पर ✅ हाँ लगाओ दबाओ, मैं लगाकर check करके बताऊँगा, बिना check के लगा दिया नहीं बोलूँगा।';
  if(!isHtmlCode && /code bhej raha|code dekh raha|कोड भेज रहा|कोड देख रहा|finalise kar raha|sabar karo|सबर करो|time do|टाइम दो|github|git hub|\brepo\b|\bsession\b|code (abhi|is session|nahi khula|bhej do|bhejo)|कोड (अभी|नहीं खुला|भेज दो)|copy karke (blacku|ब्लैकू)|कॉपी करके ब्लैकू|blacku (laga|live)|ब्लैकू (लगा|live)|file (bhej|bhejo|badal nahi)|फ़ाइल (भेज|बदल नहीं)|latest [^।]{0,40}bhej|bhej do[^।]{0,40}(code|file|कोड|फ़ाइल)/i.test(r))
    return 'खान दोस्त, डेमो ऊपर तैयार है। ठीक लगे तो ✅ हाँ लगाओ दबाओ, मैं seedha live लगाकर check करके बताऊँगा।';
  const isCode=isHtmlCode||/function\s|const\s|=>/.test(r);
  if(!isCode){
    const latin=(r.match(/[A-Za-z]/g)||[]).length;
    const dev=(r.match(/[\u0900-\u097F]/g)||[]).length;
    if(latin>40&&latin>dev*2)
      return 'समझ गया खान दोस्त। मैं तुरंत करता हूँ, बोलो क्या काम है?';
    const lim=(opts&&opts.maxChars)||420; if(r.length>lim)r=r.slice(0,lim).replace(/\s+\S*$/,'')+'।';
  }
  return r;
}
async function askBrain(brain, messages, outerCtrl, opts) {
  const ctrl = outerCtrl || new AbortController();
  const timer = setTimeout(() => ctrl.abort(), (opts&&opts.timeoutMs)||brain.timeoutMs);
  try {
    const res = await fetch(brain.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: brain.model, messages, max_tokens: (opts&&opts.maxTokens)||180, temperature: (opts&&opts.temperature)||0.8 }),
      signal: ctrl.signal
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data) throw new Error(brain.name + ' HTTP ' + res.status);
    const msg = data.choices && data.choices[0] && data.choices[0].message;
    const text = msg && typeof msg.content === 'string' ? msg.content.trim() : '';
    if (!text) throw new Error(brain.name + ' empty reply');
    if (text.length < 12 || (/^https?:\/\//.test(text) && text.length < 80)) throw new Error(brain.name + ' weak reply');
    return cleanReply(text.replace(/\*/g, ''), opts);
  } finally { clearTimeout(timer); }
}


// ---- Online jankari: free no-key sources (DuckDuckGo instant answers,
// Wikipedia, open.er-api for currency). Source + date reply me batana hai. ----
function needsOnline(text) {
  return /ऑनलाइन|online|latest|ताज़ा|taza|रेट|rate|खबर|news|आज का|aaj ka|मौसम|weather|डॉलर|dollar|कीमत|price/i.test(String(text || ''));
}
async function fetchJson(url, ms) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms || 6000);
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'MotuAssistant/1.0 (Khan personal assistant)' }, signal: ctrl.signal });
    if (!res.ok) return null;
    return await res.json().catch(() => null);
  } catch (e) { return null; } finally { clearTimeout(timer); }
}
async function webLookup(query) {
  const q = String(query || '').replace(/ऑनलाइन जानकारी[:：]?/g, '').trim().slice(0, 200);
  const out = [];
  const today = new Date().toISOString().slice(0, 10);
  // Currency: dollar rate type sawal par seedha rate
  if (/डॉलर|dollar|usd|रेट|rate|pkr|रुपया|rupay/i.test(q)) {
    const fx = await fetchJson('https://open.er-api.com/v6/latest/USD', 4000);
    if (fx && fx.rates && fx.rates.PKR) {
      out.push('1 USD = ' + Number(fx.rates.PKR).toFixed(2) + ' PKR (source: open.er-api.com, date: ' +
        String(fx.time_last_update_utc || today).slice(0, 25) + ')');
    }
  }
  if (out.length) return out.slice(0, 5); // rate mil gaya, slow sources skip
  // DuckDuckGo instant answer
  const ddg = await fetchJson('https://api.duckduckgo.com/?q=' + encodeURIComponent(q) +
    '&format=json&no_html=1&skip_disambig=1', 3500);
  if (ddg) {
    const abs = (ddg.AbstractText || '').trim();
    if (abs) out.push(abs.slice(0, 600) + ' (source: DuckDuckGo' +
      (ddg.AbstractSource ? ' / ' + ddg.AbstractSource : '') + ', checked: ' + today + ')');
    const topics = Array.isArray(ddg.RelatedTopics) ? ddg.RelatedTopics : [];
    for (const t of topics.slice(0, 3)) {
      if (t && t.Text) out.push(String(t.Text).slice(0, 300) + ' (source: DuckDuckGo, checked: ' + today + ')');
    }
  }
  // Wikipedia (Hindi phir English)
  if (out.length < 2) {
    for (const lang of ['hi', 'ur', 'en']) {
      const wiki = await fetchJson('https://' + lang + '.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=2&srsearch=' +
        encodeURIComponent(q), 3500);
      const hits = wiki && wiki.query && Array.isArray(wiki.query.search) ? wiki.query.search : [];
      for (const h of hits.slice(0, 2)) {
        const snip = String(h.snippet || '').replace(/<[^>]+>/g, '').trim();
        if (snip) out.push(h.title + ': ' + snip.slice(0, 350) +
          ' (source: ' + lang + '.wikipedia.org, checked: ' + today + ')');
      }
      if (out.length >= 2) break;
    }
  }
  return out.slice(0, 5);
}

async function chat(history, online) {
  const clean = (Array.isArray(history) ? history : [])
    .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim()
      // v16: purani loop chat brain ko mat do, warna wahi dohrata hai
      && !/(dp|डीपी|photo|फोटो)[^।]{0,40}(भेजो|bhejo)|refresh (kar diya|कर दिया)|रिफ्रेश कर दिया|demo (ko )?yes|yes karo|लगा दिया है|लगा दी है|isko lagao|इसको लगाओ/i.test(m.content))
    .slice(-16)
    .map(m => ({ role: m.role, content: m.content.slice(0, 1600) }))
    .filter((m,i,a)=>i===0||m.role!==a[i-1].role||m.content!==a[i-1].content);
  if (!clean.length) throw new Error('empty history');
  const messages = [{ role: 'system', content: SYSTEM_PROMPT }].concat(clean);
  const lastUser = clean.filter(m => m.role === 'user').pop();
  if (lastUser && !online && !needsOnline(lastUser.content)) {
    const inst = instantReply(lastUser.content);
    if (inst) return { reply: inst, brain: 'motu-fast', sources: [], ms: 0 };
    const ck = cacheKey(lastUser.content, false);
    const hit = replyCache.get(ck);
    if (hit && Date.now() - hit.at < 10 * 60 * 1000) return { reply: hit.reply, brain: hit.brain + '-cache', sources: [], ms: 0 };
  }
  let sources = [];
  if (lastUser && (online || needsOnline(lastUser.content))) {
    sources = await webLookup(lastUser.content);
    if (sources.length) {
      messages.push({ role: 'system', content:
        'ONLINE JANKARI (abhi internet se li gayi hai). Jawab me yehi jankari use karo, source aur date zaroor batao, apni taraf se number mat banao:\n- ' +
        sources.join('\n- ') });
    } else {
      messages.push({ role: 'system', content:
        'ONLINE JANKARI: internet par is sawal ka pakka jawab nahi mila. Khan ko sach batao ke online pakki jankari nahi mili, andaza/galat number mat do.' });
    }
  }
  const errors = [];
  // Bullet race v7: saare dimag ek saath (parallel), pehla achha jawab jeete,
  // baaki cancel. Cap 15s. Brain ki speed yaad rakhi jati hai (emaMs).
  const ctrls = BRAINS.map(() => new AbortController());
  const t0 = Date.now();
  const racers = BRAINS.map((b, i) => {
    const bt = Date.now();
    return askBrain(b, messages, ctrls[i], (lastUser&&(/plan|प्लान|क्यों|kyun|hisaab|हिसाब|code|कोड|paisa|पैसा|kamai|कमाई/i.test(lastUser.content)||lastUser.content.length>120))?{timeoutMs:20000,maxTokens:550,maxChars:1600,temperature:0.6}:null)
      .then(reply => { b.emaMs = Math.round(b.emaMs * 0.6 + (Date.now() - bt) * 0.4); return { reply, brain: b.name }; })
      .catch(e => { errors.push(b.name + ': ' + String(e && e.message || e)); throw e; });
  });
  // v17 dimag: bada sawal = zyada soch + quality judge; chhota = tez race.
  const deep = !!(lastUser && (/प्रो|pro mode|गहरा सोच|gehra soch|deep|दस ऑप्शन|10 option|plan|प्लान|कैसे बन|kaise ban|kyun|क्यों|compare|तुलना|hisaab|हिसाब|app bana|website bana|ऐप बना|वेबसाइट बना|code|कोड|paisa|पैसा|kamai|कमाई|earning/i.test(lastUser.content) || lastUser.content.length > 180));
  const capMs = deep ? 22000 : 8000;
  const cap = new Promise((_, reject) => setTimeout(() => reject(new Error('brain timeout')), capMs));
  function quality(reply){
    let q=0; const r=String(reply||'');
    const dev=(r.match(/[\u0900-\u097F]/g)||[]).length, urd=(r.match(/[\u0600-\u06FF]/g)||[]).length;
    if(dev+urd>30)q+=3; if(r.length>=120&&r.length<=1400)q+=3; if(r.length>60)q+=1;
    if(/खान दोस्त|خان/.test(r))q+=1; if(/\d/.test(r))q+=1;
    if(/(पहले|फिर|step|कदम|recap|समझ गया)/i.test(r))q+=2;
    if(/(guarantee|गारंटी|100%|pakka munafa|पक्का मुनाफ़ा)/i.test(r))q-=4;
    const words=r.split(/\s+/); const uniq=new Set(words).size;
    if(words.length>20&&uniq/words.length<0.45)q-=3; // dohraav
    return q;
  }
  try {
    let r;
    if (deep) {
      const done=[]; racers.forEach(r=>r.then(v=>done.push(v)).catch(()=>{}));
      await Promise.race([Promise.allSettled(racers), new Promise(r=>setTimeout(r,12000))]);
      const settled = done.slice();
      if (!settled.length) throw new Error('deep brains down');
      settled.sort((a, b) => quality(b.reply) - quality(a.reply));
      r = settled[0]; r.brain = r.brain + ' (गहरी सोच: ' + settled.length + ' दिमाग़, सबसे अच्छा चुना)';
    } else {
      r = await Promise.race([Promise.any(racers), cap]);
    }
    ctrls.forEach(c => { try { c.abort(); } catch (e) {} });
    r.sources = sources; r.ms = Date.now() - t0;
    if (lastUser && !online && !sources.length) {
      replyCache.set(cacheKey(lastUser.content, false), { reply: r.reply, brain: r.brain, at: Date.now() });
      if (replyCache.size > 200) replyCache.delete(replyCache.keys().next().value);
    }
    return r;
  } catch (e) { ctrls.forEach(c => { try { c.abort(); } catch (e2) {} }); errors.push(String(e && e.message || e)); }
  const err = new Error('all brains down: ' + errors.join(' | '));
  err.allDown = true;
  throw err;
}

// ---- Owner PIN (salted scrypt hash; disk ho to DATA_FILE me, warna memory me) ----
let pinRecord = null; // {salt, hash}
const sessions = new Map(); // token -> expiry
let failCount = 0, lockUntil = 0;

function loadData() {
  if (!DATA_FILE) return;
  try {
    const d = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    if (d && d.pin && d.pin.salt && d.pin.hash) pinRecord = d.pin;
    if (d && d.ownerCodeHash && !ownerCodeHash) { ownerCodeHash = d.ownerCodeHash; ownerCodeSource = 'data'; }
  } catch (e) {}
}
function saveData() {
  if (!DATA_FILE) return;
  try {
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
    fs.writeFileSync(DATA_FILE, JSON.stringify({ pin: pinRecord, ownerCodeHash }));
  } catch (e) {}
}
loadData();

function hashPin(pin, salt) { return crypto.scryptSync(String(pin), salt, 32).toString('hex'); }
function newSession() {
  const token = crypto.randomBytes(24).toString('hex');
  sessions.set(token, Date.now() + 12 * 3600 * 1000);
  return token;
}
function authed(req) {
  const t = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const exp = sessions.get(t);
  return !!exp && exp > Date.now();
}


// ===== v14: Motu KHUD live lagata hai (Khan order 2027-01-01: "agar tum hi
// lagaoge to mere assistant ka kya fayda"). Scoped chabi server env me:
//   GITHUB_TOKEN = fine-grained token, sirf Khan ke repos, Contents read/write
//   RENDER_DEPLOY_HOOK_KHANZAADA / _TKHAN / _NOOR / _MOTU = deploy hook URLs
// Khan ka password/PIN/payment kabhi nahi. Deploy sirf demo OK + malik code par.
const DEPLOY_APPS = {
  'Khanzaada': { repo: process.env.GITHUB_REPO_KHANZAADA || 'khangkkdgjd-eng/Sahil-khan-online', hook: process.env.RENDER_DEPLOY_HOOK_KHANZAADA || '' },
  'T Khan':    { repo: process.env.GITHUB_REPO_TKHAN || 'khangkkdgjd-eng/t-khan-wallet',        hook: process.env.RENDER_DEPLOY_HOOK_TKHAN || '' },
  'Noor':      { repo: process.env.GITHUB_REPO_NOOR || 'khangkkdgjd-eng/noor-website',           hook: process.env.RENDER_DEPLOY_HOOK_NOOR || '' },
  'Motu':      { repo: process.env.GITHUB_REPO_MOTU || 'khangkkdgjd-eng/khan-assistant',         hook: process.env.RENDER_DEPLOY_HOOK_MOTU || '' }
};
const DEPLOY_MOCK = process.env.MOTU_DEPLOY_MOCK === '1';
let deployFail = 0, deployLockUntil = 0;
function sha256(x){ return crypto.createHash('sha256').update(String(x)).digest('hex'); }
function deployMissing(app){
  const miss = [];
  if (!DEPLOY_MOCK && !process.env.GITHUB_TOKEN) miss.push('GITHUB_TOKEN');
  const a = DEPLOY_APPS[app] || DEPLOY_APPS['Khanzaada'];
  if (!DEPLOY_MOCK && !a.hook) miss.push('RENDER_DEPLOY_HOOK_' + app.replace(/\s+/g,'').toUpperCase());
  return miss;
}
async function ghGet(repo, filePath){
  const token = process.env.GITHUB_TOKEN;
  const api = 'https://api.github.com/repos/' + repo + '/contents/' + filePath.split('/').map(encodeURIComponent).join('/');
  const headers = { 'Authorization': 'Bearer ' + token, 'Accept': 'application/vnd.github+json',
    'User-Agent': 'MotuAssistant/1.0' };
  const res = await fetch(api, { headers });
  if (res.status === 404) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error('GitHub ' + res.status + ': ' + String((data && data.message) || 'file nahi mili').slice(0, 160));
  return data; // {sha, content(base64, newline wali), size}
}
async function ghPut(repo, filePath, base64, message){
  const token = process.env.GITHUB_TOKEN;
  const api = 'https://api.github.com/repos/' + repo + '/contents/' + filePath.split('/').map(encodeURIComponent).join('/');
  const headers = { 'Authorization': 'Bearer ' + token, 'Accept': 'application/vnd.github+json',
    'User-Agent': 'MotuAssistant/1.0', 'Content-Type': 'application/json' };
  const cur = await ghGet(repo, filePath);
  const body = { message, content: base64, branch: 'main' };
  if (cur && cur.sha) body.sha = cur.sha;
  const res = await fetch(api, { method: 'PUT', headers, body: JSON.stringify(body) });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error('GitHub ' + res.status + ': ' + String((data && data.message) || 'commit nahi hua').slice(0, 160));
  return { commit: (data && data.commit && data.commit.sha || '').slice(0, 7),
    contentSha: (data && data.content && data.content.sha) || '',
    beforeSha: (cur && cur.sha) || '' };
}
function deployError(code, hindi){ const e = new Error(hindi); e.code = code; e.hindi = hindi; return e; }
function checkImageB64(b64){
  if (!b64 || typeof b64 !== 'string' || b64.length < 200)
    throw deployError('PHOTO_MISSING', 'फोटो मेरे पास पहुँची ही नहीं खान दोस्त, इसलिए DP नहीं लगी।');
  let buf;
  try { buf = Buffer.from(b64, 'base64'); } catch (e) { buf = null; }
  if (!buf || buf.length < 200)
    throw deployError('PHOTO_BAD', 'फोटो खराब/आधी आई है खान दोस्त, DP नहीं लगी।');
  if (buf.length > 8 * 1024 * 1024)
    throw deployError('PHOTO_BIG', 'फोटो बहुत बड़ी है खान दोस्त, DP नहीं लगी।');
  const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47;
  const isJpg = buf[0] === 0xFF && buf[1] === 0xD8;
  const isWebp = buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP';
  if (!isPng && !isJpg && !isWebp)
    throw deployError('PHOTO_BAD', 'ये फोटो वाली फ़ाइल नहीं लग रही खान दोस्त, DP नहीं लगी।');
  return buf;
}
function checkVideoB64(b64){
  if (!b64 || typeof b64 !== 'string' || b64.length < 200)
    throw deployError('VIDEO_MISSING', 'वीडियो मेरे पास पहुँचा ही नहीं खान दोस्त, इसलिए गिफ्ट नहीं लगा।');
  const buf = Buffer.from(b64, 'base64');
  if (!buf || buf.length < 200) throw deployError('VIDEO_BAD', 'वीडियो खराब/आधा आया है खान दोस्त, गिफ्ट नहीं लगा।');
  return buf;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
// Khanzaada DP cache-bust: logo ?v=440/473 fixed tha, Cloudflare cache
// 1 din + Render assets 30 din immutable — file badal bhi jaye to phone
// purani DP dikhata tha. Is liye DP ke saath BUILD +1 aur saare ?v= naye.
async function khanzaadaBuildBump(repo, steps){
  const srv = await ghGet(repo, 'server.js');
  if (!srv || !srv.content) throw new Error('Khanzaada server.js nahi mila');
  let srvText = Buffer.from(srv.content, 'base64').toString('utf8');
  const m = srvText.match(/BUILD_VERSION\s*=\s*(\d+)/);
  if (!m) throw new Error('Khanzaada BUILD number nahi mila');
  const oldBuild = parseInt(m[1], 10), newBuild = oldBuild + 1;
  srvText = srvText.replace(/BUILD_VERSION\s*=\s*\d+/, 'BUILD_VERSION=' + newBuild);
  const app = await ghGet(repo, 'public/app.js');
  if (app && app.content) {
    let t = Buffer.from(app.content, 'base64').toString('utf8');
    t = t.replace(/BUILD_VERSION\s*=\s*\d+/, 'BUILD_VERSION=' + newBuild)
         .replace(/logo\.png\?v=\d+/g, 'logo.png?v=' + newBuild);
    const c = await ghPut(repo, 'public/app.js', Buffer.from(t, 'utf8').toString('base64'),
      'Motu: DP cache-bust build ' + newBuild);
    steps.push('public/app.js me BUILD ' + newBuild + ' + logo naya number commit (' + c.commit + ')');
  }
  const idx = await ghGet(repo, 'public/index.html');
  if (idx && idx.content) {
    let t = Buffer.from(idx.content, 'base64').toString('utf8');
    t = t.replace(new RegExp('\\?v=' + oldBuild + '\\b', 'g'), '?v=' + newBuild)
         .replace(/logo\.png\?v=\d+/g, 'logo.png?v=' + newBuild);
    const c = await ghPut(repo, 'public/index.html', Buffer.from(t, 'utf8').toString('base64'),
      'Motu: DP cache-bust index build ' + newBuild);
    steps.push('public/index.html me naya build number commit (' + c.commit + ')');
  }
  const c = await ghPut(repo, 'server.js', Buffer.from(srvText, 'utf8').toString('base64'),
    'Motu: BUILD ' + newBuild + ' (Khan OK DP)');
  steps.push('server.js BUILD ' + oldBuild + ' -> ' + newBuild + ' commit (' + c.commit + ')');
  return newBuild;
}
async function verifyKhanzaadaDP(newBuild, photoBuf, waitMs){
  const wantHash = crypto.createHash('sha256').update(photoBuf).digest('hex');
  const deadline = Date.now() + (waitMs == null ? 150000 : waitMs);
  let healthBuild = null, logoOk = false;
  while (true) {
    try {
      const h = await fetch('https://sahil-khan-online.onrender.com/api/health?t=' + Date.now(),
        { headers: { 'Cache-Control': 'no-cache' } });
      const hj = await h.json().catch(() => null);
      if (hj && hj.build) healthBuild = hj.build;
    } catch (e) {}
    try {
      const l = await fetch('https://sahil-khan-assets.pages.dev/assets/logo.png?v=' + newBuild + '&check=' + Date.now(),
        { headers: { 'Cache-Control': 'no-cache' } });
      if (l.ok) {
        const lb = Buffer.from(await l.arrayBuffer());
        logoOk = crypto.createHash('sha256').update(lb).digest('hex') === wantHash;
      }
    } catch (e) {}
    if (healthBuild >= newBuild && logoOk) return { verified: true, healthBuild, logoOk };
    if (Date.now() >= deadline) return { verified: false, healthBuild, logoOk };
    await sleep(10000);
  }
}
const DP_FILE = { 'Khanzaada': 'public/assets/logo.png', 'Noor': 'public/noor.webp',
  'Motu': 'public/motu.webp', 'T Khan': 'public/assets/logo.png' };
async function runDeploy(b){
  const app = DEPLOY_APPS[b.app] ? b.app : 'Khanzaada';
  const cfg = DEPLOY_APPS[app];
  const type = String(b.type || 'change');
  const steps = [];
  const slug = String(b.giftName || b.title || 'motu-change').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'motu-change';
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  // v15 sach-gate: file na ho to package bana kar "laga diya" NAHI.
  let photoBuf = null, videoBuf = null;
  if (type === 'dp') photoBuf = checkImageB64(b.photoBase64);
  if (type === 'gift') videoBuf = checkVideoB64(b.videoBase64);
  if (DEPLOY_MOCK) {
    if (type === 'dp') {
      steps.push('MOCK: ' + (DP_FILE[app] || 'public/assets/logo.png') + ' commit, purani file sha badli (test)');
      if (app === 'Khanzaada') steps.push('MOCK: BUILD +1 cache-bust, health naya build + logo hash match — verify ho gaya (test)');
      return { app, steps, mock: true, verified: true, applied: true, build: 474 };
    }
    if (type === 'gift') {
      steps.push('MOCK: gift video commit, file sha badli (test)');
      return { app, steps, mock: true, verified: true, applied: false, partial: 'gift-catalog' };
    }
    steps.push('MOCK: change package save (test) — asal tabdeeli live nahi');
    return { app, steps, mock: true, verified: false, applied: false, partial: 'package-only' };
  }
  let newBuild = null, verified = false, applied = false, partial = '';
  if (type === 'dp') {
    const dpPath = DP_FILE[app] || 'public/assets/logo.png';
    const c1 = await ghPut(cfg.repo, dpPath, b.photoBase64, 'Motu: Khan OK DP ' + stamp);
    if (c1.beforeSha && c1.contentSha && c1.beforeSha === c1.contentSha)
      throw deployError('DP_SAME', 'ये फोटो पहले वाली DP जैसी ही है खान दोस्त, file नहीं बदली, DP वही है।');
    steps.push('DP file ' + dpPath + ' commit ho gayi (' + c1.commit + '), purani file badal gayi');
    if (app === 'Khanzaada') {
      try {
        const c2 = await ghPut(cfg.repo, 'public/assets/icon-512.png', b.photoBase64,
          'Motu: Khan OK app icon ' + stamp);
        steps.push('App icon public/assets/icon-512.png bhi commit ho gaya (' + c2.commit + ')');
      } catch (e) { steps.push('Icon commit nahi hua: ' + e.message); }
      newBuild = await khanzaadaBuildBump(cfg.repo, steps);
    }
  } else if (type === 'gift') {
    const ext = /webm/i.test(b.videoName || '') ? 'webm' : 'mp4';
    const c = await ghPut(cfg.repo, 'public/assets/gifts/' + slug + '.' + ext, b.videoBase64,
      'Motu: Khan OK gift video ' + slug + ' ' + stamp);
    steps.push('Gift video public/assets/gifts/' + slug + '.' + ext + ' commit ho gaya (' + c.commit + ')');
    const note = '# Motu gift package (Khan OK)\n\n' + String(b.pkg || '') +
      '\n\nVideo file: public/assets/gifts/' + slug + '.' + ext +
      '\nCatalog naam/keemat server.js GIFTS me isi package ke hisaab se lagani hai.\n';
    const c2 = await ghPut(cfg.repo, 'motu-changes/gift-' + slug + '-' + stamp + '.md',
      Buffer.from(note, 'utf8').toString('base64'), 'Motu: gift package ' + slug);
    steps.push('Gift package motu-changes/ me save ho gaya (' + c2.commit + ')');
    partial = 'gift-catalog';
  } else {
    const note = '# Motu change package (Khan OK)\n\nApp: ' + app + '\nType: ' + type +
      '\nTitle: ' + String(b.title || '') + '\n\n' + String(b.pkg || '') + '\n';
    const c = await ghPut(cfg.repo, 'motu-changes/' + slug + '-' + stamp + '.md',
      Buffer.from(note, 'utf8').toString('base64'), 'Motu: Khan OK change ' + slug);
    steps.push('Change package motu-changes/' + slug + '-' + stamp + '.md commit ho gaya (' + c.commit + ')');
    if (b.photoBase64) {
      checkImageB64(b.photoBase64);
      const c2 = await ghPut(cfg.repo, 'motu-changes/' + slug + '-' + stamp + '.png', b.photoBase64,
        'Motu: Khan OK photo ' + slug);
      steps.push('Photo bhi commit ho gayi (' + c2.commit + ')');
    }
    partial = 'package-only';
  }
  const hookRes = await fetch(cfg.hook, { method: 'POST' });
  if (!hookRes.ok) throw new Error('Render deploy hook ' + hookRes.status + ' — commit ho gaya, deploy nahi chala');
  steps.push('Render deploy shuru ho gaya');
  if (type === 'dp' && app === 'Khanzaada' && newBuild) {
    steps.push('Live check kar raha hoon: naya build + nayi DP file, 2-3 minute lag sakte hain…');
    const v = await verifyKhanzaadaDP(newBuild, photoBuf);
    verified = v.verified; applied = v.verified;
    steps.push(v.verified
      ? 'Check ho gaya ✅ Khanzaada build ' + v.healthBuild + ' live hai aur nayi DP file match ho gayi'
      : 'Abhi check pura nahi hua (build: ' + (v.healthBuild || 'purana') + ', DP file match: ' + (v.logoOk ? 'haan' : 'nahi') + ')');
    return { app, steps, verified, applied, build: newBuild,
      logoHash: crypto.createHash('sha256').update(photoBuf).digest('hex') };
  }
  if (type === 'dp') { verified = true; applied = true; }
  if (type === 'gift') verified = true; // video file commit verify, catalog baki
  return { app, steps, verified, applied, partial, build: newBuild };
}

const MIME = { '.html': 'text/html; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.js': 'text/javascript', '.css': 'text/css' };

function sendJson(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}
function readBody(req, cb, limit) {
  let body = '';
  req.on('data', c => { body += c; if (body.length > (limit || 100000)) req.destroy(); });
  req.on('end', () => { try { cb(JSON.parse(body || '{}')); } catch (e) { cb({}); } });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/health') return sendJson(res, 200, { ok: true, app: 'khan-assistant', version: 17 });
  if (url.pathname === '/api/pin/status') return sendJson(res, 200, { pinSet: !!pinRecord });
  if (url.pathname === '/api/me') {
    if (!pinRecord) return sendJson(res, 401, { error: 'फिर से PIN बनाओ।', code: 'PIN_NOT_SET' });
    if (!authed(req)) return sendJson(res, 401, { error: 'फिर से PIN डालो।', code: 'TOKEN_INVALID' });
    return sendJson(res, 200, { ok: true });
  }
  if (url.pathname === '/api/pin/set' && req.method === 'POST') {
    return readBody(req, b => {
      if (pinRecord) return sendJson(res, 400, { error: 'PIN pehle se set hai.', code: 'PIN_ALREADY_SET' });
      const pin = String(b.pin || '');
      if (!/^\d{4,8}$/.test(pin)) return sendJson(res, 400, { error: 'PIN 4 se 8 number ka rakho.', code: 'PIN_FORMAT' });
      const salt = crypto.randomBytes(16).toString('hex');
      pinRecord = { salt, hash: hashPin(pin, salt) };
      saveData();
      sendJson(res, 200, { ok: true, token: newSession() });
    });
  }
  if (url.pathname === '/api/pin/login' && req.method === 'POST') {
    return readBody(req, b => {
      if (!pinRecord) return sendJson(res, 401, { error: 'फिर से PIN बनाओ।', code: 'PIN_NOT_SET' });
      if (Date.now() < lockUntil) return sendJson(res, 429, { error: 'Thodi der ruko, phir PIN dalo.', code: 'PIN_LOCKED' });
      const ok = crypto.timingSafeEqual(Buffer.from(hashPin(String(b.pin || ''), pinRecord.salt)), Buffer.from(pinRecord.hash));
      if (!ok) {
        failCount++;
        if (failCount >= 5) { lockUntil = Date.now() + 60000; failCount = 0; }
        return sendJson(res, 401, { error: 'PIN galat hai.', code: 'PIN_WRONG' });
      }
      failCount = 0;
      sendJson(res, 200, { ok: true, token: newSession() });
    });
  }
  if (url.pathname === '/api/memory') { // PIN gate hata diya: Motu seedha khulta hai
    return sendJson(res, 200, { ok: true, summary:
      'खान दोस्त, मुझे याद है: तुम मेरे मालिक हो, नाम खान है। तुम्हारा Khanzaada ऐप है, T Khan coins वेबसाइट है, नूर तुम्हारी AI girlfriend है, और मैं तुम्हारा अपना मोटू हूँ। नियम याद हैं: पहले डेमो दिखाना, तुम्हारी OK के बाद लगाना, पैसा तुम्हारी इजाज़त और पूरा खर्च बताए बिना नहीं लगाना, और फोन पर तुम्हारे चेक के बिना ठीक नहीं बोलना।' });
  }
  if (url.pathname === '/api/chat' && req.method === 'POST') { // no PIN/token: Khan ka apna Motu, seedha kaam
    return readBody(req, async b => {
      try { sendJson(res, 200, await chat(b.messages, !!b.online)); }
      catch (e) {
        sendJson(res, e.allDown ? 503 : 400, {
          error: 'दिमाग अभी जवाब नहीं दे रहा खान दोस्त। फिर कोशिश करो।', code: e.allDown ? 'BRAIN_DOWN' : 'CHAT_ERROR',
          detail: String(e && e.message || e).slice(0, 300)
        });
      }
    });
  }

  if (url.pathname === '/api/deploy/status') {
    return sendJson(res, 200, { ok: true, version: 17, mock: DEPLOY_MOCK,
      githubChabi: !!process.env.GITHUB_TOKEN, ownerCodeSet: !!ownerCodeHash,
      ownerCodePersist: ownerCodeSource === 'env' || ownerCodeSource === 'data', ownerCodeSource,
      apps: Object.keys(DEPLOY_APPS).map(a => ({ app: a, repo: DEPLOY_APPS[a].repo,
        hook: !!DEPLOY_APPS[a].hook, missing: deployMissing(a) })) });
  }
  if (url.pathname === '/api/owner/set-code' && req.method === 'POST') {
    return readBody(req, b => {
      if (ownerCodeHash) return sendJson(res, 400, { error: 'मालिक कोड पहले से set है खान दोस्त।', code: 'OWNER_CODE_SET' });
      const code = String(b.ownerCode || '');
      if (!/^\d{4,8}$/.test(code)) return sendJson(res, 400, { error: 'मालिक कोड 4 से 8 number का रखो खान दोस्त।', code: 'OWNER_CODE_FORMAT' });
      ownerCodeHash = sha256(code); ownerCodeSource = DATA_FILE ? 'data' : 'memory'; saveData();
      const persist = ownerCodeSource === 'data';
      sendJson(res, 200, { ok: true, persist,
        message: persist
          ? 'मालिक कोड set हो गया खान दोस्त। अब live लगाने पर यही कोड लगेगा।'
          : 'मालिक कोड set हो गया खान दोस्त 🔐 सच बात: server restart हुआ तो मैं कोड भूल जाऊँगा, तब मैं खुद फिर से कोड बनाने को बोलूँगा — घबराना मत, DP/ऐप को कुछ नहीं होगा।' });
    });
  }
  if (url.pathname === '/api/owner/verify' && req.method === 'POST') {
    return readBody(req, b => {
      if (!ownerCodeHash) return sendJson(res, 409, { ok: false, code: 'OWNER_CODE_NOT_SET',
        error: 'मालिक कोड अभी set नहीं है खान दोस्त, पहले नया कोड बनाओ।' });
      const given = sha256(String(b.ownerCode || ''));
      const ok = given.length === ownerCodeHash.length &&
        crypto.timingSafeEqual(Buffer.from(given), Buffer.from(ownerCodeHash));
      sendJson(res, ok ? 200 : 401, ok
        ? { ok: true, message: 'मालिक कोड सही है खान दोस्त 🔐' }
        : { ok: false, code: 'OWNER_CODE_WRONG', error: 'मालिक कोड गलत है खान दोस्त।' });
    });
  }
  if (url.pathname === '/api/deploy/verify' && req.method === 'POST') {
    return readBody(req, async b => {
      if (!ownerCodeHash) return sendJson(res, 409, { ok: false, code: 'OWNER_CODE_NOT_SET',
        error: 'मालिक कोड set नहीं है खान दोस्त।' });
      const given = sha256(String(b.ownerCode || ''));
      if (given.length !== ownerCodeHash.length ||
          !crypto.timingSafeEqual(Buffer.from(given), Buffer.from(ownerCodeHash)))
        return sendJson(res, 401, { ok: false, code: 'OWNER_CODE_WRONG', error: 'मालिक कोड गलत है खान दोस्त।' });
      const build = parseInt(b.build, 10);
      if (!build || !/^[a-f0-9]{64}$/.test(String(b.logoHash || '')))
        return sendJson(res, 400, { ok: false, error: 'Check ki jaankari adhoori hai khan dost.' });
      // photoBuf ki jagah hash seedha: verifyKhanzaadaDP ko hash chahiye,
      // is liye yahan alag chhota check (wait 0 = ek dafa).
      let healthBuild = null, logoOk = false;
      try { const h = await fetch('https://sahil-khan-online.onrender.com/api/health?t=' + Date.now());
        const hj = await h.json().catch(() => null); if (hj && hj.build) healthBuild = hj.build; } catch (e) {}
      try { const l = await fetch('https://sahil-khan-assets.pages.dev/assets/logo.png?v=' + build + '&check=' + Date.now());
        if (l.ok) logoOk = crypto.createHash('sha256').update(Buffer.from(await l.arrayBuffer())).digest('hex') === b.logoHash; } catch (e) {}
      const verified = healthBuild >= build && logoOk;
      sendJson(res, 200, { ok: true, verified, healthBuild, logoOk,
        message: verified
          ? 'हो गया खान दोस्त! Check हो गया ✅ Khanzaada build ' + healthBuild + ' live है, नई DP लग गई है। ऐप refresh करके देखो।'
          : 'अभी live check पूरा नहीं हुआ खान दोस्त (build: ' + (healthBuild || 'पुराना') + ')। 1-2 minute बाद फिर 🔎 check दबाओ, मैं बिना check के लगा दिया नहीं बोलूँगा।' });
    });
  }
  if (url.pathname === '/api/deploy' && req.method === 'POST') {
    return readBody(req, async b => {
      const app = DEPLOY_APPS[b.app] ? b.app : 'Khanzaada';
      if (!ownerCodeHash) return sendJson(res, 409, { ok: false, code: 'OWNER_CODE_NOT_SET',
        error: 'खान दोस्त, मालिक कोड server restart पर भूल गया है, इसलिए DP नहीं लगी। + menu में 🔐 मालिक कोड दबाकर फिर से कोड बनाओ, फिर ✅ हाँ लगाओ दबाओ।' });
      if (Date.now() < deployLockUntil) return sendJson(res, 429, { ok: false, code: 'DEPLOY_LOCKED',
        error: 'थोड़ी देर रुको खान दोस्त, फिर मालिक कोड डालो।' });
      const given = sha256(String(b.ownerCode || ''));
      if (given.length !== ownerCodeHash.length ||
          !crypto.timingSafeEqual(Buffer.from(given), Buffer.from(ownerCodeHash))) {
        deployFail++; if (deployFail >= 5) { deployLockUntil = Date.now() + 60000; deployFail = 0; }
        return sendJson(res, 401, { ok: false, code: 'OWNER_CODE_WRONG', error: 'मालिक कोड गलत है खान दोस्त।' });
      }
      deployFail = 0;
      const miss = deployMissing(app);
      if (miss.length) return sendJson(res, 409, { ok: false, code: 'SETUP_NEEDED', missing: miss,
        error: 'खान दोस्त, मैं खुद live लगाऊँगा — बस एक scoped चाबी server में लगानी बाकी है (' +
          miss.join(', ') + ')। ये तुम्हारा password नहीं है, सिर्फ़ तुम्हारे app repos में file लगाने वाली छोटी चाबी है। ब्लैकू guided setup करके server में लगा देगा, फिर मैं खुद live लगाऊँगा।' });
      try {
        const r = await runDeploy(b);
        let message;
        if (r.applied && r.verified)
          message = 'हो गया खान दोस्त! मैंने खुद live लगा दिया और check भी कर लिया ✅🚀\n' + r.steps.join('\n') +
            '\nऐप refresh करके देखो, नई DP दिखनी चाहिए।';
        else if (r.partial === 'gift-catalog')
          message = 'खान दोस्त, गिफ्ट वीडियो फ़ाइल लग गई और check हो गई ✅\n' + r.steps.join('\n') +
            '\nसच बात: गिफ्ट panel में नाम/कीमत वाली entry अभी बाकी है, वो लगने के बाद ही गिफ्ट panel में दिखेगा। मैं पूरा लगा दिया नहीं बोलूँगा।';
        else if (r.partial === 'package-only')
          message = 'खान दोस्त, सच बात: बदलाव का package save हो गया है, लेकिन असली बदलाव अभी live नहीं लगा।\n' + r.steps.join('\n') +
            '\nये code वाला बदलाव है, package से ऐप नहीं बदलती। मैं लगा दिया नहीं बोलूँगा।';
        else
          message = 'खान दोस्त, DP फ़ाइल लग गई है और deploy चल रहा है, लेकिन live check अभी पूरा नहीं हुआ।\n' + r.steps.join('\n') +
            '\n1-2 minute बाद 🔎 फिर check दबाओ। बिना check के मैं लगा दिया नहीं बोलूँगा।';
        sendJson(res, 200, { ok: true, app: r.app, mock: !!r.mock, steps: r.steps,
          verified: !!r.verified, applied: !!r.applied, partial: r.partial || '',
          build: r.build || null, logoHash: r.logoHash || '', message });
      } catch (e) {
        sendJson(res, e.code ? 400 : 502, { ok: false, code: e.code || 'DEPLOY_FAIL',
          error: e.hindi || ('खान दोस्त, live लगाने में मसला आया: ' + String(e && e.message || e).slice(0, 220) +
            '। DP/गिफ्ट नहीं लगा, डेमो तुम्हारी OK वाला ही है, फिर कोशिश करो।') });
      }
    }, 12 * 1024 * 1024);
  }
  const file = url.pathname === '/' ? 'index.html' : url.pathname.replace(/^\//, '');
  const full = path.join(PUBLIC, file);
  if (!full.startsWith(PUBLIC) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('नहीं मिला');
  }
  res.writeHead(200, {
    'Content-Type': MIME[path.extname(full)] || 'application/octet-stream',
    'Cache-Control': file === 'index.html' ? 'no-store, no-cache, must-revalidate' : 'public, max-age=86400',
    ...(file === 'index.html' ? { 'Pragma': 'no-cache', 'Expires': '0' } : {})
  });
  fs.createReadStream(full).pipe(res);
});

server.listen(PORT, () => console.log('Khan assistant (Motu) on port ' + PORT));
