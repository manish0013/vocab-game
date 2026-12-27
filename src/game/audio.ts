let cachedVoices: SpeechSynthesisVoice[] | null = null;

function getVoices(): SpeechSynthesisVoice[] {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return [];
  }
  if (cachedVoices && cachedVoices.length > 0) return cachedVoices;
  cachedVoices = window.speechSynthesis.getVoices();
  return cachedVoices;
}

function findVoice(speechLang: string): SpeechSynthesisVoice | null {
  const voices = getVoices();
  const prefix = speechLang.split("-")[0].toLowerCase();
  return (
    voices.find((v) => v.lang === speechLang) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(prefix)) ??
    null
  );
}

function findEnglishVoice(): SpeechSynthesisVoice | null {
  return findVoice("en-US");
}

/**
 * Speak a target-language word. If no voice exists for that language,
 * fall back to speaking the romanized form with an English voice so the
 * learner at least hears an approximation.
 */
export function speak(
  text: string,
  speechLang: string,
  romanized?: string,
): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const nativeVoice = findVoice(speechLang);

    if (nativeVoice) {
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = speechLang;
      utter.voice = nativeVoice;
      utter.rate = 0.85;
      window.speechSynthesis.speak(utter);
      return;
    }

    if (romanized) {
      const en = findEnglishVoice();
      const utter = new SpeechSynthesisUtterance(romanized);
      utter.lang = "en-US";
      if (en) utter.voice = en;
      utter.rate = 0.75;
      window.speechSynthesis.speak(utter);
    }
  } catch {
    // ignore — speech is best-effort
  }
}

export function primeVoices(): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const load = () => {
    cachedVoices = window.speechSynthesis.getVoices();
  };
  load();
  window.speechSynthesis.onvoiceschanged = load;
}
