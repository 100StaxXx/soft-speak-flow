import {fireEvent,render,screen,act,cleanup,waitFor} from '@testing-library/react';
import {beforeEach,afterEach,it,expect,vi} from 'vitest';
import {setGlobalMute} from '@/utils/globalAudio';
import {OnboardingCinematic} from './OnboardingCinematic';
const state=vi.hoisted(()=>({reduced:false}));
vi.mock('framer-motion',async importOriginal=>({...await importOriginal<typeof import('framer-motion')>(),useReducedMotion:()=>state.reduced}));
beforeEach(()=>{state.reduced=false;localStorage.clear();setGlobalMute(false);});
afterEach(()=>{cleanup();vi.useRealTimers();vi.restoreAllMocks();});
it('completes only once if a skip races the video ending',()=>{
 const done=vi.fn();const {container}=render(<OnboardingCinematic scene="awakening" onComplete={done} onceKey="intro:a"/>);
 fireEvent.click(screen.getByText('Skip intro'));fireEvent.ended(container.querySelector('video')!);
 expect(done).toHaveBeenCalledTimes(1);expect(localStorage.getItem('intro:a')).toBe('seen');
});
it('remembers a seen scene without skipping a different account',()=>{
 localStorage.setItem('intro:a','seen');const done=vi.fn();const {unmount}=render(<OnboardingCinematic scene="invitation" onComplete={done} onceKey="intro:a"/>);
 expect(done).toHaveBeenCalledTimes(1);unmount();done.mockClear();render(<OnboardingCinematic scene="invitation" onComplete={done} onceKey="intro:b"/>);expect(done).not.toHaveBeenCalled();
});
it('uses a still and explicit continue for reduced motion',()=>{
 state.reduced=true;const done=vi.fn();const {container}=render(<OnboardingCinematic scene="awakening" onComplete={done}/>);
 expect(container.querySelector('video')).toBeNull();fireEvent.click(screen.getByText('Continue'));expect(done).toHaveBeenCalledOnce();
});
it('keeps a way forward on media failure or blocked playback',()=>{
 vi.useFakeTimers();const done=vi.fn();const {container,unmount}=render(<OnboardingCinematic scene="awakening" onComplete={done}/>);
 fireEvent.error(container.querySelector('video')!);expect(screen.getByText('Continue')).toBeInTheDocument();unmount();
 render(<OnboardingCinematic scene="invitation" onComplete={done}/>);act(()=>vi.advanceTimersByTime(20000));expect(screen.getByText('Continue')).toBeInTheDocument();expect(done).not.toHaveBeenCalled();
});

it('keeps the invitation free of headings and visible text while playing',()=>{render(<OnboardingCinematic scene="invitation" onComplete={vi.fn()}/>);expect(screen.queryByRole('heading')).not.toBeInTheDocument();expect(screen.getByRole('button',{name:'Mute sound'})).toBeInTheDocument();expect(screen.queryByText('Skip intro')).not.toBeInTheDocument();});

it('starts audible and keeps an explicit mute across the two cinematics', () => {
 const {container,unmount}=render(<OnboardingCinematic scene="invitation" onComplete={vi.fn()}/>);
 expect(container.querySelector('video')!.muted).toBe(false);
 fireEvent.click(screen.getByRole('button',{name:'Mute sound'}));
 expect(container.querySelector('video')!.muted).toBe(true);
 unmount();
 const second=render(<OnboardingCinematic scene="awakening" onComplete={vi.fn()}/>);
 expect(second.container.querySelector('video')!.muted).toBe(true);
 expect(screen.getByRole('button',{name:'Turn sound on'})).toBeInTheDocument();
});
it('offers a tap to start when audible autoplay is blocked', async () => {
 const play=vi.spyOn(HTMLMediaElement.prototype,'play').mockRejectedValueOnce(new DOMException('Tap required','NotAllowedError')).mockResolvedValue(undefined);
 const done=vi.fn();const {container}=render(<OnboardingCinematic scene="invitation" onComplete={done}/>);
 fireEvent.click(await screen.findByRole('button',{name:'Play intro with sound'}));
 expect(play).toHaveBeenCalledTimes(2);
 fireEvent.playing(container.querySelector('video')!);
 expect(screen.getByRole('button',{name:'Mute sound'})).toBeInTheDocument();
 expect(container.querySelector('video')!.muted).toBe(false);
 expect(done).not.toHaveBeenCalled();
});
it('shows Continue when playback actually fails', async () => {
 vi.spyOn(HTMLMediaElement.prototype,'play').mockRejectedValueOnce(new DOMException('Bad source','NotSupportedError'));
 render(<OnboardingCinematic scene="invitation" onComplete={vi.fn()}/>);
 await waitFor(()=>expect(screen.getByRole('button',{name:'Continue'})).toBeInTheDocument());
});

it('still offers Continue if a started cinematic stalls', () => {
 vi.useFakeTimers();const {container}=render(<OnboardingCinematic scene="invitation" onComplete={vi.fn()}/>);
 fireEvent.playing(container.querySelector('video')!);
 act(()=>vi.advanceTimersByTime(20000));
 expect(screen.getByRole('button',{name:'Continue'})).toBeInTheDocument();
});

it('stops cinematic audio when leaving the screen', () => {
 const pause=vi.spyOn(HTMLMediaElement.prototype,'pause');
 const {unmount}=render(<OnboardingCinematic scene="invitation" onComplete={vi.fn()}/>);
 unmount();expect(pause).toHaveBeenCalledOnce();
});

it('holds the outgoing frame over the arriving page during the exit fade', async () => {
 const {AnimatePresence}=await import('framer-motion');
 const done=vi.fn();
 const view=render(<><div /><AnimatePresence><OnboardingCinematic key="intro" scene="awakening" onComplete={done}/></AnimatePresence></>);
 const clip=view.container.querySelector('video')!;
 fireEvent.playing(clip);fireEvent.ended(clip);
 view.rerender(<><div>Welcome from your guide</div><AnimatePresence>{null}</AnimatePresence></>);
 expect(screen.getByText('Welcome from your guide')).toBeInTheDocument();
 expect(view.container.querySelector('video')).toBe(clip);
 expect(done).toHaveBeenCalledOnce();
 await waitFor(()=>expect(view.container.querySelector('video')).toBeNull(),{timeout:2000});
});
