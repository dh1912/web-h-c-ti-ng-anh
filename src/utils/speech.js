export function stopSpeech(){if(typeof window!=='undefined'&&window.speechSynthesis)window.speechSynthesis.cancel();}
export function speak(text, rate = 0.85, lang = 'en-US') {
  if (!window.speechSynthesis || typeof window.SpeechSynthesisUtterance!=='function') return false;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang; utterance.rate = rate; window.speechSynthesis.speak(utterance);
  return true;
}
