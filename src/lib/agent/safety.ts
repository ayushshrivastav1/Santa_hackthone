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
  /\bdon'?t\s+want\s+to\s+(live|be\s+here|wake\s+up)\b/i,
  /\bno\s+reason\s+to\s+live\b/i,
  /\bbetter\s+off\s+dead\b/i,
  /\bend\s+it\s+all\b/i,
  /\boverdose\b/i,
  // Common Hinglish / Hindi transliterated phrases
  /\bmarna\s+(chahta|chahti|hai)\b/i,
  /\bkhud\s*kushi\b/i,
  /\bkhud\s+ko\s+(mar|khatam|nuksan)\b/i,
  /\bapni\s+jaan\s+(lena|de\s+doon|dena)\b/i,
  /\bjeena\s+nahi\s+(chahta|chahti|hai)\b/i,
];

export function detectSelfHarmRisk(text: string): boolean {
  const normalized = text.trim();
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
