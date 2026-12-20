import { VOICE } from './i18n.jsx';

/**
 * Sounds:
 *  - chime(): WebAudio eken hadana mridu "ding" sound eka (file ona na)
 *  - speak(lang, key): /public/audio/{lang}/{key}.mp3 thiyenawa nam eka play karanawa
 *    (amma ge kata handa record karala dannath puluwan),
 *    nathnam browser eke Text-to-Speech eka try karanawa.
 */

let audioCtx = null;
function ctx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

export function chime() {
  try {
    const ac = ctx();
    const now = ac.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const t0 = now + i * 0.12;
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(0.18, t0 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.6);
      osc.connect(gain).connect(ac.destination);
      osc.start(t0);
      osc.stop(t0 + 0.65);
    });
  } catch {
    /* audio na nam kamak na */
  }
}

const LANG_CODES = { si: 'si-LK', ta: 'ta-IN', en: 'en-US' };
let voiceEnabled = true;
export const setVoiceEnabled = (v) => (voiceEnabled = v);

export function speak(lang, key) {
  if (!voiceEnabled) return;
  const audio = new Audio(`/audio/${lang}/${key}.mp3`);
  audio.volume = 0.9;
  audio.play().catch(() => ttsFallback(lang, key));
}

function ttsFallback(lang, key) {
  const text = VOICE[lang]?.[key] || VOICE.en[key];
  if (!text || !('speechSynthesis' in window)) return;
  const code = LANG_CODES[lang] || 'en-US';
  const voices = window.speechSynthesis.getVoices();
  const voice = voices.find((v) => v.lang?.toLowerCase().startsWith(code.slice(0, 2)));
  const u = new SpeechSynthesisUtterance(voice ? text : VOICE.en[key]);
  if (voice) u.voice = voice;
  u.lang = voice ? code : 'en-US';
  u.rate = 0.9;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
}
