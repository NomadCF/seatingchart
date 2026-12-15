// Minimum-cost assignment with rectangular tables and forbidden places.
// Each augmenting path can rehome any number of occupants, including cycles
// in a completely full room. A missing edge is never a valid placement.
const SeatOptimizer=(()=>{
  function assign(cost,width,excluded,forced){
    const n=cost.length;
    const rowPrice=Array(n+1).fill(0n),colPrice=Array(width+1).fill(0n);
    const owner=new Int32Array(width+1),via=new Int32Array(width+1);
    for(let row=1;row<=n;row++){
      const best=Array(width+1).fill(null),seen=new Uint8Array(width+1);
      owner[0]=row;
      let col=0;
      do{
        seen[col]=1;
        const r=owner[col],values=cost[r-1],only=forced.get(r-1);
        let step=null,next=0;
        for(let j=1;j<=width;j++)if(!seen[j]){
          const v=values[j-1];
          if(v!=null&&(only===undefined||only===j-1)&&!excluded.has((r-1)*width+j-1)){
            const price=v-rowPrice[r]-colPrice[j];
            if(best[j]===null||price<best[j]){best[j]=price;via[j]=col;}
          }
          if(best[j]!==null&&(step===null||best[j]<step||best[j]===step&&!owner[j]&&owner[next])){
            step=best[j];next=j;
          }
        }
        if(step===null)return null;
        for(let j=0;j<=width;j++){
          if(seen[j]){rowPrice[owner[j]]+=step;colPrice[j]-=step;}
          else if(best[j]!==null)best[j]-=step;
        }
        col=next;
      }while(owner[col]);
      do{const old=via[col];owner[col]=owner[old];col=old;}while(col);
    }
    const answer=new Int32Array(n);
    for(let j=1;j<=width;j++)if(owner[j])answer[owner[j]-1]=j-1;
    return answer;
  }

  // A gap is a real intervening desk, not an estimate based on a room row.
  function between(a,b,seats){
    if(!a||!b||a===b)return null;
    const dx=b.ruleX-a.ruleX,dy=b.ruleY-a.ruleY,length=Math.hypot(dx,dy);
    if(!length)return null;
    let middle=null;
    for(const s of seats){
      if(s===a||s===b)continue;
      const x=s.ruleX-a.ruleX,y=s.ruleY-a.ruleY,t=(x*dx+y*dy)/(length*length);
      if(t<=0||t>=1||Math.abs(x*dy-y*dx)/length>.38)continue;
      if(middle)return null;
      middle=s;
    }
    return middle;
  }
  function solve({roster,info,updates,requirements,original,separate,order,held}){
    const P=NeedPriority,people=new Map(roster.map(s=>[s.id,s]));
    const fixed=d=>d.manual||held.has(d.id)||d.assignedStudentId&&!people.has(d.assignedStudentId);
    const focus=[...updates.keys()].filter(id=>people.has(id));
    const teacherFocus=focus.find(id=>requirements.get(id).nearTeacher);
    const cohort=teacherFocus?roster.filter(s=>requirements.get(s.id).nearTeacher&&
      (original.has(s.id)||updates.has(s.id))).map(s=>s.id):[];
    const related=new Set([...focus,...cohort]);
    const active=roster.filter(s=>original.has(s.id)?!fixed(original.get(s.id)):updates.has(s.id));
    // Bound repeated interactive searches in very large halls. The remaining
    // occupants keep their places and still participate in the rule checks.
    const priority=s=>updates.has(s.id)?0:related.has(s.id)?1:2;
    const rows=active.sort((a,b)=>priority(a)-priority(b)).slice(0,96);
    const index=new Map(rows.map((s,i)=>[s.id,i]));
    const places=info.filter(d=>!fixed(d)&&(!d.assignedStudentId||index.has(d.assignedStudentId)));
    const columns=new Map(places.map((d,j)=>[d.id,j]));
    const waiting=rows.filter(s=>!original.has(s.id));
    const width=places.length+waiting.length;
    const groups=new Map(roster.map(s=>[s.id,state.groups.filter(g=>g.studentIds.includes(s.id))]));
    const fits=(id,d)=>ClassroomEngine.eligible(people.get(id),d,requirements.get(id),groups.get(id));
    const missed=(id,d,at)=>P.misses(people.get(id),d,{requirements:requirements.get(id),seatsByStudent:at,separate});
    const assessments=new Map();
    function assess(at){
      const bySeat=new Map([...at].map(([id,d])=>[d.id,id]));
      const seats=info.map(d=>({...d,assignedStudentId:bySeat.get(d.id)||null}));
      const issues=evaluateCurrentRuleViolations({students:roster,seats,includeUnseated:false,ruleOverrides:[]});
      const hard=issues.filter(f=>f.severity==='bad');
      const moves=[],misses=[],byId=new Map();
      let teacherCost=0,unseated=0,reservations=0;
      for(const {id} of roster){
        const d=at.get(id);
        if(d!==original.get(id))moves.push(id);
        if(!d&&!original.has(id)&&!updates.has(id))continue;
        if(!d)unseated++;
        if(d&&d.anchorGroupIds.length&&!groups.get(id).some(g=>d.anchorGroupIds.includes(g.id)))reservations++;
        const needs=missed(id,d,at);
        byId.set(id,needs);misses.push(...needs);
        teacherCost+=P.teacherCost(requirements.get(id),d);
      }
      return {at,hard,moves,byId,misses,teacherCost,unseated,
        violations:hard.length+reservations,warnings:issues.filter(f=>f.severity==='warn'&&f.category==='group').length};
    }
    const baseline=assess(original);
    const prior=new Set(baseline.hard.map(f=>f.id));
    const compareNeeds=(a,b)=>a.violations-b.violations||a.unseated-b.unseated||P.compare(a.misses,b.misses,order);
    const compare=(a,b)=>compareNeeds(a,b)||a.teacherCost-b.teacherCost||a.warnings-b.warnings||a.moves.length-b.moves.length;
    const output={baseline,choices:[],cohort,limited:active.length>rows.length,obstacle:''};
    if(!focus.length||!width||!rows.length||!SharedDriveCollaborationV64.currentUserCanEdit('seating'))return output;
    if(!focus.some(id=>index.has(id))&&cohort.length<2)return output;

    // Mixed radix keeps a single higher preference worth more than every
    // lower one combined. BigInt avoids losing the last few tie breakers.
    const maxDistance=Math.max(0,...places.map(d=>P.teacherCost({nearTeacher:true},d)));
    const distanceBase=BigInt(maxDistance*rows.length+1);
    const moveBase=BigInt(rows.length+1);
    const weights=new Map();
    let weight=distanceBase*moveBase;
    for(const key of [...order].reverse()){
      weights.set(key,weight);
      weight*=BigInt(1+rows.length*(key==='preferredStudentIds'?Math.max(1,roster.length):1));
    }
    const waitCost=weight,invalidCost=weight*moveBase;
    function matrix(ref,compact=false){
      return rows.map(({id})=>{
        const before=original.get(id),r=requirements.get(id);
        function price(d){
          const eligible=d&&fits(id,d);
          if(d&&!eligible&&d!==before)return null;
          let v=!d?waitCost:eligible?0n:invalidCost;
          for(const key of missed(id,d,ref))v+=weights.get(key);
          const distance=BigInt(P.teacherCost(r,d)),move=d===before?0n:1n;
          return v+(compact?move*distanceBase+distance:distance*moveBase+move);
        }
        const row=places.map(price);
        if(!before)row[places.length+waiting.indexOf(people.get(id))]=price(null);
        return row;
      });
    }
    const costs=matrix(original);
    const allowed=new Map();
    const tries=rows.length>60||width>150?8:32;
    let remaining=tries;
    function search(cost,force=new Map(),exclude=new Set(),budget=6){
      const pending=[exclude],seen=new Set();
      let best=null;
      while(pending.length&&budget-->0&&remaining>0){
        const bans=pending.shift();
        remaining--;
        const solution=assign(cost,width,bans,force);
        if(!solution)continue;
        const key=solution.join(',');
        let candidate=assessments.get(key);
        if(!candidate){
          const at=new Map(original);
          rows.forEach(({id},i)=>{
            const d=places[solution[i]];
            if(d)at.set(id,d);else at.delete(id);
          });
          candidate=assess(at);
          assessments.set(key,candidate);
        }
        const conflict=candidate.hard.find(f=>!prior.has(f.id)||f.studentIds.some(id=>candidate.moves.includes(id)));
        const unresolved=conflict||candidate.hard.find(f=>f.studentIds.some(id=>related.has(id)));
        if(unresolved){
          output.obstacle=unresolved.message;
          // A conflicting pair must change at least one endpoint. Explore
          // both ways out instead of permanently pinning either student.
          for(const id of unresolved.studentIds){
            const i=index.get(id);
            if(i===undefined||force.has(i))continue;
            const edge=i*width+solution[i],branch=new Set(bans).add(edge);
            const signature=Array.from(branch).sort((a,b)=>a-b).join(',');
            if(!seen.has(signature)){pending.push(branch);seen.add(signature);}
          }
        }
        if(conflict)continue;
        if(!best||compare(candidate,best)<0)best=candidate;
        if(candidate.moves.length&&compareNeeds(candidate,baseline)<=0){
          const helps=focus.some(id=>{
            const d=candidate.at.get(id),old=original.get(id);
            if(!d)return false;
            if(!old||!fits(id,old)&&fits(id,d))return true;
            if(baseline.hard.some(f=>f.studentIds.includes(id)&&!candidate.hard.some(g=>g.id===f.id)))return true;
            if(P.compare(candidate.byId.get(id),baseline.byId.get(id),order)<0)return true;
            return requirements.get(id).nearTeacher&&d.teacherDistance<old.teacherDistance;
          });
          const closer=cohort.length>1&&candidate.teacherCost<baseline.teacherCost&&cohort.some(id=>candidate.moves.includes(id));
          // A class already occupying the two closest places can still
          // compare layouts with a gap, without automatically moving anyone.
          const sameFit=teacherFocus&&candidate.moves.includes(teacherFocus)&&
            !candidate.violations&&!candidate.unseated&&candidate.at.get(teacherFocus)?.teacherDistance<=2.5&&
            compareNeeds(candidate,baseline)===0;
          if(helps||closer||sameFit)allowed.set(key,candidate);
        }
        if(!unresolved)break;
      }
      return best;
    }
    const first=search(costs,new Map(),new Set(),Math.ceil(tries/2))||baseline;
    if(first.moves.length&&remaining>0&&rows.some(s=>requirements.get(s.id).preferredStudentIds.length)){
      search(matrix(first.at),new Map(),new Set(),3);
    }
    // A second pass can retain more current seats for the same set of needs.
    if(first.moves.length>1&&remaining>0)search(matrix(original,true),new Map(),new Set(),3);
    if(cohort.length>1&&remaining>0){
      const pair=[teacherFocus,cohort.find(id=>id!==teacherFocus&&separate.get(teacherFocus)?.has(id))||
        cohort.find(id=>id!==teacherFocus)];
      const nearest=id=>index.has(id)?places.filter(d=>d.teacherDistance<999&&fits(id,d))
        .sort((a,b)=>a.teacherDistance-b.teacherDistance).slice(0,12):[original.get(id)].filter(Boolean);
      const gaps=[];
      for(const a of nearest(pair[0]))for(const b of nearest(pair[1])){
        if(!between(a,b,info)||separate.get(pair[0])?.get(pair[1])>ruleSeatDistance(a,b))continue;
        const force=new Map();
        if(index.has(pair[0]))force.set(index.get(pair[0]),columns.get(a.id));
        if(index.has(pair[1]))force.set(index.get(pair[1]),columns.get(b.id));
        gaps.push({force,cost:a.teacherDistance**2+b.teacherDistance**2});
      }
      for(const g of gaps.sort((a,b)=>a.cost-b.cost).slice(0,4))if(remaining)search(costs,g.force,new Set(),2);
    }
    // Generate alternatives by asking for a different assignment for the
    // edited student. A blocked occupied place can require an entire cycle.
    const target=focus.find(id=>index.has(id));
    if(target){
      const i=index.get(target),bans=new Set();
      let at=first.at;
      for(let turn=0;turn<4&&remaining;turn++){
        const d=at.get(target);
        if(!d)break;
        bans.add(i*width+columns.get(d.id));
        const option=search(costs,new Map(),bans,4);
        if(!option)break;
        at=option.at;
      }
    }
    const ranked=[...allowed.values()].sort(compare);
    if(!ranked.length)return output;
    const best=compare(ranked[0],baseline)<0?ranked[0]:baseline;
    // Never present a way around a requirement or a higher ranked preference.
    const options=ranked.filter(c=>compareNeeds(c,best)===0&&
      (best!==baseline||c.teacherCost>=baseline.teacherCost&&c.moves.some(id=>related.has(id))));
    if(!options.length)return output;
    const gap=options.find(c=>teacherFocus&&cohort.some(id=>between(c.at.get(teacherFocus),c.at.get(id),info)));
    const stable=options.reduce((a,b)=>b.moves.length<a.moves.length?b:a);
    output.choices=[...new Set([best,gap,stable,...options].filter(Boolean))].slice(0,3);
    return output;
  }
  return {solve,between};
})();
