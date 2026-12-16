// Rank the physical desks once, before excluding fixed or occupied places.
// A locked second desk must not flip the alternating pattern in its row.
const FillOrder=(()=>{
  const options=[
    ['random','Random'],['front','Front to back'],
    ['back','Back to front'],['alternate','Every other seat'],['zigzag','Zigzag']
  ];
  const normalize=value=>options.some(([key])=>key===value)?value:'random';
  const current=()=>normalize(activeClassRecord()?.fillOrder);
  const label=(value=current())=>options.find(([key])=>key===normalize(value))[1];
  const spaced=(mode=current())=>mode==='alternate'||mode==='zigzag';
  function pattern(info,mode=current(),frontSide=state.freeformLayout?.canvas?.frontSide){
    mode=normalize(mode);
    if(mode==='random')return {ranks:[],firstCount:0};
    const horizontal=frontSide==='left'||frontSide==='right';
    const depth=s=>s.freeform&&horizontal?s.ruleX:(s.ruleY??s.row);
    const direction=mode==='back'?-1:1;
    const ordered=info.map((_,i)=>i).sort((a,b)=>direction*(info[a].frontRatio-info[b].frontRatio));
    // Allow for hand-aligned rows. Measure from the first desk so a long
    // staircase of slightly offset desks cannot merge into a single row.
    const rows=[];
    for(const i of ordered){
      const row=rows.at(-1);
      if(!row||Math.abs(depth(info[i])-depth(info[row[0]]))>.4)rows.push([i]);
      else row.push(i);
    }
    const first=[],remaining=[];
    rows.forEach((row,rowIndex)=>{
      row.sort((a,b)=>info[a].sideRatio-info[b].sideRatio);
      const offset=mode==='zigzag'?rowIndex%2:0;
      row.forEach((i,col)=>(spaced(mode)&&col%2!==offset?remaining:first).push(i));
    });
    const result=[];
    first.concat(remaining).forEach((i,rank)=>result[i]=rank);
    return {ranks:result,firstCount:first.length};
  }
  function ranks(info,mode=current(),frontSide=state.freeformLayout?.canvas?.frontSide){
    return pattern(info,mode,frontSide).ranks;
  }
  // Capacity is calculated before removing locked seats and holes. The
  // generator, repair previews and interactive arrangement use the same mask.
  function allocation(info,mode=current(),frontSide=state.freeformLayout?.canvas?.frontSide,allowSkipped=false){
    const {ranks,firstCount}=pattern(info,mode,frontSide);
    return {fillRanks:ranks,fillLimit:spaced(mode)&&!allowSkipped?firstCount:info.length};
  }
  function skipped(info,mode=current(),frontSide=state.freeformLayout?.canvas?.frontSide){
    if(!spaced(mode))return new Set();
    const {fillRanks,fillLimit}=allocation(info,mode,frontSide);
    return new Set(info.filter((s,i)=>fillRanks[i]>=fillLimit).map(s=>s.id));
  }
  function exceptions(room,mode=current()){
    const result={gaps:0,overflow:0};
    if(normalize(mode)==='random')return result;
    const info=protect(ClassroomEngine.rules(room));
    const order=pattern(info,mode,room.canvas?.frontSide);
    const occupied=info.map((s,i)=>s.assignedStudentId?order.ranks[i]:-1);
    if(spaced(mode))result.overflow=occupied.filter(rank=>rank>=order.firstCount).length;
    else{
      const last=Math.max(...occupied);
      result.gaps=info.filter((s,i)=>!s.manual&&!s.assignedStudentId&&order.ranks[i]<last).length;
    }
    return result;
  }
  const heldIds=()=>new Set(ClassroomTeam.heldByOthers().map(h=>h.id));
  function protect(info){
    const held=heldIds();
    return held.size?info.map(s=>held.has(s.id)?{...s,manual:true}:s):info;
  }
  return {options,normalize,current,label,ranks,spaced,pattern,allocation,skipped,exceptions,heldIds,protect};
})();
