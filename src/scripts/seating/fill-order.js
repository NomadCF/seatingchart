// Rank the physical desks once, before excluding fixed or occupied places.
// A locked second desk must not flip the alternating pattern in its row.
const FillOrder=(()=>{
  const options=[
    ['random','Random'],['front','Front to back'],
    ['back','Back to front'],['alternate','Every other seat']
  ];
  const normalize=value=>options.some(([key])=>key===value)?value:'random';
  const current=()=>normalize(activeClassRecord()?.fillOrder);
  const label=(value=current())=>options.find(([key])=>key===normalize(value))[1];
  function pattern(info,mode,frontSide){
    mode=normalize(mode);
    if(mode==='random')return {ranks:[],firstCount:0};
    const horizontal=frontSide==='left'||frontSide==='right';
    const depth=s=>s.freeform&&horizontal?s.ruleX:s.ruleY;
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
    for(const row of rows){
      row.sort((a,b)=>info[a].sideRatio-info[b].sideRatio);
      row.forEach((i,col)=>(mode==='alternate'&&col%2?remaining:first).push(i));
    }
    const result=[];
    first.concat(remaining).forEach((i,rank)=>result[i]=rank);
    return {ranks:result,firstCount:first.length};
  }
  function ranks(info,mode=current(),frontSide=state.freeformLayout?.canvas?.frontSide){
    return pattern(info,mode,frontSide).ranks;
  }
  function exceptions(room,mode=current()){
    const result={gaps:0,overflow:0};
    if(normalize(mode)==='random')return result;
    const info=protect(ClassroomEngine.rules(room));
    const order=pattern(info,mode,room.canvas?.frontSide);
    const occupied=info.map((s,i)=>s.assignedStudentId?order.ranks[i]:-1);
    if(mode==='alternate')result.overflow=occupied.filter(rank=>rank>=order.firstCount).length;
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
  return {options,normalize,current,label,ranks,exceptions,heldIds,protect};
})();
