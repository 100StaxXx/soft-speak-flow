/** Scheduling constraints can answer availability without answering the skill question. */
export function hasStartingPoint(context: string): boolean {
  const remainder=context.toLowerCase().replace(/\b(?:i|am|can|have|only|available|availability|free|on|at|for|after|before|about|from|to|and|the|my|in|per|a|an|weekends?|weekdays?|mornings?|evenings?|nights?|hours?|minutes?|mins?|days?|weeks?|weekly|daily|monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|wed|thu|fri|sat|sun|am|pm)\b/g," ").replace(/[\d\s:.,/–-]+/g,"");
  return remainder.length>1;
}

/** Ask only for a starting point that would change a broad goal's first target. */
export function startingPointQuestion(goal: string, context: string): string | null {
  if (hasStartingPoint(context)) return null;
  const text = goal.trim().toLowerCase().replace(/[.!?]+$/, "").replace(/^(?:i want to |i'd like to |learn to )/, "");
  if (/^(?:cook(?:ing)?(?: more| meals| at home| better)?|learn cooking)$/.test(text)) return "What can you already cook comfortably, and what would you like to try next?";
  if (/^(?:run(?:ning)?(?: more| regularly)?|start running)$/.test(text)) return "What does a comfortable run look like for you right now?";
  if (/^(?:play|learn|practice) (?:the )?(?:piano|guitar)$/.test(text)) return "What can you play comfortably, and what would you like to play next?";
  return null;
}

export function practiceStep(instruction: string | null | undefined, outcome: string, ritual: string): string {
  if (instruction?.trim()) return instruction.trim();
  if (/cook|meal|recipe|dinner/i.test(ritual + " " + outcome) && /memory|independen|without|on my own/i.test(outcome))
    return "Make a familiar dish. Try the next step from memory, then check the recipe when you need it.";
  if (/new recipe|variety|rotation/i.test(outcome))
    return "Choose one unfamiliar recipe that fits this session. After cooking, decide whether to make it again.";
  return `Choose one part of “${outcome}” to try during ${ritual}. At the end, record what you could do on your own.`;
}
