(function(){
  "use strict";

  const CFG = window.ARYA_CONFIG || {};
  const API_KEY = (localStorage.getItem("arya_key") || CFG.geminiApiKey || "").trim();
  const MODEL = (localStorage.getItem("arya_model") || CFG.geminiModel || "gemini-3.1-flash-lite").trim();
  const LS_CHATS = "arya_chats_v1";
  const LS_THEME = "arya_theme";

  const $ = s => document.querySelector(s);

  // ---------- Theme ----------
  function applyTheme(t){
    document.body.classList.remove("dark","light");
    document.body.classList.add(t);
    localStorage.setItem(LS_THEME, t);
    const icon = $("#themeIcon");
    if(icon){
      icon.innerHTML = t==="dark"
        ? '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>'
        : '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>';
    }
  }
  const savedTheme = localStorage.getItem(LS_THEME) || "dark";
  applyTheme(savedTheme);

  // ---------- Starfield background ----------
  function initBg(){
    const canvas = $("#bg");
    const ctx = canvas.getContext("2d");
    let W, H, stars = [];
    function resize(){
      W = canvas.width = innerWidth;
      H = canvas.height = innerHeight;
      if(stars.length === 0){
        const n = innerWidth < 600 ? 55 : 100;
        for(let i=0;i<n;i++){
          stars.push({ x:Math.random()*W, y:Math.random()*H, vx:(Math.random()-0.5)*0.25, vy:(Math.random()-0.5)*0.25 });
        }
      }
    }
    resize();
    addEventListener("resize", resize);

    function isDark(){ return document.body.classList.contains("dark"); }

    function frame(){
      ctx.fillStyle = isDark() ? "#000" : "#fff";
      ctx.fillRect(0,0,W,H);
      for(const s of stars){
        s.x += s.vx; s.y += s.vy;
        if(s.x < 0 || s.x > W) s.vx *= -1;
        if(s.y < 0 || s.y > H) s.vy *= -1;
      }
      const maxD = 130;
      // lines
      for(let i=0;i<stars.length;i++){
        for(let j=i+1;j<stars.length;j++){
          const dx = stars[i].x - stars[j].x;
          const dy = stars[i].y - stars[j].y;
          const d = Math.hypot(dx,dy);
          if(d < maxD){
            const a = (1 - d/maxD) * 0.35;
            ctx.strokeStyle = isDark() ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
            ctx.lineWidth = 0.6;
            ctx.beginPath();
            ctx.moveTo(stars[i].x, stars[i].y);
            ctx.lineTo(stars[j].x, stars[j].y);
            ctx.stroke();
          }
        }
      }
      // dots
      for(const s of stars){
        ctx.fillStyle = isDark() ? "rgba(255,255,255,0.9)" : "rgba(0,0,0,0.85)";
        ctx.beginPath();
        ctx.arc(s.x, s.y, 1.5, 0, Math.PI*2);
        ctx.fill();
      }
      requestAnimationFrame(frame);
    }
    frame();
  }

  // ---------- Toast ----------
  function toast(msg){
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(t._timer);
    t._timer = setTimeout(()=>t.classList.remove("show"), 2600);
  }

  // ---------- Chat state ----------
  let chats = [];
  try { chats = JSON.parse(localStorage.getItem(LS_CHATS) || "[]"); } catch(e){ chats = []; }
  let activeId = chats.length ? chats[0].id : null;

  // ---------- Voice ----------
  const LS_VOICE = "arya_voice";
  let voiceOn = localStorage.getItem(LS_VOICE) !== "off";
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  let recognition = null;
  let isRecording = false;

  function unlockSpeech(){
    if(!("speechSynthesis" in window)) return;
    try{
      const u = new SpeechSynthesisUtterance("");
      u.volume = 0;
      window.speechSynthesis.speak(u);
    }catch(e){}
  }

  function speak(text){
    if(!voiceOn) return;
    if(!("speechSynthesis" in window)) { toast("Voice output not supported"); return; }
    try{
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "en-US";
      u.rate = 1.0;
      u.volume = 1.0;
      u.pitch = 1.0;
      const voices = window.speechSynthesis.getVoices();
      if(voices && voices.length){
        const v = voices.find(vv => vv.lang && vv.lang.toLowerCase().startsWith("en")) || voices[0];
        if(v) u.voice = v;
      }
      u.onerror = (e) => { console.log("TTS error", e && e.error); };
      u.onend = () => {};
      // Small delay helps Chrome actually speak after cancel()
      setTimeout(() => { window.speechSynthesis.speak(u); }, 50);
    }catch(e){ console.log("speak err", e); }
  }

  function startRecording(){
    if(!SpeechRecognition){ toast("Voice input not supported in this browser"); return; }
    if(isRecording) return;
    recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (e) => {
      const transcript = e.results[0][0].transcript;
      const input = $("#input");
      input.value = (input.value ? input.value + " " : "") + transcript;
      autoResize();
    };
    recognition.onend = () => {
      isRecording = false;
      const btn = $("#micBtn");
      if(btn) btn.classList.remove("recording");
    };
    recognition.onerror = (e) => {
      toast("Mic error: " + (e.error || "unknown"));
    };
    try{
      recognition.start();
      isRecording = true;
      $("#micBtn").classList.add("recording");
    }catch(e){ toast("Could not start mic"); }
  }
  function stopRecording(){
    if(recognition){ try{ recognition.stop(); }catch(e){} }
    isRecording = false;
    const btn = $("#micBtn"); if(btn) btn.classList.remove("recording");
  }

  function saveChats(){ localStorage.setItem(LS_CHATS, JSON.stringify(chats)); }

  function newChat(){
    const c = { id: "c"+Date.now(), title: "New chat", messages: [], createdAt: Date.now() };
    chats.unshift(c);
    activeId = c.id;
    saveChats();
    renderChatList();
    renderMessages();
  }

  function getActive(){ return chats.find(c=>c.id===activeId); }

  function renderChatList(){
    const list = $("#chatList");
    list.innerHTML = "";
    chats.forEach(c=>{
      const div = document.createElement("div");
      div.className = "chatitem" + (c.id===activeId ? " active" : "");
      div.textContent = c.title || "New chat";
      div.addEventListener("click", ()=>{ activeId = c.id; renderChatList(); renderMessages(); closeDrawer(); });
      list.appendChild(div);
    });
  }

  function renderMessages(){
    const c = getActive();
    const box = $("#messages");
    box.innerHTML = "";
    if(!c || !c.messages.length){
      const empty = document.createElement("div");
      empty.className = "msg bot";
      empty.innerHTML = "<div class='name'>ARYA</div>Hello! I'm ARYA. How can I help you today?";
      box.appendChild(empty);
      return;
    }
    c.messages.forEach(m=>{
      const div = document.createElement("div");
      div.className = "msg " + (m.role==="user" ? "user" : "bot");
      if(m.role!=="user") div.innerHTML = "<div class='name'>ARYA</div>" + escapeHtml(m.content);
      else div.textContent = m.content;
      box.appendChild(div);
    });
    box.scrollTop = box.scrollHeight;
  }

  function escapeHtml(s){ return s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }

  // ---------- Gemini call ----------
  async function callGemini(messages){
    if(!API_KEY){ throw new Error("No API key. Set geminiApiKey in config.js"); }
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${API_KEY}`;
    // Few-shot examples to "train" ARYA's style: simple, plain, ChatGPT-like, no markdown stars
    const examples = [
      { role: "user", parts: [{ text: "What is photosynthesis?" }] },
      { role: "model", parts: [{ text: "Photosynthesis is how plants make their own food using sunlight.\n\nIn simple terms, plants take in carbon dioxide from the air and water from the soil. Their leaves contain chlorophyll, a green pigment that captures sunlight. Using that sunlight energy, they combine carbon dioxide and water to make glucose (sugar) for food, and release oxygen as a byproduct.\n\nSo plants turn sunlight, air, and water into food and oxygen. That is why plants are so important: they feed themselves and give us the oxygen we breathe." }] },
      { role: "user", parts: [{ text: "How do I stay motivated to study?" }] },
      { role: "model", parts: [{ text: "Here are some practical ways to stay motivated.\n\nSet tiny goals. Instead of study for three hours, aim for twenty five minutes of focused work. Remove distractions by putting your phone in another room. Reward yourself with a short break after each session. Study with purpose by reminding yourself why this matters to you. Track progress, since crossing things off feels good and builds momentum.\n\nMotivation often comes after you start, not before. So just begin with five minutes and momentum usually follows." }] },
    ];
    const contents = examples.concat(messages.map(m => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }]
    })));
    const body = {
      systemInstruction: { parts: [{ text: "You are ARYA, a helpful AI assistant. Answer in a simple, clean, conversational way like ChatGPT. Use plain text only. Do not use markdown asterisks, bold, italics, hashtags, headers, or bullet symbols like dashes or dots. Do not use numbered lists unless truly necessary. Write short paragraphs in normal sentences. Keep answers clear, genuine, and complete but not overlong. For math, give the simplest correct answer and a short plain explanation. Be honest if unsure. Avoid filler like Great question or Sure. Just answer well." }] },
      contents,
      generationConfig: { temperature: 0.7, maxOutputTokens: 1024, topP: 0.9 }
    };
    const res = await fetch(url, { method:"POST", headers:{ "Content-Type":"application/json" }, body: JSON.stringify(body) });
    const data = await res.json();
    if(!res.ok){
      throw new Error((data && data.error && data.error.message) || "API error");
    }
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    return text || "I'm not sure how to answer that.";
  }

  // ---------- Send ----------
  let isSending = false;
  async function send(){
    if(isSending) return;
    unlockSpeech();
    const input = $("#input");
    const text = input.value.trim();
    if(!text) return;
    if(!getActive()) newChat();
    const c = getActive();
    c.messages.push({ role:"user", content: text });
    // update title from first message
    if(c.messages.length === 1){
      c.title = text.slice(0,30) + (text.length>30 ? "…" : "");
    }
    input.value = "";
    autoResize();
    renderMessages();
    renderChatList();
    saveChats();

    isSending = true;
    $("#sendBtn").disabled = true;
    // typing indicator
    const box = $("#messages");
    const typing = document.createElement("div");
    typing.className = "msg bot";
    typing.id = "typing";
    typing.innerHTML = "<div class='name'>ARYA</div>...";
    box.appendChild(typing);
    box.scrollTop = box.scrollHeight;

    try{
      let reply = await callGemini(c.messages);
      // Clean up any stray markdown "stars" / hashes so answers stay plain
      reply = reply.replace(/\\*/g, "").replace(/#+\\s*/g, "").replace(/\\n{3,}/g, "\\n\\n").trim();
      const t = $("#typing"); if(t) t.remove();
      c.messages.push({ role:"assistant", content: reply });
      saveChats();
      renderMessages();
      speak(reply);
    } catch(err){
      const t = $("#typing"); if(t) t.remove();
      const div = document.createElement("div");
      div.className = "msg bot";
      div.innerHTML = "<div class='name'>ARYA</div>Error: " + escapeHtml(err.message);
      box.appendChild(div);
      box.scrollTop = box.scrollHeight;
      toast("Request failed");
    } finally {
      isSending = false;
      $("#sendBtn").disabled = false;
    }
  }

  function autoResize(){
    const input = $("#input");
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 120) + "px";
  }

  // ---------- Drawer ----------
  function openDrawer(){ $("#drawer").classList.add("open"); $("#backdrop").classList.add("open"); }
  function closeDrawer(){ $("#drawer").classList.remove("open"); $("#backdrop").classList.remove("open"); }

  // ---------- Init ----------
  function init(){
    if("speechSynthesis" in window){ try{ window.speechSynthesis.getVoices(); window.speechSynthesis.onvoiceschanged = function(){ window.speechSynthesis.getVoices(); }; }catch(e){} }
    initBg();
    if(!chats.length) newChat();
    else { if(!activeId) activeId = chats[0].id; }
    renderChatList();
    renderMessages();

    $("#hamburger").addEventListener("click", openDrawer);
    $("#backdrop").addEventListener("click", closeDrawer);
    $("#newChatBtn").addEventListener("click", ()=>{ newChat(); closeDrawer(); });
    $("#clearBtn").addEventListener("click", ()=>{
      const c = getActive();
      if(c){ c.messages = []; c.title = "New chat"; saveChats(); renderMessages(); renderChatList(); toast("Cleared"); }
    });
    $("#themeToggle").addEventListener("click", ()=>{
      applyTheme(document.body.classList.contains("dark") ? "light" : "dark");
    });
    $("#sendBtn").addEventListener("click", send);
    const input = $("#input");
    input.addEventListener("keydown", e=>{
      if(e.key === "Enter" && !e.shiftKey){ e.preventDefault(); send(); }
    });
    input.addEventListener("input", autoResize);

    // voice toggle
    const vt = $("#voiceToggle");
    if(vt){ vt.checked = voiceOn; vt.addEventListener("change", ()=>{ voiceOn = vt.checked; localStorage.setItem(LS_VOICE, voiceOn ? "on" : "off"); if(!voiceOn && "speechSynthesis" in window) window.speechSynthesis.cancel(); }); }

    // mic
    const mic = $("#micBtn");
    if(mic){
      mic.addEventListener("click", ()=>{
        if(isRecording) stopRecording(); else startRecording();
      });
    }
  }

  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();