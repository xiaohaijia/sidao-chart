// Serialize the live SVG through the DOM so CSS font quotes and report text
// are escaped as XML attributes and text, including in standalone viewers.
function downloadSvg(stage,title,background){
  const svg=stage.querySelector('svg').cloneNode(true);
  svg.setAttribute('xmlns','http://www.w3.org/2000/svg');
  svg.setAttribute('viewBox','0 0 '+svg.getAttribute('width')+' '+svg.getAttribute('height'));
  svg.setAttribute('aria-label',title);
  svg.removeAttribute('style');
  svg.style.fontFamily=font;
  svg.style.fontVariantNumeric='tabular-nums';
  if(background){
    const bg=document.createElementNS(svg.namespaceURI,'rect');
    bg.setAttribute('width','100%');
    bg.setAttribute('height','100%');
    bg.setAttribute('fill',background);
    svg.prepend(bg);
  }
  const data=new XMLSerializer().serializeToString(svg);
  const url=URL.createObjectURL(new Blob([data],{type:'image/svg+xml;charset=utf-8'}));
  const link=document.createElement('a');
  link.download=title+'.svg';
  link.href=url;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
