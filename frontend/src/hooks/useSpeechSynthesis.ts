import { useCallback, useEffect, useState } from "react";

export function useSpeechSynthesis() {
  const supported =
    typeof window !== "undefined" && "speechSynthesis" in window;
  const [isSpeaking, setIsSpeaking] = useState(false);

  useEffect(() => {
    return () => {
      if (supported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [supported]);

  const stop = useCallback(() => {
    if (!supported) return;
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
  }, [supported]);

  const speak = useCallback(
    (text: string) => {
      if (!supported || !text.trim()) return;
      window.speechSynthesis.cancel();

      // Strip [n] citation markers before speaking
      const cleaned = text.replace(/\[\d+\]/g, "").replace(/\s+/g, " ").trim();
      const sentences = cleaned.match(/[^.!?]+[.!?]*/g) || [cleaned];

      setIsSpeaking(true);
      sentences.forEach((sentence, idx) => {
        const chunk = sentence.trim();
        if (!chunk) return;
        const utterance = new SpeechSynthesisUtterance(chunk);
        if (idx === sentences.length - 1) {
          utterance.onend = () => setIsSpeaking(false);
          utterance.onerror = () => setIsSpeaking(false);
        }
        window.speechSynthesis.speak(utterance);
      });
    },
    [supported]
  );

  return { speak, stop, isSpeaking, supported };
}
