// Charts whose marks are observations, not comparable series, own their geometry.
// Each package supplies plain tooltip lines. Escape source labels in one place.
function itemChart(make) {
  function build(ctx) {
    const {c,e,unit}=ctx;
    const field=key=>column(c,e[key]);
    const labels=e.category?field('category'):[];
    const vectors=(e.series||[]).map(s=>column(c,s.field));
    const amount=v=>reading(v)+(v==null?'':unit);
    const {detail,readAxis,...option}=make({...ctx,field,labels,vectors,amount,values:vectors[0]});
    return {
      animation:false,color:palette,...option,
      tooltip:{...paperTooltip(),trigger:readAxis?'axis':'item',triggerOn:'mousemove|click',
        ...(readAxis?{axisPointer:{axis:readAxis,type:'shadow'}}:{}),
        formatter:params=>{
          const p=Array.isArray(params)?params[0]:params;
          return p?detail(p.dataIndex,p).map(esc).join('<br>'):'';
        }}
    };
  }
  build.item=true;
  return build;
}
