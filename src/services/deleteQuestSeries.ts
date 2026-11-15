import type {SupabaseClient} from '@supabase/supabase-js';
import {supabase} from '@/integrations/supabase/client';
/** The database resolves ownership and recurrence links; titles are never deletion keys. */
export async function deleteQuestSeries(taskId:string):Promise<string[]>{
 const {data,error}=await (supabase as SupabaseClient).rpc('cosmiq_delete_quest_series',{p_task_id:taskId});
 if(error)throw error;
 return (data??[]) as string[];
}
