/** Normalize a local picker image before any upload; native iOS converts HEIC to JPEG. */
export async function prepareStoryPhoto(file: Blob): Promise<File> {
 if (file.size > 30 * 1024 * 1024) throw new Error('Choose a photo under 30 MB.');
 const url=URL.createObjectURL(file);
 try {
  const image=new Image(); image.src=url;
  await image.decode().catch(()=>{throw new Error('This photo could not be opened. Try another photo or export it as JPEG.');});
  const scale=Math.min(1,1600/Math.max(image.naturalWidth,image.naturalHeight));
  const canvas=document.createElement('canvas'); canvas.width=Math.max(1,Math.round(image.naturalWidth*scale)); canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
  const context=canvas.getContext('2d'); if(!context)throw new Error('Photo processing is unavailable. Please try again.');
  context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(image,0,0,canvas.width,canvas.height);
  const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(new Error('Could not prepare this photo.')),'image/jpeg',.9));
  return new File([blob],'story-photo.jpg',{type:'image/jpeg'});
 } finally {URL.revokeObjectURL(url);}
}
