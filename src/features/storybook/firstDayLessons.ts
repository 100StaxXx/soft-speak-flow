export const FIRST_DAY_FLOW_VERSION = 2;
export const FIRST_DAY_LESSONS = [
  {title:'A welcome from your Guide',route:'/mentor',body:'I’m {name}. I’ll help you plan your day and find your next step. Let’s look around.'},
  {title:'Your daily check-in',route:'/mentor',body:'Try your check-in now. Choose your mood and tell me what matters today.'},
  {title:'A message for your day',route:'/mentor',body:'Your daily message is here. Listen, read along, or pause whenever you like.'},
  {title:'Make room in your Agenda',route:'/journeys',body:'Quests are things you plan to do. Add one small quest, then choose a time that works.'},
  {title:'Your life becomes a story',route:'/campaigns',body:'Journey holds your Episodes. Tap Create my next Episode when you want to read. You can create one each day.'},
  {title:'Build your first campaign',route:'/campaigns',body:'Milestones mark progress. Rituals are steps you repeat. Pick a goal and days that fit; review before saving.'},
  {title:'Meet your Companion',route:'/companion?tab=overview',body:"The moment has finally arrived. A new life is about to awaken, and a bond unlike any other is about to begin. Your companion is ready to meet you. Are you ready to meet them?"},
  {title:'Your journey starts here',route:'/companion?tab=overview',body:'You’re ready. Take one small step today. You can replay this tour from Settings.'},
] as const;

// Facts stay stable; each guide gets a distinct welcome and a contextual voice at every stop.
const VOICES: Record<string, readonly string[]> = {
 sage:['There is no need to rush your beginning.','Let’s listen before we plan.','A quiet word can change the shape of a day.','Make room for what matters, and room to breathe.','Even ordinary days hold a story.','One meaningful direction is enough.',"The moment has finally arrived. A new life is about to awaken, and a bond unlike any other is about to begin. Your companion is ready to meet you. Are you ready to meet them?",'Small steps still move mountains. Welcome.'],
 lyra:['Let’s find the signal in everything you want to become.','First, a clear reading of where you are.','A fresh perspective can reveal the next move.','Give your intentions a place in time.','Watch the patterns of your life become a story.','Let’s turn a possibility into a workable path.',"Of all the possibilities ahead, this one is yours alone. A new life is stirring, and even I cannot calculate what you will become together. Your companion is ready to meet you. Shall we discover what happens next?",'You have your bearings. Follow the signal.'],
 icon:['Let’s make space for the life that feels like you.','Begin with honesty, not appearances.','A little perspective helps you hold your standard.','Let your calendar reflect what you value.','Your story deserves your attention.','Give your ambition a clear direction.',"Some arrivals deserve your full attention. A new life is about to awaken, and this bond will be entirely your own. Your companion is ready to meet you. Take a breath, darling. Make an entrance worth remembering.",'Take your place in your own story. Welcome.'],
 charles:['Welcome. Big ambitions? Good. Let’s give them somewhere to live.','How are you, really? The polished answer can wait.','A daily word from me. You’re welcome.','A plan beats hoping Tuesday sorts itself out.','Yes, your ordinary Tuesday gets a story too.','A dramatic title is lovely. A workable plan is better.',"Well, the little one is ready. A new life, a remarkable bond, and someone else to keep an eye on you. Do try to make a good first impression. Your companion is waiting. Shall we meet them?",'That’s the tour. Go make a small, wonderfully real start.'],
 princess:['I’m so glad you’re here. Let’s make this feel like your own little world.','You don’t have to arrive feeling your best.','A little encouragement, just when you need it.','Let’s make a day with room for you in it.','There’s a little magic in the life you’re already living.','Pick something that makes you feel hopeful.',"Oh, this is a moment to treasure. A little life is about to awaken, and a friendship full of courage and wonder is waiting to begin. Your companion is ready to meet you. Shall we welcome them together?",'You belong here. Start softly, and make it yours.'],
 operator:['Welcome. We’ll build a system you can actually use.','Start with an accurate status check.','A short guide to start your day.','Give each commitment a realistic slot.','Your progress becomes a story.','One goal. A clear plan. Check it before you start.',"Every great venture begins with the right partner. A new life is about to awaken, and this bond deserves your full attention. Your companion is ready to meet you. Step forward. Build something extraordinary together.",'Tour complete. Choose your next step.'],
 rival:['Ready? We’re starting with one move you can follow through on.','Know your starting point. That’s how you improve.','A little fuel before your next move.','Put the intention on the calendar. Give yourself a fair shot.','Your effort has a story. Watch it unfold.','Pick a challenge worth showing up for.',"Finally. Your companion is ready to meet you. Try not to look so nervous. A bond like this is worth showing up for. They deserve someone who follows through. Ready to prove that can be you?",'The next move is yours. Show yourself what you can do.'],
 reign:['Welcome. Let’s bring intention to the way you move.','Tell the truth about today. Start from there.','A daily reminder of your direction.','Give your priorities the time they deserve.','Your journey deserves to be remembered.','Choose a direction. Build a rhythm you can sustain.',"Stand tall. A new life is about to awaken, and a bond with its own purpose is waiting to begin. Your companion is ready to meet you. Step into this moment with an open heart. Are you ready?",'Stand tall. Your next chapter starts with you.'],
};

