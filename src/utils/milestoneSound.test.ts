import { afterEach, beforeEach, expect, it, vi } from 'vitest';
const state = vi.hoisted(() => ({ muted:false, recording:false, listeners:new Set<() => void>(), context:null as unknown as AudioContext }));
vi.mock('./globalAudio',()=>({globalAudio:{ getMuted:()=>state.muted, subscribe:(fn:()=>void)=>{state.listeners.add(fn);return()=>state.listeners.delete(fn);} }}));
vi.mock('./iosAudio',()=>({getSharedAudioContext:()=>state.context,resumeAudioContext:vi.fn().mockResolvedValue(true)}));
vi.mock('@/services/voiceCaptureActivity',()=>({isVoiceCaptureActive:()=>state.recording,VOICE_CAPTURE_ACTIVITY:'test-recording'}));
const source = () => ({ connect:vi.fn(),disconnect:vi.fn(),start:vi.fn(),stop:vi.fn(),onended:null });
const flush = async () => { await new Promise(resolve=>setTimeout(resolve,0)); };
beforeEach(()=>{
 vi.resetModules(); localStorage.clear(); state.muted=false; state.recording=false; state.listeners.clear();
 state.context={state:'running',destination:{},decodeAudioData:vi.fn().mockResolvedValue({}),createGain:vi.fn(()=>({gain:{value:0},connect:vi.fn(),disconnect:vi.fn()})),createBufferSource:vi.fn(source)} as unknown as AudioContext;
 vi.stubGlobal('fetch',vi.fn().mockResolvedValue({ok:true,arrayBuffer:async()=>new ArrayBuffer(8)}));
});
afterEach(()=>{vi.unstubAllGlobals();});
it('plays bundled audio at the saved effects volume and releases nodes on close',async()=>{
 localStorage.setItem('sound_volume','0.4');
 const {playMilestoneSound}=await import('./milestoneSound');const stop=playMilestoneSound();await flush();
 expect(fetch).toHaveBeenCalledWith('/sounds/milestone-rise.mp3');
 const node=vi.mocked(state.context.createBufferSource).mock.results[0].value;
 expect(node.start).toHaveBeenCalledOnce();
 expect(vi.mocked(state.context.createGain).mock.results[0].value.gain.value).toBeCloseTo(.3);
 stop();expect(node.stop).toHaveBeenCalledOnce();expect(state.listeners.size).toBe(0);
});
it('never plays a late download after dismissal',async()=>{
 let resolve!: (value:unknown)=>void;
 vi.mocked(fetch).mockReturnValue(new Promise(r=>{resolve=r;}) as Promise<Response>);
 const {playMilestoneSound}=await import('./milestoneSound');const stop=playMilestoneSound();stop();
 resolve({ok:true,arrayBuffer:async()=>new ArrayBuffer(8)});await flush();
 expect(state.context.createBufferSource).not.toHaveBeenCalled();expect(state.listeners.size).toBe(0);
});
it('honors mute, recording and zero effects volume',async()=>{
 const {playMilestoneSound}=await import('./milestoneSound');
 state.muted=true;playMilestoneSound();state.muted=false;
 state.recording=true;playMilestoneSound();state.recording=false;
 localStorage.setItem('sound_muted','true');playMilestoneSound();localStorage.removeItem('sound_muted');
 localStorage.setItem('sound_volume','0');playMilestoneSound();await flush();
 expect(state.context.createBufferSource).not.toHaveBeenCalled();expect(state.listeners.size).toBe(0);
});
it('stops when global mute or voice capture starts',async()=>{
 const {playMilestoneSound}=await import('./milestoneSound');playMilestoneSound();await flush();
 const node=vi.mocked(state.context.createBufferSource).mock.results[0].value;
 state.muted=true;state.listeners.forEach(fn=>fn());expect(node.stop).toHaveBeenCalledOnce();
 state.muted=false;playMilestoneSound();await flush();
 const second=vi.mocked(state.context.createBufferSource).mock.results[1].value;
 state.recording=true;window.dispatchEvent(new Event('test-recording'));expect(second.stop).toHaveBeenCalledOnce();
});
it('failed audio download does not block the celebration and can recover next time',async()=>{
 vi.mocked(fetch).mockRejectedValueOnce(new Error('offline'));
 const {playMilestoneSound}=await import('./milestoneSound');playMilestoneSound();await flush();
 expect(state.listeners.size).toBe(0);expect(state.context.createBufferSource).not.toHaveBeenCalled();
 const stop=playMilestoneSound();await flush();expect(state.context.createBufferSource).toHaveBeenCalledOnce();stop();
});
