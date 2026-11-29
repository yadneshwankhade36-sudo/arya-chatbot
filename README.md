# ARYA - AI Chatbot Website

A beautiful, production-ready chatbot web app with Google (Gmail) login, a
3D particle-network animated background, glass-morphism UI, voice input/output,
and per-user chat history.

## Files
- `index.html` - main page
- `style.css` - styles (black bg, glass morphism)
- `app.js` - logic (auth, chat, voice, history)
- `config.js` - API key placeholders

## Run locally
```bash
cd arya-chatbot
python3 -m http.server 8000
# open http://localhost:8000
```

## Free APIs you need (get keys here)

### 1) Login (Gmail) - FREE
- Provider: Google Identity Services (OAuth 2.0)
- Where to get key: https://console.cloud.google.com/apis/credentials
  - Create a project → APIs & Services → Credentials → Create Credentials → OAuth client ID → Web application
  - Add your site origin (e.g. http://localhost:8000) to "Authorized JavaScript origins"
  - Copy the Client ID into Settings or config.js (`googleClientId`)
- Cost: Free

### 2) Chat (free, fast) - pick ONE
- Recommended: Groq (very fast, free tier) - https://console.groq.com/keys
  - Sign up → API Keys → Create API Key → paste into `chatApiKey`
  - Default model: `llama-3.3-70b-versatile`
- Alternative: Google Gemini (free tier) - https://aistudio.google.com/app/apikey
  - Create API key → paste into `geminiApiKey` (leave chatApiKey empty to use Gemini)
- Other free options: OpenRouter (https://openrouter.ai/keys), Hugging Face (https://huggingface.co/settings/tokens), Together AI (https://api.together.xyz/settings/api-keys)
- Cost: Free tiers available

### 3) Voice input (Speech-to-Text) - FREE, no key
- Uses the browser's built-in Web Speech API (SpeechRecognition). No API key needed.
- Works in Chrome/Edge. (Firefox/Safari limited.)

### 4) Voice response (Text-to-Speech) - FREE options
- Default: Browser built-in Web Speech API (SpeechSynthesis) - free, no key, instant.
- Optional higher quality (free tier): ElevenLabs - https://elevenlabs.io/app/settings/api-keys
  - Free tier ~10,000 chars/month. Paste key into `elevenLabsKey`.
- Other free TTS: Google Cloud TTS (https://console.cloud.google.com, free 4M chars/month),
  Azure TTS (https://portal.azure.com, free 500k chars/month), ResponsiveVoice (https://responsivevoice.org).

## How to add your keys
Option A - In the app: open the hamburger menu → Settings / API keys → paste keys → Save.
Option B - Edit `config.js` and fill the fields, then reload.

## Notes
- Chats are stored per Google account in your browser's localStorage.
- No backend required; runs entirely as a static site.
- If login fails, "Login failed. Please try again." is shown.