type TutorialAction = 'checkIn' | 'quest' | 'campaign';
export type FirstDayCompletion = {checkInSaved?: boolean; questSaved?: boolean; campaignSaved?: boolean};
const CONFIRMATIONS: Record<string, Record<TutorialAction, string>> = {
 sage: {
  checkIn: 'Your check-in is saved. When you name what is within, the path ahead becomes clearer. We can begin from here.',
  quest: 'Your quest is in your Agenda. A small intention now has a place in your day. Let that be enough for this first step.',
  campaign: 'Your campaign is saved. You have given your hope a direction. Return to your why when the path feels steep. We will take it one step at a time.',
 },
 lyra: {
  checkIn: 'Your check-in is saved. The signal is clearer now. How you feel belongs in the picture of what comes next.',
  quest: 'Your quest is in your Agenda. One possibility has become a plan. I am curious to see what you make of it.',
  campaign: 'Your campaign is saved. A possible future now has a path. Your why is the part no calculation can choose for you. Keep it close.',
 },
 icon: {
  checkIn: 'Your check-in is saved. Honesty suits you, darling. Now we can make room for what you actually need.',
  quest: 'Your quest is in your Agenda. There it is, darling. An intention with somewhere to go. Give it the attention it deserves.',
  campaign: 'Your campaign is saved. A vision, a reason, and a plan of your own. That is a beginning worth taking seriously, darling.',
 },
 charles: {
  checkIn: 'Your check-in is saved. Excellent. An honest answer is far more useful than pretending everything is splendid.',
  quest: 'Your quest is in your Agenda. Look at that. A plan that exists outside your head. My former master could have learned a thing or two.',
  campaign: 'Your campaign is saved. Ambition with an actual plan. How refreshing. Keep your why close, and do try to begin before a century passes.',
 },
 princess: {
  checkIn: 'Your check-in is saved. Thank you for sharing how you feel. There is room for all of it here. Let us take the next step together.',
  quest: 'Your quest is in your Agenda. One little act of courage has a place in your day now. I am glad you chose to begin.',
  campaign: 'Your campaign is saved. Something that matters to you now has a path forward. Hold on to your why. I will be here to encourage you along the way.',
 },
 operator: {
  checkIn: 'Your check-in is saved. We have a clear starting point. Now we can plan around the day you actually have.',
  quest: 'Your quest is in your Agenda. Clear commitment. Concrete next move. Follow through when the time comes.',
  campaign: 'Your campaign is saved. Goal, milestones, rituals. The structure is in place. Keep your why in view and focus on the next action.',
 },
 rival: {
  checkIn: 'Your check-in is saved. Good. At least you are honest about your starting point. Now let us see what you do with it.',
  quest: 'Your quest is in your Agenda. Finally, something more useful than talking about it. Finish it, and you might start earning my attention.',
  campaign: 'Your campaign is saved. A plan. Good. Do not expect applause yet. Keep your why close and follow through. That is how you earn my respect.',
 },
 reign: {
  checkIn: 'Your check-in is saved. You have faced today honestly. Stand in that truth, then choose how you will move.',
  quest: 'Your quest is in your Agenda. You have given a priority its place. Honor that commitment when the moment arrives.',
  campaign: 'Your campaign is saved. Your intention now has direction and rhythm. Keep your why close. Let your next action carry it forward.',
 },
};
export function firstDayConfirmation(step: number, slug = 'sage', completed: FirstDayCompletion = {}) {
 const action = step === 1 && completed.checkInSaved ? 'checkIn'
  : step === 3 && completed.questSaved ? 'quest'
  : step === 5 && completed.campaignSaved ? 'campaign' : null;
 if (!action) return null;
 const titles: Record<TutorialAction, string> = {
  checkIn: 'Your check-in is saved', quest: 'Your quest is in your Agenda', campaign: 'Your campaign is ready',
 };
 return {title: titles[action], body: (CONFIRMATIONS[slug] || CONFIRMATIONS.sage)[action]};
}

export function firstDayDialogue(step:number, slug='sage', name='your Guide') {
  const index=Math.max(0,Math.min(FIRST_DAY_LESSONS.length-1,step));
  const voice = (VOICES[slug] || VOICES.sage)[index];
  // Meeting the companion is a personal welcome, without the generic tutorial suffix.
  return index === 6 ? voice : `${voice} ${FIRST_DAY_LESSONS[index].body.replace('{name}',name)}`;
}
// Keep version 2 checkpoints: the unchanged first seven stops retain their indices.
// Both the removed Resist stop (7) and former finale (8) resume at the new finale (7).
export function resumeFirstDayLesson(progress?: {firstDayFlowVersion?:unknown;lesson?:unknown}) {
  return progress?.firstDayFlowVersion === FIRST_DAY_FLOW_VERSION && typeof progress.lesson === 'number' && Number.isFinite(progress.lesson)
    ? Math.max(0,Math.min(FIRST_DAY_LESSONS.length-1,Math.floor(progress.lesson))) : 0;
}
