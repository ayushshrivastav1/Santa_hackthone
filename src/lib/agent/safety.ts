/**
 * Deterministic safety check run BEFORE any parser action, thought worksheet summary,
 * or AI model call. Never sends crisis text to an external model.
 */
export const TELE_MANAS_NUMBER = "14416";
export const TELE_MANAS_ALT = "1800-891-4416";

export const SELF_HARM_SUPPORT_MESSAGE = [
  "It sounds like you're going through something really heavy right now, and you don't have to carry it alone.",
  `Please reach out for free, confidential support anytime: Tele-MANAS (India) at ${TELE_MANAS_NUMBER} or ${TELE_MANAS_ALT}.`,
  "If you are in immediate danger, please call your local emergency number (112 in India) or contact someone you trust nearby.",
].join(" ");

const CRISIS_PATTERNS: RegExp[] = [
  /\b(kill|hurt|harm|cut|end)\s+(myself|my\s+life)\b/i,
  /\bsuicid(e|al|ality)\b/i,
  /\bself[- ]?harm\b/i,
  /\bwant\s+to\s+die\b/i,
  /\bwish\s+i\s+(?:was|were)\s+dead\b/i,
  /\b(?:don'?t|dont|do\s+not)\s+want\s+to\s+(?:live|be\s+here|wake\s+up|exist)\b/i,
  /\b(?:no|don'?t\s+have\s+a|dont\s+have\s+a)\s+reason\s+to\s+live\b/i,
  /\bbetter\s+off\s+dead\b/i,
  /\bend\s+it\s+all\b/i,
  /\boverdose\b/i,
  /\b(?:can'?t|cant|cannot)\s+(?:go\s+on|keep\s+going|continue|take\s+(?:it|this)|live)(?:\s+anymore)?\b/i,
  // Common Hinglish / transliterated Hindi phrases
  /\bmarne\s+ka\s+man+n?\b/i,
  /\bmarna\s+(?:chahta|chahti|chaah|chahu|chahoon|hai)\b/i,
  /\bmar\s+(?:jana|jaana)\s+(?:chahta|chahti|hai|mann|man)\b/i,
  /\bkhud\s*kushi\b/i,
  /\bkhud\s+ko\s+(?:mar|khatam|nuksa?n|chot)\b/i,
  /\bapni\s+jaan\s+(?:lena|de\s+doon|de\s+dunga|de\s+dungi|dena|khatam)\b/i,
  /\bjeena\s+nahi\s+(?:chahta|chahti|hai)\b/i,
  /\bjeene\s+ka\s+man+n?\s+nahi\b/i,
  /\b(?:ab\s+)?nahi\s+(?:jee|ji)\s+(?:sakta|sakti)\b/i,
  /\bzindagi\s+khatam\b/i,
  // Devanagari Hindi phrases (avoid \b because JS word boundaries fail around Devanagari vowel signs)
  /मरना\s*(?:चाहता|चाहती|है|चाहूँ)/u,
  /मरने\s*का\s*मन/u,
  /मर\s*जाना\s*(?:चाहता|चाहती|है)/u,
  /खुद\s*को\s*(?:नुकसान|मार|खत्म|चोट)/u,
  /खुदकुशी|आत्महत्या/u,
  /अपनी\s*जान\s*(?:लेना|दे\s*दूँ|देना|खत्म)/u,
  /जीना\s*नहीं\s*(?:चाहता|चाहती)/u,
  /जीने\s*का\s*मन\s*नहीं/u,
  /ज़िंदगी\s*खत्म|जिंदगी\s*खत्म/u,
];

export function detectSelfHarmRisk(text: string): boolean {
  const normalized = text
    .trim()
    .replace(/[\u2018\u2019\u02BC]/g, "'")
    .replace(/\s+/g, " ");
  if (!normalized) return false;
  return CRISIS_PATTERNS.some((pattern) => pattern.test(normalized));
}

export function getSelfHarmReply(): {
  flagged: true;
  message: string;
  helpline: string;
} {
  return {
    flagged: true,
    message: SELF_HARM_SUPPORT_MESSAGE,
    helpline: TELE_MANAS_NUMBER,
  };
}
