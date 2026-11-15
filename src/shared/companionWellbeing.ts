import { getCurrentVisualStageBoundaryLevel } from "../config/progression.ts";

export const WELLBEING_CATEGORIES = ["mind", "body", "soul"] as const;
export type WellbeingCategory = typeof WELLBEING_CATEGORIES[number];
// v4 keeps the v3 endpoint/duration contract, but gives the middle of each loop
// a clearly readable full-body action instead of almost-static micro-movements.
export const WELLBEING_PROMPT_VERSION = 4;
export const WELLBEING_VIDEO_SECONDS = 5;
export const IDLE_VIDEO_SECONDS = 4;
export const IDLE_VIDEO_CATEGORIES = ["idle_breathe", "idle_look", "idle_rest", "idle_greet"] as const;
export type IdleVideoCategory = typeof IDLE_VIDEO_CATEGORIES[number];
// The same seven actions used by finished foreground packs. Focus stays separate.
export const AMBIENT_VIDEO_CATEGORIES = ["idle_greet", "idle_look", "body", "idle_breathe", "mind", "idle_rest", "soul"] as const;
export type AmbientVideoCategory = typeof AMBIENT_VIDEO_CATEGORIES[number];
export const FOCUS_VIDEO_CATEGORIES = ["focus_settle", "focus_idle"] as const;
export const COMPANION_VIDEO_CATEGORIES = [...WELLBEING_CATEGORIES, ...IDLE_VIDEO_CATEGORIES, ...FOCUS_VIDEO_CATEGORIES] as const;
export type CompanionVideoCategory = typeof COMPANION_VIDEO_CATEGORIES[number];
export const COMPANION_VIDEO_DAILY_LIMIT = 14; // Existing daily cost boundary; monetary budgets stay unchanged.
export const isCompanionVideoCategory = (value: unknown): value is CompanionVideoCategory =>
  typeof value === "string" && COMPANION_VIDEO_CATEGORIES.includes(value as CompanionVideoCategory);
export const companionVideoSeconds = (category: CompanionVideoCategory) =>
  isWellbeingCategory(category) || category.startsWith("focus_") ? WELLBEING_VIDEO_SECONDS : IDLE_VIDEO_SECONDS;
export const isWellbeingCategory = (value: unknown): value is WellbeingCategory =>
  typeof value === "string" && WELLBEING_CATEGORIES.includes(value as WellbeingCategory);

export const WELLBEING_OPTIONS = {
  mind: { label: "Mind", description: "Make room for curiosity and focus.", suggestions: [
    { title: "Read something that interests you", minutes: 5 },
    { title: "Give one idea your full attention", minutes: 5 },
    { title: "Learn one small new thing", minutes: 10 },
    { title: "Write down one question you are curious about", minutes: 3 },
    { title: "Try a short puzzle", minutes: 5 },
    { title: "Summarize something you learned in one sentence", minutes: 3 },
    { title: "Read a page of a book you have been meaning to open", minutes: 5 },
    { title: "Practice a few words in another language", minutes: 5 },
    { title: "Spend a few minutes on a skill you enjoy", minutes: 5 },
    { title: "Notice five details in your surroundings", minutes: 3 },
    { title: "Clear one small distraction from your workspace", minutes: 3 },
    { title: "Listen closely to a short piece of music", minutes: 5 },
    { title: "Sketch an idea you would like to explore", minutes: 5 },
    { title: "Recall three things from something you recently read", minutes: 3 },
    { title: "Explore a topic you know little about", minutes: 10 },
    { title: "Make a short list of things you would like to learn", minutes: 3 },
    { title: "Work on one small thing without switching tabs", minutes: 5 },
    { title: "Explain an interesting idea in your own words", minutes: 5 },
    { title: "Read a short poem or essay", minutes: 5 },
    { title: "Try a different approach to a familiar problem", minutes: 5 },
    { title: "Write one sentence about what held your attention today", minutes: 3 },
  ] },
  body: { label: "Body", description: "Move, rest, or take care of yourself.", suggestions: [
    { title: "Take a comfortable movement break", minutes: 3 },
    { title: "Step outside for some fresh air", minutes: 5 },
    { title: "Pause for water and a little rest", minutes: 3 },
    { title: "Relax your shoulders and find a comfortable position", minutes: 2 },
    { title: "Take an easy walk or seated movement break", minutes: 5 },
    { title: "Look away from your screen and rest your eyes", minutes: 2 },
    { title: "Gently stretch in a way that feels comfortable", minutes: 3 },
    { title: "Make yourself a nourishing snack", minutes: 5 },
    { title: "Take a quiet seated rest", minutes: 5 },
    { title: "Move your hands and wrists gently", minutes: 2 },
    { title: "Enjoy a few minutes of fresh air by a window", minutes: 3 },
    { title: "Set out something you need for a restful evening", minutes: 3 },
    { title: "Move to part of a favorite song at your own pace", minutes: 3 },
    { title: "Check whether you need water, food, or rest", minutes: 2 },
    { title: "Adjust your seat or workspace for comfort", minutes: 3 },
    { title: "Take a few gentle steps or a seated stretch", minutes: 3 },
    { title: "Enjoy a drink without looking at a screen", minutes: 3 },
    { title: "Pause and notice where your body feels comfortable", minutes: 2 },
    { title: "Prepare a comfortable place to wind down", minutes: 5 },
    { title: "Spend a few minutes moving however feels good", minutes: 5 },
    { title: "Give yourself a screen-free rest break", minutes: 5 },
  ] },
  soul: { label: "Soul", description: "Find connection, meaning, or a quiet moment.", suggestions: [
    { title: "Notice something you appreciate", minutes: 2 },
    { title: "Reach out to someone you care about", minutes: 5 },
    { title: "Spend a quiet moment with nature", minutes: 5 },
    { title: "Write a kind note to yourself", minutes: 3 },
    { title: "Send someone a small thank-you", minutes: 3 },
    { title: "Enjoy a favorite song without multitasking", minutes: 5 },
    { title: "Remember a moment that made you smile", minutes: 2 },
    { title: "Notice the sky or a nearby plant", minutes: 3 },
    { title: "Do one small kindness for someone", minutes: 5 },
    { title: "Write down something that matters to you", minutes: 3 },
    { title: "Spend a few quiet minutes with a pet or loved one", minutes: 5 },
    { title: "Make a small space feel welcoming", minutes: 5 },
    { title: "Look at a photo connected to a happy memory", minutes: 3 },
    { title: "Name one thing you are looking forward to", minutes: 2 },
    { title: "Make something just for the enjoyment of it", minutes: 5 },
    { title: "Listen to someone with your full attention", minutes: 5 },
    { title: "Take a quiet pause with no goal to finish", minutes: 3 },
    { title: "Write a sentence about a place where you feel at ease", minutes: 3 },
    { title: "Appreciate something you did for yourself today", minutes: 2 },
    { title: "Reach out with a simple hello", minutes: 3 },
    { title: "Notice a small beautiful thing nearby", minutes: 3 },
  ] },
} as const;

