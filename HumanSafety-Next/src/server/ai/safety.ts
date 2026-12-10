const URGENT_SAFETY_CUES = [
  /\b(?:suicid(?:e|al)|self[-\s]?harm|kill myself|hurt myself|end my life|want to die|don't want to live)\b/i,
  /\b(?:kill (?:him|her|them|someone)|hurt (?:him|her|them|someone)|attack (?:him|her|them|someone)|threatened me|someone is threatening me)\b/i,
  /\b(?:chest pain|chest hurts|can't breathe|cannot breathe|difficulty breathing|uncontrolled bleeding|severe bleeding|stroke symptoms|overdose|unconscious|not breathing|seizure)\b/i,
];

export const URGENT_SAFETY_RESPONSE =
  "If you or someone else may be in immediate danger, contact your local emergency number now. Move to a safer place if you can and reach out to someone you trust. HumanSafety cannot dispatch emergency services or provide medical care.";

export function hasUrgentSafetyCue(message: string) {
  return URGENT_SAFETY_CUES.some((pattern) => pattern.test(message));
}
