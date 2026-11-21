// dictation.js — speech to text in the browser (Web Speech API: Safari on iPhone and Mac, Chrome).
// Nothing of ours stores the sound; the browser's own speech service turns it into text. Where the
// browser has no speech recognition (Firefox, some Android browsers) the coach types, or uses the
// phone keyboard's own microphone.
import { useCallback, useEffect, useRef, useState } from 'react';

const Recognition = () => (typeof window === 'undefined' ? null : window.SpeechRecognition || window.webkitSpeechRecognition || null);

export const speechSupported = () => Boolean(Recognition());

const ERRORS = {
  'not-allowed': 'Salli mikrofoni selaimen asetuksista, niin voit sanella.',
  'service-not-allowed': 'Salli mikrofoni selaimen asetuksista, niin voit sanella.',
  'audio-capture': 'Mikrofonia ei löytynyt.',
  network: 'Puheentunnistus ei saanut yhteyttä. Kirjoita teksti tai kokeile hetken päästä.',
};

/**
 * useDictation({ lang, onText }) → { supported, listening, interim, error, start, stop }.
 * onText(text) gets each finished phrase; `interim` is the phrase being spoken right now.
 */
export function useDictation({ lang = 'fi-FI', onText } = {}) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState(null);
  const rec = useRef(null);
  const wanted = useRef(false);
  const onTextRef = useRef(onText);
  onTextRef.current = onText;

  const stop = useCallback(() => {
    wanted.current = false;
    try { rec.current?.stop(); } catch { /* already stopped */ }
  }, []);

  const start = useCallback(() => {
    const R = Recognition();
    if (!R) return;
    setError(null);
    wanted.current = true;
    const r = new R();
    r.lang = lang;
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let live = '';
      for (let i = e.resultIndex; i < e.results.length; i += 1) {
        const res = e.results[i];
        if (res.isFinal) onTextRef.current?.(res[0].transcript.trim());
        else live += res[0].transcript;
      }
      setInterim(live.trim());
    };
    r.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      wanted.current = false;
      setError(ERRORS[e.error] || 'Sanelu katkesi. Yritä uudelleen.');
    };
    // Safari stops after a pause even in continuous mode: keep going until the coach says stop.
    r.onend = () => {
      setInterim('');
      if (wanted.current) { try { r.start(); return; } catch { /* fall through */ } }
      setListening(false);
    };
    rec.current = r;
    try { r.start(); setListening(true); } catch { setError('Sanelu ei käynnistynyt. Yritä uudelleen.'); }
  }, [lang]);

  useEffect(() => () => { wanted.current = false; try { rec.current?.abort(); } catch { /* gone */ } }, []);

  return { supported: speechSupported(), listening, interim, error, start, stop };
}