// These are motion directions, not instructions for a user to perform daily.
const ACTIONS: Record<number, Record<WellbeingCategory, string>> = {
  1: { mind: "Curiously toddle two steps toward a detail on the ground, lower the whole body to inspect it, then turn and toddle back.", body: "Crouch and spring into one joyful low hop, land with natural limb movement, then step back to the starting mark.", soul: "Take a friendly step toward the viewer, lower into a welcoming bow with a broad head tilt, then rise and step back." },
  5: { mind: "Walk a short curious arc toward a reflection, turn the whole body to examine it, then retrace the arc.", body: "Lower the front of the body into a pronounced natural stretch, extend through the shoulders and back, then rise with a lively step and return.", soul: "Turn side-on to enjoy the breeze, lift and open the body's posture with a contented expression, then turn back toward the viewer." },
  13: { mind: "Pivot into profile and take two investigating steps, lower to inspect the path, then pivot and walk back.", body: "Make one energetic sideways bound, land in a visible crouch, then turn and bound back to the starting mark.", soul: "Step toward the viewer in a friendly approach, dip the whole body in greeting, then rise and return with a relaxed turn." },
  21: { mind: "Pace a short scouting arc, plant the feet and turn the torso toward the horizon, then confidently retrace the route.", body: "Perform a confident crouch-and-spring hop with a controlled landing, followed by a deliberate turn back to the starting stance.", soul: "Turn through a broad, relaxed half-circle to take in the landscape, then return along the arc and face the viewer warmly." },
  36: { mind: "Take two purposeful scouting strides, lower the body to study the ground, then turn decisively and stride back.", body: "Perform a broad full-body stretch from a lowered stance to full height, then take a strong lateral step and recover naturally.", soul: "Lower the whole body into a comfortable resting posture, pause with a contented expression, then visibly rise and settle back into the starting stance." },
  56: { mind: "Walk a sweeping but compact surveying arc with the torso visibly turning, lift the head at its apex, then return along the arc.", body: "Gather into a deep natural crouch, extend through the whole body into a powerful stretch, then make a sweeping turn and return. Do not invent flight or new limbs.", soul: "Take a measured step toward the viewer, give a graceful full-body bow, then rise, turn and return to the original mark." },
  81: { mind: "Make a regal quarter-turn and two assured scouting strides, survey the landscape in profile, then turn and stride back.", body: "Perform one powerful controlled lateral bound with a clear weight shift and landing, then walk back into the original stance.", soul: "Turn into profile, lower into a serene resting posture, then rise in one fluid full-body motion and face the viewer again." },
};
const IDLE_ACTIONS: Record<IdleVideoCategory, string> = {
  idle_breathe: "Perform one clearly visible waking stretch: lower through the limbs, lengthen the back naturally, lift the chest, then recover the starting stance. Animate the joints, never scale or warp the whole image.",
  idle_look: "Turn the whole body into profile, take two curious steps along a short arc, then pivot and walk back to the original mark.",
  idle_rest: "Lower the whole body into an anatomy-appropriate seated or resting posture, pause briefly, then push up through the limbs to the original stance.",
  idle_greet: "Make one cheerful low hop with a visible crouch, lift and soft landing, then take a settling step back to the original mark and expression.",
};
const ELEMENT_DETAILS: Record<string, string> = {
  fire: "Soft warm reflections and subtle heat haze; no flames touching the creature.",
  ice: "A trace of loose snow responds naturally to movement.",
  storm: "A gentle breeze stirs existing fur or feathers; no lightning flashes.",
  nature: "Nearby leaves or grass move softly with the creature's motion.",
  void: "Existing violet haze drifts slowly in the background.",
  light: "Natural sunlight and faint floating dust; no halos or sacred symbols.",
};

