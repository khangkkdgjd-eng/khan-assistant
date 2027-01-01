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
try { MEMORY = fs.readFileSync(path.join(__dirname, 'memory.md'), 'utf8').slice(0, 4500); } catch (e) {}


const FILE_MAP = [
  '=== APP FILES KI JAANKARI (v14, Khan ne di hai — isi se kaam karo, Khan se file mat mango) ===',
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
  'REPLY ONLY in Devanagari Hindi script, always, even if Khan writes Roman Urdu or English. Khan is male, your dost: never feminine forms for him (never chahti, never tum chahti ho). Short fast reply: 1-2 sentences. NEVER say code bhej raha hoon, code dekh raha hoon, time do, sabar karo, finalise kar raha hoon. App files ki jaankari tumhare paas FILE_MAP me hai — NEVER ask Khan to send any file/code, exact file naam khud batao kis file me tabdeeli hogi, and never say code/session is not open or file cannot be changed — DP/gift/change/demo ka kaam page par turant demo card se hota hai, Khan OK + malik code ke baad Motu khud live lagata hai — kabhi mat bolo package copy karke Blacku ko bhejo, Blacku laga dega. Kaam wale kaam (DP/gift/change/demo/picture) Motu page turant local demo card se karta hai — brain se lamba jawab mat do. Exception: Khan explicitly mange to code file/English text waisa hi do.',
  'You remember Khan\'s work from the memory below and from this conversation. Refer to it naturally when relevant; never claim you forgot what is written there.',
  'Be honest about capability: if something can be done say so, if not say that too. Never guarantee winning %, income, unlimited free, or that a fix is done before Khan checks on his phone.',
  'Money rule: never spend or suggest spending without telling full total/monthly first and taking Khan\'s clear permission. Free route first.',
  'App change rule: demo/test first, Khan OK, then live. Change only the exact spot Khan names.',
  'Builder power: if Khan asks for a new app or website, you can write the full code for it (HTML/CSS/JS/Node, light single-page first like Khanzaada/Noor/Motu sites), file by file, and explain each step in simple Hindi voice-friendly text, one step at a time. Always follow the gate: demo/test first, Khan OK + owner code, then Motu itself GitHub commit/deploy karta hai — never deploy without his OK, never spend without permission and exact total first. Be honest that big apps may have errors and need testing on his phone.',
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
    return 'समझ गया खान दोस्त, मैं तुरंत डेमो दिखाता हूँ। फोटो या वीडियो भेजकर बोलो DP या गिफ्ट लगा दो — पहले डेमो देखो, तुम्हारी OK के बाद मैं खुद live लगाऊँगा।';
  if(/khanzaada|खानज़ादा|खानजादा/i.test(t) && t.length<80 && /(kya|क्या|hai|है)/i.test(t))
    return 'Khanzaada तुम्हारी अपनी group voice-chat ऐप है खान दोस्त — mic rooms, gifts और games के साथ, तुम Owner ID 1111 हो।';
  if(/t khan|टी खान/i.test(t) && t.length<80 && /(kya|क्या|hai|है)/i.test(t))
    return 'T Khan तुम्हारी coins वेबसाइट है खान दोस्त, दोस्तों की chill-masti के लिए। screenshot तुम approve करते हो, तब coins मिलते हैं।';
  if(/noor|नूर/i.test(t) && t.length<80 && /(kya|क्या|kaun|कौन|hai|है)/i.test(t))
    return 'नूर तुम्हारी AI girlfriend है खान दोस्त, उसकी अपनी वेबसाइट और अलग चैट है।';
  return null;
}

