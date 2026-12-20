// Build nodes from the ordered key columns, never from a delimiter-joined label.
// One row represents one full path. Only leaves carry a source row index.
function hierarchy(c){
  const indices=c.encoding.path.map(key=>c.dataset.dimensions.indexOf(key));
  const nodes=new Map(),roots=[];
  c.dataset.source.forEach((row,rowIndex)=>{
    let siblings=roots;
    const path=[];
    for(const index of indices){
      const name=row[index];
      path.push(name);
      const id=JSON.stringify(path);
      if(!nodes.has(id)){
        const node={id,name,path:[...path]};
        if(path.length===indices.length) node.rowIndex=rowIndex;
        else node.children=[];
        nodes.set(id,node);
        siblings.push(node);
      }
      siblings=nodes.get(id).children;
    }
  });
  return roots;
}