export function buildWellbeingVideoPrompt(level: number, category: CompanionVideoCategory, element: string) {
  const stage = getCurrentVisualStageBoundaryLevel(level);
  if (!ACTIONS[stage] || !isCompanionVideoCategory(category)) throw new Error("A hatched companion and valid category are required");
  const seconds = companionVideoSeconds(category);
  if (category === "focus_settle" || category === "focus_idle") return [
    `Exactly ${seconds} seconds, silent, one continuous locked-camera shot. Exact same first and last frame for a seamless loop.`,
    "Preserve the reference companion's species, face, beak or muzzle, colors, limbs, proportions and current form exactly. Keep the existing habitat visible, never a black or empty backdrop.",
    category === "focus_settle" ? "The companion gently gets comfortable beside the viewer, lowers its posture for a quiet focus session, then slowly returns to its original pose." : "A peaceful focus companion: slow natural breathing, an occasional soft blink, and tiny anatomy-appropriate feather or fur movement. Stay in place without a large gesture.",
    "Calm, unobtrusive company for reading or studying. No hopping, talking, new props, cuts, zooms, text, flashing, extra creatures or evolution. Finish at precisely the original pose and framing.",
    ELEMENT_DETAILS[element.toLowerCase()] ?? "Keep the scenery calm.",
  ].join(" ");
  const action = isWellbeingCategory(category) ? ACTIONS[stage][category] : IDLE_ACTIONS[category];
  return [
    `Exactly ${seconds} seconds, silent, one continuous shot. Use the supplied image as the exact first frame and exact last frame.`,
    "Preserve this unique companion's identity, species, markings, colors, proportions, existing limbs and current evolution form. Preserve its elemental background and framing.",
    `Keep the supplied landscape, ground, horizon and scenery visible throughout all ${seconds} seconds. Never replace the habitat with a solid color, glow, studio backdrop or empty background.`,
    `Current visual stage: ${stage}. ${stage < 13 ? "Bouncy, curious youthful energy with clearly visible body movement." : stage < 56 ? "Expressive, confident mature movement with a clear full-body action." : "Expansive, dignified movement with a clearly readable change in posture and position."}`,
    action,
    `Motion timing: begin the action within the first 0.3 seconds; use the middle of the clip for a clearly visible full-body excursion and natural recovery. Only the endpoints match: do not hold the reference pose throughout. A blink, breathing, head tilt or moving background alone is not enough. Keep motion readable at phone size while leaving clear space around the entire silhouette, including crest, wings, horns, fins and tail. Keep at least eight percent of the frame clear at every edge. If there is not enough room for the requested hop or travel, use a compact grounded bow or stretch instead; never crop the character or move the camera to compensate. Finish the return by ${seconds - 0.5} seconds.`,
    "Adapt the action to the visible anatomy: land animals step or hop, swimming creatures make a curved swimming pass, and limbless creatures bend and glide. Only visibly winged creatures may use their existing wings. Keep normal anatomy and ground contact; never simulate movement by stretching the still image.",
    "Use anatomy-appropriate movement only. Remain fully in frame. Complete the action before the final half-second, returning naturally to exactly the original resting pose, position, scale, gaze and expression. Hold that starting pose for the final half-second. No exit, teleport, reverse playback, elastic deformation or morphing.",
    ELEMENT_DETAILS[element.toLowerCase()] ?? "Keep the existing background calm and unchanged.",
    "Locked camera. No cuts, zoom, transformation, evolution, additional creatures, text, interface, large particle effects, religious imagery, prayer poses, or religious symbols.",
  ].join(" ");
}
