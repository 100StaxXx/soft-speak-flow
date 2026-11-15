export const BADGE_ACTIVITY_TYPES = {
 learning: ['book','course','language','practice'],
 movement: ['strength','outdoors','mobility','recovery','skill'],
 cooking: ['recipe','meal_prep','from_scratch','baking','shared_meal'],
 creative: ['visual_art','writing','music','craft'],
 home: ['declutter','admin','repair','garden','organize','preparation','maintenance'],
 connection: ['shared_activity','help','community','listening'],
} as const;
export type ActivityCategory = keyof typeof BADGE_ACTIVITY_TYPES;
export const ACTIVITY_LABELS:Record<ActivityCategory,string>={learning:'Reading & learning',movement:'Movement & recovery',cooking:'Cooking',creative:'Creating',home:'Home',connection:'Connection'};
export interface BadgeProject {id:string;title:string;category:ActivityCategory;tag:string;created_at:string}
export interface BadgeItem {id:string;name:string;category:string;requirement:string;difficulty:string;earnedAt:string|null;progress:number}
export interface BadgeCollection {items:BadgeItem[];favorites:string[];projects:BadgeProject[];today:string}
