import {describe,expect,it} from 'vitest';
import {readAgendaRequest,agendaClock,displayAgendaTime} from './agendaScheduleRequest';
describe('Agenda conversation',()=>{
 it('distinguishes checking from moving and carries evening context',()=>{
  expect(readAgendaRequest('Does 8 work for Reading?')).toEqual({kind:'fit',clock:'8'});
  expect(readAgendaRequest('Would moving Reading to 9 work?').kind).toBe('fit');
  expect(readAgendaRequest('Move it to 9.')).toEqual({kind:'move',clock:'9'});
  expect(agendaClock('9','20:15')).toBe('21:00');
  expect(displayAgendaTime('21:00',-10)).toBe('8:50 PM');
  expect(readAgendaRequest('Add a reminder 10 minutes before')).toEqual({kind:'remind',minutes:10});
  expect(readAgendaRequest('Undo the move')).toEqual({kind:'undo'});
 });
 it('does not execute negated or compound updates',()=>{
  for(const message of ["Don't move it to 9","Move it to 9 and cancel lunch","Move Reading to 9 tomorrow","Move it to 9 or 10","Maybe add a reminder 10 minutes before"])expect(readAgendaRequest(message).kind).toBe('help');
 });
});

it.each(['How can I make my schedule work with 2 kids?', 'I work 9 hours a day', 'I have 3 free days a week', 'I like to work out 4 times a week'])('keeps everyday speech in conversation: %s',message=>{
 expect(readAgendaRequest(message)).toEqual({kind:'help'});
});

it.each(['Does 2 work if pickup ends early?', 'Would 8 fit unless class runs late?', 'Move it to 9 today', 'Move it to 9 instead of canceling'])('does not drop a qualification from "%s"',message=>{
 expect(readAgendaRequest(message).kind).toBe('help');
});