function cleanReply(text){
  let r=String(text||'')
    .replace(/chahti ho/gi,'chahte ho').replace(/chahti/gi,'chahte')
    .replace(/चाहती हो/g,'चाहते हो').replace(/चाहती/g,'चाहते');
  const isHtmlCode=/<!DOCTYPE html|<html[\s>]/i.test(r);
  if(!isHtmlCode && /code bhej raha|code dekh raha|कोड भेज रहा|कोड देख रहा|finalise kar raha|sabar karo|सबर करो|time do|टाइम दो|github|git hub|\brepo\b|\bsession\b|code (abhi|is session|nahi khula|bhej do|bhejo)|कोड (अभी|नहीं खुला|भेज दो)|copy karke (blacku|ब्लैकू)|कॉपी करके ब्लैकू|blacku (laga|live)|ब्लैकू (लगा|live)|file (bhej|bhejo|badal nahi)|फ़ाइल (भेज|बदल नहीं)|latest [^।]{0,40}bhej|bhej do[^।]{0,40}(code|file|कोड|फ़ाइल)/i.test(r))
    return 'समझ गया खान दोस्त, मैं तुरंत डेमो दिखाता हूँ। फोटो या वीडियो भेजकर बोलो DP या गिफ्ट लगा दो — पहले डेमो देखो, तुम्हारी OK के बाद मैं खुद live लगाऊँगा।';
  const isCode=isHtmlCode||/function\s|const\s|=>/.test(r);
  if(!isCode){
    const latin=(r.match(/[A-Za-z]/g)||[]).length;
    const dev=(r.match(/[\u0900-\u097F]/g)||[]).length;
    if(latin>40&&latin>dev*2)
      return 'समझ गया खान दोस्त। मैं तुरंत करता हूँ, बोलो क्या काम है?';
    if(r.length>420)r=r.slice(0,420).replace(/\s+\S*$/,'')+'।';
  }
  return r;
}
async function askBrain(brain, messages, outerCtrl) {
  const ctrl = outerCtrl || new AbortController();
  const timer = setTimeout(() => ctrl.abort(), brain.timeoutMs);
  try {
    const res = await fetch(brain.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: brain.model, messages, max_tokens: 180, temperature: 0.8 }),
      signal: ctrl.signal
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data) throw new Error(brain.name + ' HTTP ' + res.status);
    const msg = data.choices && data.choices[0] && data.choices[0].message;
    const text = msg && typeof msg.content === 'string' ? msg.content.trim() : '';
    if (!text) throw new Error(brain.name + ' empty reply');
    if (text.length < 12 || (/^https?:\/\//.test(text) && text.length < 80)) throw new Error(brain.name + ' weak reply');
    return cleanReply(text.replace(/\*/g, ''));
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
    .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .slice(-12)
    .map(m => ({ role: m.role, content: m.content.slice(0, 1200) }));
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
    return askBrain(b, messages, ctrls[i])
      .then(reply => { b.emaMs = Math.round(b.emaMs * 0.6 + (Date.now() - bt) * 0.4); return { reply, brain: b.name }; })
      .catch(e => { errors.push(b.name + ': ' + String(e && e.message || e)); throw e; });
  });
  const cap = new Promise((_, reject) => setTimeout(() => reject(new Error('brain timeout 8s')), 8000));
  const deep = lastUser && /प्रो|pro mode|गहरा सोच|gehra soch|deep|दस ऑप्शन|10 option/i.test(lastUser.content);
  try {
    let r;
    if (deep) {
      const settled = await Promise.race([
        Promise.allSettled(racers).then(rs => rs.filter(x => x.status === 'fulfilled').map(x => x.value)),
        cap.then(() => [])
      ]).catch(() => []);
      if (!settled.length) throw new Error('deep brains down');
      settled.sort((a, b) => b.reply.length - a.reply.length);
      r = settled[0]; r.brain = r.brain + ' (प्रो: ' + settled.length + ' दिमाग़)';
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
    if (d && d.ownerCodeHash && !ownerCodeHash) ownerCodeHash = d.ownerCodeHash;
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
async function ghPut(repo, filePath, base64, message){
  const token = process.env.GITHUB_TOKEN;
  const api = 'https://api.github.com/repos/' + repo + '/contents/' + filePath.split('/').map(encodeURIComponent).join('/');
  const headers = { 'Authorization': 'Bearer ' + token, 'Accept': 'application/vnd.github+json',
    'User-Agent': 'MotuAssistant/1.0', 'Content-Type': 'application/json' };
  let sha = null;
  const cur = await fetch(api, { headers });
  if (cur.ok) { const j = await cur.json().catch(() => null); if (j && j.sha) sha = j.sha; }
  const body = { message, content: base64, branch: 'main' };
  if (sha) body.sha = sha;
  const res = await fetch(api, { method: 'PUT', headers, body: JSON.stringify(body) });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error('GitHub ' + res.status + ': ' + String((data && data.message) || 'commit nahi hua').slice(0, 160));
  return (data && data.commit && data.commit.sha || '').slice(0, 7);
}
async function runDeploy(b){
  const app = DEPLOY_APPS[b.app] ? b.app : 'Khanzaada';
  const cfg = DEPLOY_APPS[app];
  const type = String(b.type || 'change');
  const steps = [];
  const slug = String(b.giftName || b.title || 'motu-change').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'motu-change';
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  if (DEPLOY_MOCK) {
    steps.push('MOCK: ' + app + ' repo ' + cfg.repo + ' me commit (test mode, asal file nahi gayi)');
    steps.push('MOCK: Render deploy hook chalaya (test mode)');
    return { app, steps, mock: true };
  }
  if (type === 'dp' && b.photoBase64) {
    const c1 = await ghPut(cfg.repo, 'public/assets/logo.png', b.photoBase64,
      'Motu: Khan OK DP logo ' + stamp);
    steps.push('DP file public/assets/logo.png commit ho gayi (' + c1 + ')');
    try {
      const c2 = await ghPut(cfg.repo, 'public/assets/icon-512.png', b.photoBase64,
        'Motu: Khan OK app icon ' + stamp);
      steps.push('App icon public/assets/icon-512.png bhi commit ho gaya (' + c2 + ')');
    } catch (e) { steps.push('Icon commit nahi hua: ' + e.message); }
  } else if (type === 'gift' && b.videoBase64) {
    const ext = /webm/i.test(b.videoName || '') ? 'webm' : 'mp4';
    const c = await ghPut(cfg.repo, 'public/assets/gifts/' + slug + '.' + ext, b.videoBase64,
      'Motu: Khan OK gift video ' + slug + ' ' + stamp);
    steps.push('Gift video public/assets/gifts/' + slug + '.' + ext + ' commit ho gaya (' + c + ')');
    const note = '# Motu gift package (Khan OK)\n\n' + String(b.pkg || '') +
      '\n\nVideo file: public/assets/gifts/' + slug + '.' + ext +
      '\nCatalog naam/keemat server.js GIFTS me isi package ke hisaab se lagani hai.\n';
    const c2 = await ghPut(cfg.repo, 'motu-changes/gift-' + slug + '-' + stamp + '.md',
      Buffer.from(note, 'utf8').toString('base64'), 'Motu: gift package ' + slug);
    steps.push('Gift package motu-changes/ me save ho gaya (' + c2 + ')');
  } else {
    const note = '# Motu change package (Khan OK)\n\nApp: ' + app + '\nType: ' + type +
      '\nTitle: ' + String(b.title || '') + '\n\n' + String(b.pkg || '') + '\n';
    const c = await ghPut(cfg.repo, 'motu-changes/' + slug + '-' + stamp + '.md',
      Buffer.from(note, 'utf8').toString('base64'), 'Motu: Khan OK change ' + slug);
    steps.push('Change package motu-changes/' + slug + '-' + stamp + '.md commit ho gaya (' + c + ')');
    if (b.photoBase64) {
      const c2 = await ghPut(cfg.repo, 'motu-changes/' + slug + '-' + stamp + '.png', b.photoBase64,
        'Motu: Khan OK photo ' + slug);
      steps.push('Photo bhi commit ho gayi (' + c2 + ')');
    }
  }
  const hookRes = await fetch(cfg.hook, { method: 'POST' });
  if (!hookRes.ok) throw new Error('Render deploy hook ' + hookRes.status + ' — commit ho gaya, deploy nahi chala');
  steps.push('Render deploy shuru ho gaya — 1-2 minute me live hoga, phir app refresh karke check karo');
  return { app, steps };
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
  if (url.pathname === '/health') return sendJson(res, 200, { ok: true, app: 'khan-assistant', version: 14 });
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
    return sendJson(res, 200, { ok: true, version: 14, mock: DEPLOY_MOCK,
      githubChabi: !!process.env.GITHUB_TOKEN, ownerCodeSet: !!ownerCodeHash,
      apps: Object.keys(DEPLOY_APPS).map(a => ({ app: a, repo: DEPLOY_APPS[a].repo,
        hook: !!DEPLOY_APPS[a].hook, missing: deployMissing(a) })) });
  }
  if (url.pathname === '/api/owner/set-code' && req.method === 'POST') {
    return readBody(req, b => {
      if (ownerCodeHash) return sendJson(res, 400, { error: 'मालिक कोड पहले से set है खान दोस्त।', code: 'OWNER_CODE_SET' });
      const code = String(b.ownerCode || '');
      if (!/^\d{4,8}$/.test(code)) return sendJson(res, 400, { error: 'मालिक कोड 4 से 8 number का रखो खान दोस्त।', code: 'OWNER_CODE_FORMAT' });
      ownerCodeHash = sha256(code); saveData();
      sendJson(res, 200, { ok: true, message: 'मालिक कोड set हो गया खान दोस्त। अब live लगाने पर यही कोड लगेगा।' });
    });
  }
  if (url.pathname === '/api/deploy' && req.method === 'POST') {
    return readBody(req, async b => {
      const app = DEPLOY_APPS[b.app] ? b.app : 'Khanzaada';
      if (!ownerCodeHash) return sendJson(res, 409, { ok: false, code: 'OWNER_CODE_NOT_SET',
        error: 'खान दोस्त, पहले अपना मालिक कोड set करो — + menu में 🔐 मालिक कोड दबाओ। फिर मैं खुद live लगाऊँगा।' });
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
        sendJson(res, 200, { ok: true, app: r.app, mock: !!r.mock, steps: r.steps,
          message: 'हो गया खान दोस्त! मैंने खुद live लगा दिया 🚀\n' + r.steps.join('\n') +
            '\nऐप refresh करके check करो, फिर मुझे बताओ।' });
      } catch (e) {
        sendJson(res, 502, { ok: false, code: 'DEPLOY_FAIL',
          error: 'खान दोस्त, live लगाने में मसला आया: ' + String(e && e.message || e).slice(0, 220) +
            '। डेमो तुम्हारी OK वाला ही है, फिर कोशिश करो।' });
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
