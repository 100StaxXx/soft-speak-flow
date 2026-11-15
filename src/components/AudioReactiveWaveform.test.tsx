import {render} from '@testing-library/react';
import {expect,it,vi} from 'vitest';
import {AudioReactiveWaveform} from './AudioReactiveWaveform';
it('draws the capture owner’s level without acquiring another microphone',()=>{
 const gum=vi.fn(); vi.stubGlobal('navigator',{mediaDevices:{getUserMedia:gum}});
 const {container,rerender}=render(<AudioReactiveWaveform isActive audioLevel={1}/>);
 expect(container.querySelectorAll('span')).toHaveLength(7);
 expect(container.querySelectorAll('span')[3]).toHaveStyle({height:'30px'});
 rerender(<AudioReactiveWaveform isActive={false} audioLevel={1}/>);
 expect(container.querySelectorAll('span')[3]).toHaveStyle({height:'4px'});
 expect(gum).not.toHaveBeenCalled(); vi.unstubAllGlobals();
});
