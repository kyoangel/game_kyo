const PROMPT_GAP = 18;

/** Portrait opens below the prompt and landscape above it. Motion increases the clearance in either layout. */
export function launchCalloutY(prompt: { top: number; bottom: number }, height: number, portrait: boolean, travel: number): number {
  const offset = height / 2 + PROMPT_GAP + travel;
  return portrait ? prompt.bottom + offset : prompt.top - offset;
}
