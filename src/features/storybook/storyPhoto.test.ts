import {afterEach,it,expect,vi} from 'vitest';
import {prepareStoryPhoto} from './storyPhoto';
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();});
it('resizes a large photo locally and produces a supported JPEG before uploading',async()=>{
 const revoke=vi.fn();vi.stubGlobal('URL',{createObjectURL:()=> 'blob:test',revokeObjectURL:revoke});
 vi.stubGlobal('Image',class {naturalWidth=4000;naturalHeight=3000;src='';decode=async()=>{};});
 const draw=vi.fn(),canvas={width:0,height:0,getContext:()=>({fillStyle:'',fillRect:vi.fn(),drawImage:draw}),toBlob:(fn:(blob:Blob)=>void)=>fn(new Blob(['image'],{type:'image/jpeg'}))};
 vi.spyOn(document,'createElement').mockReturnValue(canvas as any);
 const photo=await prepareStoryPhoto(new Blob(['raw'],{type:'image/png'}));
 expect([canvas.width,canvas.height]).toEqual([1600,1200]);
 expect(photo.type).toBe('image/jpeg');expect(photo.name).toBe('story-photo.jpg');
 expect(draw).toHaveBeenCalled();expect(revoke).toHaveBeenCalledWith('blob:test');
});
it('reports an unreadable photo and releases the local preview URL',async()=>{
 const revoke=vi.fn();vi.stubGlobal('URL',{createObjectURL:()=> 'blob:test',revokeObjectURL:revoke});
 vi.stubGlobal('Image',class {src='';decode=async()=>{throw new Error('decode');};});
 await expect(prepareStoryPhoto(new Blob(['broken']))).rejects.toThrow('Try another photo or export it as JPEG');
 expect(revoke).toHaveBeenCalledWith('blob:test');
});
it('rejects oversized photos before decoding',async()=>{
 await expect(prepareStoryPhoto({size:31*1024*1024} as Blob)).rejects.toThrow('under 30 MB');
});
