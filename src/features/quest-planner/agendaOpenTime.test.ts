import { describe, expect, it } from 'vitest';
import { openTimeDate, readOfferClock, readOpenTimeQuestion, readQuickAdd, readWindowRevision } from './agendaOpenTime';
import { readAgendaRequest } from './agendaScheduleRequest';

describe('everyday availability questions', () => {
  it.each([
    ['Could I squeeze in a run tomorrow?', 'run', 30, 'tomorrow', undefined],
    ['When could I fit in a half an hour of stretching tomorrow morning?', 'stretching', 30, 'tomorrow', 'morning'],
    ['Could I fit a 45-minute walk in tomorrow afternoon?', 'walk', 45, 'tomorrow', 'afternoon'],
    ['Do I have enough time tonight for some reading?', 'reading', 30, 'today', 'evening'],
    ['Is there room for swimming for twenty minutes tomorrow?', 'swimming', 20, 'tomorrow', undefined],
    ['Have I got time tomorrow for an hour of yoga?', 'yoga', 60, 'tomorrow', undefined],
  ])('%s', (message,activity,duration,day,period) => {
    expect(readOpenTimeQuestion(String(message))).toEqual({activity,duration,day,period});
  });
  it.each([
    'Could I squeeze in a run tomorrow after pickup but before dinner?',
    'Can I fit in a run tomorrow unless it rains?',
    'Do I have time today or tomorrow for a walk?',
    'Could I squeeze in a run tomorrow at 6?',
    'Is there time tomorrow for dinner and a movie?',
    'Could I fit in a 0-minute run tomorrow?',
  ])('never silently drops a constraint in "%s"', message => {
    expect(readOpenTimeQuestion(message)).toBeUndefined();
  });
  it.each([
    ['What if I only have 20 minutes?', {duration:20}],
    ['Make it fifteen minutes instead.', {duration:15}],
    ['How about the evening?', {period:'evening'}],
    ['What about 20 minutes after dinner?', undefined],
    ['Only if I can finish by 9.', undefined],
  ])('interprets the whole follow-up "%s"', (message,result) => {
    expect(readWindowRevision(String(message))).toEqual(result);
  });
  it.each([
    'Move it to 9 if my meeting ends early', 'Move it to 9 unless I have school',
    'Don’t move Reading yet', 'Move Reading to 9 or 10', 'Move Reading to 9 tomorrow',
    'If I move Reading to 9, would it fit?', 'Maybe add a reminder 10 minutes before',
    'Move it to 9?', 'Move it to 9, actually no', 'Move it to 9 if free, otherwise 10',
  ])('does not write for "%s"', message => {
    expect(['fit','help']).toContain(readAgendaRequest(message).kind);
  });
  it('resolves tomorrow across the local year boundary', () => {
    expect(openTimeDate('tomorrow','America/Los_Angeles',new Date('2027-01-01T07:59:00Z'))).toBe('2027-01-01');
  });
});

it.each(['Undo the move?', 'Add a reminder 10 minutes before?', 'Remind me 15 minutes before?'])('keeps tentative reminder and undo requests read-only: %s', message => {
  expect(readAgendaRequest(message).kind).toBe('help');
});

describe('planner shorthand', () => {
 it.each([
   ['Reading tmrw 8pm 30m','20:00',30,'tomorrow'],
   ['Plan lunch tomorrow at noon for 45 minutes','12:00',45,'tomorrow'],
   ['Stretch day after tomorrow 06:15 for 15m','06:15',15,'day after tomorrow'],
   ['Add journaling today at midnight','00:00',30,'today'],
 ])('previews "%s"', (message,exactTime,duration,day)=>{
   expect(readQuickAdd(String(message))).toMatchObject({exactTime,duration,day});
 });
 it.each(['Move Reading tomorrow 8pm','Reading tomorrow 8pm unless I work','Yoga tomorrow at 8','Plan yoga tomorrow 8pm every Friday'])('does not reinterpret "%s" as a one-time booking',message=>{
   expect(readQuickAdd(message)).toBeUndefined();
 });
 it.each(['!10m','alert 10 min','remind me 10m before'])('understands the selected quest reminder "%s"',message=>{
   expect(readAgendaRequest(message)).toEqual({kind:'remind',minutes:10});
 });
});

it('finds a full window across a day of back-to-back and one-minute conflicts', async()=>{
  const {findOpenTime}=await import('./agendaOpenTime');
  const date='2032-03-12', timezone='America/Los_Angeles';
  const minutes=(time:string)=>Number(time.slice(0,2))*60+Number(time.slice(3,5));
  const clock=(n:number)=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
  const blocks=[[480,510],[510,545],[574,575],[600,650],[740,751],[790,811],[1320,1330]];
  const tasks=blocks.map(([start,end],i)=>({id:String(i),task_text:'Booking',task_date:date,scheduled_time:clock(start),estimated_duration:end-start}));
  for(const duration of [10,15,20,30,45,60]) {
    for(const start of [480,508,510,545,550,574,575,580,640,655,729,750,1310]) {
      const result=findOpenTime({activity:'reading',date,duration}, {incomplete:false,tasks,events:[]}, timezone,clock(start));
      const clear=(t:number)=>t+duration<=1320 && blocks.every(([a,b])=>t>=b||t+duration<=a);
      let expected=start;
      if(!clear(expected)){
        expected=Math.ceil((start+1)/5)*5;
        while(expected<1320 && !clear(expected))expected+=5;
      }
      expect(result ? minutes(result.time) : undefined).toBe(clear(expected) ? expected : undefined);
    }
  }
});

describe('checking a different clock for the proposed activity',()=>{
 it.each([
   ['Does three work instead?', '3'],
   ['Would 3:15 fit for Yoga?', '3:15'],
   ['Is noon available for it?', '12 pm'],
   ['Could we do four instead?', '4'],
   ['Can we try yoga at midnight?', '12 am'],
   ['Would 3 work for Pottery?', undefined],
   ['Does 2 work if pickup runs late?', undefined],
 ])('understands the full follow-up "%s"',(message,clock)=>{
   expect(readOfferClock(message,'Yoga')).toBe(clock);
 });
});
