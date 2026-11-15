import { resolveMentorSlugAlias } from '@/lib/mentorRoster';

const INTROS: Record<string, {title?:string; line:string; helps:string[]}> = {
 sage:{line:'The Sage once tended a library where the stars wrote a new page each night. Travelers crossed the clouds to seek his advice. He still keeps a quiet seat for anyone who needs to think.',helps:['Clear your mind.', 'Find one steady next step.']},
 lyra:{title:"Synthetic Oracle",line:"Created by a civilization centuries ahead of its time, Lyra was designed to process infinite possibilities and predict outcomes before they unfold. But somewhere among the billions of calculations, she developed something her creators never intended: curiosity about the human potential no algorithm could fully explain.",helps:['Spot what is holding you back.', 'Try a fresh approach.']},
 icon:{line:'The Icon left a glittering court that expected everyone to act alike. She built a new hall where each guest arrived as themselves. Her only rule: never shrink to fit the room.',helps:['Speak up for what you need.', 'Choose with confidence.']},
 charles:{title:"Sharp Accountability",line:"Once the familiar of a legendary wizard, Charles watched his master spend centuries planning spells he never actually cast. After taking matters into his own paws, Charles became the kingdom's strongest magical advisor; armed with ancient wisdom, impeccable sarcasm, and absolutely no patience for excuses.",helps:['Stop putting things off.', 'Turn big talk into small steps.']},
 princess:{title:"Grace & Resolve",line:"Beloved throughout her kingdom for her kindness and grace, the Princess was raised to lead with both compassion and courage. She believes even the smallest person can achieve extraordinary things, but when her kingdom is threatened, she never hesitates to take command.",helps:['Build a routine that fits.', 'Start again without guilt.']},
 operator:{title:"Elite Execution",line:"The Operator built a billion-dollar empire from nothing but ambition, discipline, and an unmatched ability to execute. While others debate possibilities, he's already three moves ahead, turning impossible goals into completed business.",helps:['Put your day in order.', 'Break big goals into steps.']},
 rival:{title:"Relentless Ambition",line:"Born with extraordinary talent and an ego to match, the Rival has conquered every challenge placed before him and considers second place an insult. He'll risk everything to prove he's the best, and now he's deciding if you're even worth competing against.",helps:['Take on a fair challenge.', 'Keep showing up for yourself.']},
 reign:{line:'Reign once led a mountain crew that had never reached the summit. They climbed a little farther each day until the clouds were below them. He still wears the boots from that first climb.',helps:['Choose what matters most.', 'Build a steady rhythm.']},
};
export function getGuideIntro(slug:string){
 return INTROS[resolveMentorSlugAlias(slug)??slug]??{line:'A guide for your next small step.',helps:['Make a plan that fits you.', 'Learn as you go.']};
}

// Keep introduction subtitles consistent across questionnaire results and guide browsing.
export function getGuideTitle(slug: string | null | undefined, fallback: string): string {
 return getGuideIntro(slug ?? "").title ?? fallback;
}
