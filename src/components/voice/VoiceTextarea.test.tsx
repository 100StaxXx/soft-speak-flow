import {useState} from 'react';
import {act,fireEvent,render,screen} from '@testing-library/react';
import {beforeEach,expect,it,vi} from 'vitest';
import {VoiceTextarea,useVoiceForm} from './VoiceTextarea';
import type {VoiceCaptureEvent} from '@/services/voiceCapture';
const mocks=vi.hoisted(()=>({supported:true,captures:[] as {emit:(event:VoiceCaptureEvent)=>void;stop:ReturnType<typeof vi.fn>;cancel:ReturnType<typeof vi.fn>}[]}));
vi.mock('@/services/voiceCapture',()=>({supportsVoiceCapture:()=>mocks.supported,createVoiceCapture:(_language:string,emit:(event:VoiceCaptureEvent)=>void)=>{const capture={emit,stop:vi.fn(),cancel:vi.fn()};mocks.captures.push(capture);return capture;}}));
function Form({disabled=false}:{disabled?:boolean}){
 const {isDictating,onVoiceActivity}=useVoiceForm();const [first,setFirst]=useState('My focus:'),[second,setSecond]=useState('');
 return <><VoiceTextarea aria-label="Focus" speechLabel="focus" value={first} onValueChange={setFirst} maxLength={40} disabled={disabled} onVoiceActivity={onVoiceActivity}/><VoiceTextarea aria-label="Reflection" speechLabel="reflection" value={second} onValueChange={setSecond} onVoiceActivity={onVoiceActivity}/><button disabled={isDictating}>Save</button></>;
}
const emit=(event:VoiceCaptureEvent,index=0)=>act(()=>mocks.captures[index].emit(event));
beforeEach(()=>{mocks.supported=true;mocks.captures=[];});
it('keeps typed text, waits for final words, and leaves the result editable without submitting',()=>{
 render(<Form/>);fireEvent.click(screen.getByRole('button',{name:'Dictate focus'}));emit({type:'started'});emit({type:'transcript',text:'Read'});
 expect(screen.getByRole('button',{name:'Save'})).toBeDisabled();
 fireEvent.click(screen.getByRole('button',{name:'Stop recording'}));
 expect(screen.getByRole('button',{name:'Save'})).toBeDisabled();
 emit({type:'transcript',text:'Read for twenty minutes'});emit({type:'ended'});
 expect(screen.getByRole('textbox',{name:'Focus'})).toHaveValue('My focus: Read for twenty minutes');expect(screen.getByRole('button',{name:'Save'})).toBeEnabled();
 fireEvent.change(screen.getByRole('textbox',{name:'Focus'}),{target:{value:'My corrected focus'}});
 expect(screen.getByRole('textbox',{name:'Focus'})).toHaveValue('My corrected focus');
});
it('discards cancelled words and cancels capture when a field is disabled or closes',()=>{
 const {rerender,unmount}=render(<Form/>);fireEvent.click(screen.getByRole('button',{name:'Dictate focus'}));emit({type:'started'});emit({type:'transcript',text:'Discard'});
 fireEvent.click(screen.getByRole('button',{name:'Cancel'}));emit({type:'ended'});
 expect(screen.getByRole('textbox',{name:'Focus'})).toHaveValue('My focus:');
 fireEvent.click(screen.getByRole('button',{name:'Dictate focus'}));emit({type:'started'},1);rerender(<Form disabled/>);emit({type:'transcript',text:'late'},1);emit({type:'ended'},1);
 expect(screen.getByRole('textbox',{name:'Focus'})).toHaveValue('My focus:');expect(mocks.captures[1].cancel).toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'Dictate reflection'}));emit({type:'started'},2);unmount();expect(mocks.captures[2].cancel).toHaveBeenCalled();
});
it('switches microphone ownership without mixing fields or enabling Save during recording',()=>{
 render(<Form/>);fireEvent.click(screen.getByRole('button',{name:'Dictate focus'}));emit({type:'started'});emit({type:'transcript',text:'Read'});
 fireEvent.click(screen.getByRole('button',{name:'Dictate reflection'}));emit({type:'started'},1);emit({type:'transcript',text:'A good day'},1);
 expect(screen.getByRole('textbox',{name:'Focus'})).toHaveValue('My focus: Read');expect(screen.getByRole('button',{name:'Save'})).toBeDisabled();
 emit({type:'ended'},1);expect(screen.getByRole('textbox',{name:'Reflection'})).toHaveValue('A good day');expect(screen.getByRole('button',{name:'Save'})).toBeEnabled();
});
it('enforces length limits for typed and spoken input and hides microphone on unsupported devices',()=>{
 const {rerender}=render(<Form/>);fireEvent.change(screen.getByRole('textbox',{name:'Focus'}),{target:{value:'a'.repeat(50)}});expect(screen.getByRole('textbox',{name:'Focus'})).toHaveValue('a'.repeat(40));
 fireEvent.click(screen.getByRole('button',{name:'Dictate focus'}));emit({type:'started'});emit({type:'transcript',text:'extra'});emit({type:'ended'});
 expect(screen.getByRole('alert')).toHaveTextContent('40-character limit');expect(screen.getByRole('textbox',{name:'Focus'})).toHaveValue('a'.repeat(40));
 mocks.supported=false;rerender(<Form/>);expect(screen.queryByRole('button',{name:'Dictate focus'})).not.toBeInTheDocument();
});
