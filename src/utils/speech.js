export function speak(text, rate = 0.85) {
  if (!('speechSynthesis' in window)) return false;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'en-US'; utterance.rate = rate; window.speechSynthesis.speak(utterance);
  return true;
}
