import {act,cleanup,fireEvent,render,screen} from '@testing-library/react';
import {beforeEach,afterEach,describe,it,expect,vi} from 'vitest';
const mocks=vi.hoisted(()=>({save:vi.fn(),rows:[] as any[],muted:false,otherAudio:false,callback:null as null|((m:boolean)=>void),speak:vi.fn(),cancel:vi.fn()}));
vi.mock('@/hooks/useStoryReading',()=>({useStoryReading:()=>({data:mocks.rows,isLoading:false,save:mocks.save})}));
vi.mock('@/utils/globalAudio',()=>({globalAudio:{getMuted:()=>mocks.muted,subscribe:(cb:(m:boolean)=>void)=>{mocks.callback=cb;return()=>{mocks.callback=null;};}}}));
vi.mock('@/utils/iosAudio',()=>({iosAudioManager:{hasActiveAudio:()=>mocks.otherAudio}}));
import {StoryReader} from './StoryReader';
const props={sourceType:'story' as const,sourceId:'s',companionId:'c',userId:'u',title:'The quiet bridge',text:'Nova waited beneath the stars.'};
beforeEach(()=>{vi.useFakeTimers();vi.clearAllMocks();mocks.rows=[];mocks.muted=false;mocks.otherAudio=false;localStorage.clear();vi.stubGlobal('speechSynthesis',{speak:mocks.speak,cancel:mocks.cancel});vi.stubGlobal('SpeechSynthesisUtterance',class {constructor(public text:string){} rate=1;onend=null;onerror=null;});});
afterEach(()=>{cleanup();vi.useRealTimers();vi.unstubAllGlobals();});
const scroll=()=>{const el=screen.getByLabelText('The quiet bridge text');Object.defineProperties(el,{scrollHeight:{value:1000,configurable:true},clientHeight:{value:200,configurable:true},scrollTop:{value:400,writable:true,configurable:true}});fireEvent.scroll(el);return el;};
describe('StoryReader',()=>{
 it('shows prose immediately and saves larger text preference',()=>{render(<StoryReader {...props}/>);expect(screen.getByText(props.text)).toBeVisible();fireEvent.click(screen.getByRole('button',{name:'Larger text'}));expect(localStorage.getItem('cosmiq:story-text-size')).toBe('large');expect(screen.getByLabelText('The quiet bridge text')).toHaveClass('text-xl');});
 it('flushes the latest scroll when closed before the debounce',()=>{const {unmount}=render(<StoryReader {...props}/>);mocks.save.mockClear();scroll();expect(mocks.save).not.toHaveBeenCalled();unmount();expect(mocks.save).toHaveBeenLastCalledWith('story','s',0.5);});
 it('keeps completion explicit and does not overwrite it with a pending scroll',()=>{render(<StoryReader {...props}/>);scroll();fireEvent.click(screen.getByRole('button',{name:'Mark as read'}));act(()=>vi.advanceTimersByTime(600));expect(mocks.save).toHaveBeenLastCalledWith('story','s',1,true);});
 it('stops narration on an encounter handoff and when hidden',()=>{const {rerender}=render(<StoryReader {...props}/>);fireEvent.click(screen.getByRole('button',{name:'Listen'}));expect(mocks.speak).toHaveBeenCalledTimes(1);act(()=>window.dispatchEvent(new Event('cosmiq:stop-story-narration')));expect(mocks.cancel).toHaveBeenCalledTimes(1);fireEvent.click(screen.getByRole('button',{name:'Listen'}));rerender(<StoryReader {...props} isActive={false}/>);expect(mocks.cancel).toHaveBeenCalledTimes(2);});
 it('honors mute and detached audio without starting narration',()=>{render(<StoryReader {...props}/>);mocks.muted=true;fireEvent.click(screen.getByRole('button',{name:'Listen'}));expect(screen.getByText('Turn sound on to listen.')).toBeVisible();mocks.muted=false;mocks.otherAudio=true;fireEvent.click(screen.getByRole('button',{name:'Listen'}));expect(screen.getByText(/Pause other audio/)).toBeVisible();expect(mocks.speak).not.toHaveBeenCalled();});
 it('keeps reading available without browser narration',()=>{vi.stubGlobal('speechSynthesis',undefined);delete (window as any).speechSynthesis;render(<StoryReader {...props}/>);expect(screen.queryByRole('button',{name:'Listen'})).toBeNull();expect(screen.getByText(props.text)).toBeVisible();});
 it('resets the saved position when the account changes',()=>{const {rerender}=render(<StoryReader {...props}/>);mocks.save.mockClear();mocks.rows=[{source_type:'story',source_id:'s',position:0.3}];rerender(<StoryReader {...props} userId="other"/>);expect(mocks.save).toHaveBeenCalledWith('story','s',0.3);});
 it('stops narration if global mute is enabled mid chapter',()=>{render(<StoryReader {...props}/>);fireEvent.click(screen.getByRole('button',{name:'Listen'}));act(()=>mocks.callback?.(true));expect(mocks.cancel).toHaveBeenCalled();expect(screen.getByRole('button',{name:'Listen'})).toBeVisible();});
 it('ignores a late completion from narration that was already stopped',()=>{
  render(<StoryReader {...props}/>);fireEvent.click(screen.getByRole('button',{name:'Listen'}));const old=mocks.speak.mock.calls[0][0];
  fireEvent.click(screen.getByRole('button',{name:'Stop narration'}));fireEvent.click(screen.getByRole('button',{name:'Listen'}));
  act(()=>{old.onend();old.onerror();});expect(screen.getByRole('button',{name:'Stop narration'})).toBeVisible();expect(screen.queryByText(/Narration is unavailable/)).toBeNull();
 });

});
