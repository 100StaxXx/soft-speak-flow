import {useRef,useState,type CSSProperties} from 'react';
import {AlertDialog,AlertDialogCancel,AlertDialogContent,AlertDialogDescription,AlertDialogFooter,AlertDialogHeader,AlertDialogTitle} from '@/components/ui/alert-dialog';
import {Button} from '@/components/ui/button';
import {QUEST_STORYBOOK_STYLES} from '@/components/quest-storybook';
export type QuestDeletionScope='occurrence'|'series';
type DeletableQuest={task_text:string;parent_template_id?:string|null;is_recurring?:boolean|null;recurrence_pattern?:string|null};
export const isRecurringQuest=(task:DeletableQuest)=>!!(task.parent_template_id||task.is_recurring||task.recurrence_pattern);
export function DeleteQuestConfirmation({task,open,onOpenChange,onDelete,style}:{task:DeletableQuest|null;open:boolean;onOpenChange:(open:boolean)=>void;onDelete:(scope:QuestDeletionScope)=>Promise<void>;style?:CSSProperties}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');const lock=useRef(false);
 const recurring=!!task&&isRecurringQuest(task);
 async function remove(scope:QuestDeletionScope){if(lock.current)return;lock.current=true;setBusy(true);setError('');try{await onDelete(scope);onOpenChange(false);}catch(e){setError(e instanceof Error?e.message:'Could not delete this quest. Please try again.');}finally{lock.current=false;setBusy(false);}}
 return <AlertDialog open={open} onOpenChange={value=>{if(!busy){setError('');onOpenChange(value);}}}><AlertDialogContent className={QUEST_STORYBOOK_STYLES.sectionCard} style={style} data-testid="edit-quest-delete-dialog">
 <AlertDialogHeader><AlertDialogTitle>{recurring?'Delete recurring quest?':'Delete this quest?'}</AlertDialogTitle><AlertDialogDescription>{recurring?`Choose what to remove from “${task?.task_text}”. Entire series removes all linked occurrences, including completed ones, and stops future repeats. Other quests with the same name stay unchanged.`:`This action cannot be undone. This will permanently delete "${task?.task_text}".`}</AlertDialogDescription></AlertDialogHeader>
 {recurring&&!task?.parent_template_id&&<p className="text-sm text-muted-foreground">This is the original quest that defines the repeat schedule. Deleting it removes its series.</p>}
 {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
 <AlertDialogFooter className="flex-col gap-2 sm:flex-col">
 {(!recurring||task?.parent_template_id)&&<Button variant={recurring?'outline':'destructive'} disabled={busy} onClick={()=>void remove('occurrence')}>{busy?'Deleting…':recurring?'Only this occurrence':'Delete'}</Button>}
 {recurring&&<Button variant="destructive" disabled={busy} onClick={()=>void remove('series')}>{busy?'Deleting…':'Entire recurring series'}</Button>}
 <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel></AlertDialogFooter></AlertDialogContent></AlertDialog>;
}
