import { useRef } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { usePresentedVideoFrame } from './usePresentedVideoFrame';
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
function Player({src,fallback=false}:{src:string;fallback?:boolean}) {
 const ref=useRef<HTMLVideoElement>(null);
 const {presented:visible,attach}=usePresentedVideoFrame(ref,src,true,fallback);
 return <video ref={attach} src={src} data-testid="video" data-visible={visible}/>;
}
it('does not expose a loaded video until its compositor frame callback',()=>{
 render(<Player src="one.mp4"/>);
 const video=screen.getByTestId('video') as HTMLVideoElement;
 let callback!: VideoFrameRequestCallback;
 video.requestVideoFrameCallback=vi.fn(cb=>{callback=cb;return 7;});
 fireEvent.loadedData(video);fireEvent.playing(video);
 expect(video).toHaveAttribute('data-visible','false');
 expect(video.requestVideoFrameCallback).toHaveBeenCalledOnce();
 act(()=>callback(0,{} as VideoFrameCallbackMetadata));
 expect(video).toHaveAttribute('data-visible','true');
});
it('cancels stale frames after changing source or unmounting',()=>{
 const view=render(<Player src="one.mp4"/>);
 const video=screen.getByTestId('video') as HTMLVideoElement;
 let callback!: VideoFrameRequestCallback;
 video.requestVideoFrameCallback=vi.fn(cb=>{callback=cb;return 7;});
 video.cancelVideoFrameCallback=vi.fn();
 fireEvent.playing(video);
 const stale=callback;
 view.rerender(<Player src="two.mp4"/>);
 expect(video.cancelVideoFrameCallback).toHaveBeenCalledWith(7);
 act(()=>stale(0,{} as VideoFrameCallbackMetadata));
 expect(video).toHaveAttribute('data-visible','false');
 fireEvent.playing(video);view.unmount();
 expect(video.cancelVideoFrameCallback).toHaveBeenCalledTimes(2);
});

it.each([false, true])('only opts ambient loops into decoded-progress recovery (fallback=%s)', fallback => {
 const paints: FrameRequestCallback[] = [];
 vi.stubGlobal('requestAnimationFrame', vi.fn(cb => { paints.push(cb); return paints.length; }));
 vi.stubGlobal('cancelAnimationFrame', vi.fn());
 render(<Player src="ambient.mp4" fallback={fallback}/>);
 const video=screen.getByTestId('video') as HTMLVideoElement;
 video.requestVideoFrameCallback=vi.fn(()=>1); // WebKit never delivers this callback.
 Object.defineProperties(video, {readyState:{configurable:true,value:4},videoWidth:{configurable:true,value:960},paused:{configurable:true,value:false}});
 fireEvent.playing(video);
 fireEvent.timeUpdate(video); // A ready but stationary video must remain hidden.
 expect(video).toHaveAttribute('data-visible','false');
 expect(paints).toHaveLength(0);
 video.currentTime=.25; fireEvent.timeUpdate(video);
 act(()=> { while(paints.length) paints.shift()!(0); });
 expect(video).toHaveAttribute('data-visible',String(fallback));
});
it('does not expose a paused ambient movie even when time has advanced',()=>{
 render(<Player src="ambient.mp4" fallback/>);
 const video=screen.getByTestId('video') as HTMLVideoElement;
 Object.defineProperties(video,{readyState:{configurable:true,value:4},videoWidth:{configurable:true,value:960},paused:{configurable:true,value:true}});
 video.currentTime=.25;fireEvent.timeUpdate(video);
 expect(video).toHaveAttribute('data-visible','false');
});
