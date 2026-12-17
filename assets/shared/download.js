function downloadFile(title,extension,blob){
  const url=URL.createObjectURL(blob);
  const link=document.createElement('a');
  link.download=title.replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').slice(0,100)+'.'+extension;
  link.href=url;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
