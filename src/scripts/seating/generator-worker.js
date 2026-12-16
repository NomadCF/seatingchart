  function generatorWorkerSource() {
    return `
          ${ruleSeatDistance}
          ${separationIndex}
          ${nearbyDesks}
          ${preferredPairs}
          ${missedSeatNeeds}
          ${compareMissedNeeds}
          ${teacherSeatCost}
          const NeedPriority={placementRanks:${NeedPriority.placementRanks}};
          ${ClassroomEngine.shuffled}
          const fits=${ClassroomEngine.eligible};
          ${ClassroomEngine.matchSeats}
          const hashSeed = value => { let h=2166136261>>>0; for(const ch of String(value)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);} return h>>>0; };
          const rngFor = value => { let a=hashSeed(value)||1; return () => { a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; };
          const dist=ruleSeatDistance;
          const ratio=(value,fallback)=>Number.isFinite(Number(value))?Math.max(0,Math.min(1,Number(value))):fallback;
          const pairs=items=>{const out=[];for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++)out.push([items[i],items[j]]);return out;};
          function solve(payload){
            const {students,groups,seats,priority,fillRanks=[],fillLimit=seats.length,labels,attempts,candidateCount,seed,mode,currentAssignments,excludedSignatures=[]}=payload;
            const studentById=new Map(students.map(s=>[String(s.id),s]));
            const seatByKey=new Map(seats.map(s=>[String(s.key),s]));
            const separate=separationIndex(students,groups);
            const requested=preferredPairs(students,separate);
            const currentByStudent=new Map(Object.entries(currentAssignments||{}).map(([seat,id])=>[String(id||''),String(seat)]));
            const results=[]; const signatures=new Set((excludedSignatures||[]).map(String));
            const requirementMetrics=assigned=>{
              let total=0,met=0,hard=0,teacherCost=0;const issues=[],misses=[];
              const check=(student,label,ok,isHard=false)=>{total++;if(ok)met++;else{if(isHard)hard++;issues.push({studentId:String(student.id),studentName:[student.firstName,student.lastName].filter(Boolean).join(' ')||String(student.id),label,hard:isHard});}};
              for(const student of students){
                const seat=seatByKey.get(String(assigned.get(String(student.id))||''));
                const r=student.requirements||{};
                const active=missedSeatNeeds(r,null,[]);
                const unmet=missedSeatNeeds(r,seat,[]);
                misses.push(...unmet);
                teacherCost+=teacherSeatCost(r,seat);
                if(!seat){check(student,'Student is not assigned to a seat.',false,true);continue;}
                const zones=new Set((seat.zoneIds||[]).map(String));
                if(r.front==='require')check(student,'Required front area',seat.frontRatio<=.42,true);
                for(const key of priority)if(active.includes(key))check(student,labels[key],!unmet.includes(key));
                if(r.surface&&r.surface!=='any')check(student,'Desk height',r.surface===seat.surface,true);
                if(r.ada)check(student,'ADA/accessibility area',Boolean(seat.nearAda),true);
                if((r.excludedZoneIds||[]).length)check(student,'Outside excluded zones',!(r.excludedZoneIds||[]).some(id=>zones.has(String(id))),true);
                // The distance graph is symmetric, including old one-sided saves.
                // Count each individual restriction once, in sorted ID order.
                for(const [otherId,limit] of separate.get(student.id)){
                  if(limit!==3||student.id>=otherId)continue;
                  const other=seatByKey.get(assigned.get(otherId)),peer=studentById.get(otherId);
                  if(other)check(student,'Distance from '+([peer.firstName,peer.lastName].filter(Boolean).join(' ')||otherId),
                    dist(seat,other)>=limit&&!(seat.tableRef&&seat.tableRef===other.tableRef),true);
                }
              }
              for(const [a,b] of requested){
                const other=studentById.get(b),near=nearbyDesks(seatByKey.get(assigned.get(a)),seatByKey.get(assigned.get(b)));
                if(!near)misses.push('preferredStudentIds');
                check(studentById.get(a),'Prefer to sit near '+([other.firstName,other.lastName].filter(Boolean).join(' ')||b),near);
              }
              return {total,met,hard,issues,misses,teacherCost};
            };
            const groupMetrics=assigned=>{
              let total=0,met=0;const details=[];
              for(const group of groups){
                const memberIds=(group.studentIds||[]).map(String).filter(id=>studentById.has(id));
                const memberSeats=memberIds.map(id=>seatByKey.get(String(assigned.get(id)||''))).filter(Boolean);
                if(!memberIds.length)continue;
                let applicable=true,ok=true,summary='';
                const priority=Number(group.priority||1);const seatPairs=pairs(memberSeats);const distances=seatPairs.map(([a,b])=>dist(a,b));const zonesFor=seat=>new Set((seat.zoneIds||[]).map(String));
                if(memberSeats.length!==memberIds.length){ok=false;summary=String(memberIds.length-memberSeats.length)+' member(s) are not seated.';}
                else if(group.type==='together'&&memberSeats.length>=2){const max=Math.max(...distances);ok=max<=4;summary=ok?'Members stay within the nearby target.':'Farthest members are '+max.toFixed(1)+' seat widths apart.';}
                else if((group.type==='avoid'||group.type==='spread')&&memberSeats.length>=2){const min=Math.min(...distances);ok=min>=3&&!(group.type==='avoid'&&seatPairs.some(([a,b])=>a.tableRef&&a.tableRef===b.tableRef));summary=ok?'Members maintain the separation target.':'Closest members are '+min.toFixed(1)+' seat widths apart.';}
                else if(group.type==='front'){const avg=memberSeats.reduce((sum,s)=>sum+ratio(s.frontRatio,0),0)/memberSeats.length;ok=avg<=.4;summary=ok?'Members are concentrated toward the front.':'Members average outside the front target.';}
                else if(group.type==='back'){const avg=memberSeats.reduce((sum,s)=>sum+ratio(s.frontRatio,0),0)/memberSeats.length;ok=avg>=.6;summary=ok?'Members are concentrated toward the back.':'Members average outside the back target.';}
                else if(group.type==='nearTeacher'){const avg=memberSeats.reduce((sum,s)=>sum+s.teacherDistance,0)/memberSeats.length;ok=avg<=2.5;summary=ok?'Members are near the teacher area.':'Average teacher distance is '+avg.toFixed(1)+' seat widths.';}
                else if(group.type==='nearBoard'){const avg=memberSeats.reduce((sum,s)=>sum+s.boardDistance,0)/memberSeats.length;ok=avg<=2.5;summary=ok?'Members are near the board.':'Average board distance is '+avg.toFixed(1)+' seat widths.';}
                else if(group.type==='awayDoor'){const min=Math.min(...memberSeats.map(s=>s.doorDistance));ok=min>=3;summary=ok?'Members stay away from the door.':'At least one member is too close to the door.';}
                else if(group.type==='awayWindow'){const min=Math.min(...memberSeats.map(s=>s.windowDistance));ok=min>=3;summary=ok?'Members stay away from windows.':'At least one member is too close to a window.';}
                else if(group.type==='zone'&&group.zoneId){ok=memberSeats.every(s=>zonesFor(s).has(String(group.zoneId)));summary=ok?'All members are in the preferred zone.':'One or more members are outside the preferred zone.';}
                else applicable=false;
                if((group.anchorSeats||[]).length&&memberSeats.length){const anchors=new Set((group.anchorSeats||[]).map(String));const required=Math.min(anchors.size,memberSeats.length);const used=memberSeats.filter(s=>anchors.has(String(s.key))).length;const anchorOk=used>=required;ok=ok&&anchorOk;summary+=(summary?' ':'')+(anchorOk?'Reserved seats are used.':used+' of '+required+' reserved seats are used.');applicable=true;}
                if(!applicable)continue;
                total++;if(ok)met++;details.push({id:String(group.id),name:String(group.name||'Unnamed rule'),type:String(group.type||'together'),priority,met:ok,summary});
              }
              return {total,met,details};
            };
            const fullMetrics=assignment=>{
              const assigned=new Map();Object.entries(assignment).forEach(([key,id])=>{if(id)assigned.set(String(id),String(key));});
              const requirements=requirementMetrics(assigned);const groupRules=groupMetrics(assigned);
              let moved=0;for(const [studentId,key] of assigned){if(currentByStudent.get(studentId)!==key)moved++;}
              const unassigned=students.filter(s=>!assigned.has(s.id)).length;
              const softIssues=(requirements.total-requirements.met)+(groupRules.total-groupRules.met);
              const hard=requirements.hard;
              const warnings=Math.max(0,softIssues-requirements.hard);
              const totalChecks=requirements.total+groupRules.total;
              const metChecks=requirements.met+groupRules.met;
              const baseFit=totalChecks?Math.round(metChecks/totalChecks*100):100;
              const fit=Math.max(0,Math.min(100,baseFit-hard*18-unassigned*12));
              const fill=fillRanks.reduce((sum,rank,i)=>sum+(assignment[seats[i].key]?rank:0),0);
              return {fit,hard,warnings,moved,unassigned,requirements,groupRules,fill};
            };
            for(let attempt=0;attempt<attempts;attempt++){
              const random=rngFor(seed+'|'+mode+'|'+attempt);
              const plan=matchSeats(students,groups,seats,priority,{random,fillRanks,fillLimit,passes:attempt===0?3:0});
              const assignment=Object.fromEntries(seats.filter(s=>s.assignedStudentId&&
                (s.manual||!studentById.has(s.assignedStudentId))).map(s=>[s.key,s.assignedStudentId]));
              for(const [i,id] of plan.placements)if(id)assignment[seats[i].key]=id;
              const signature=Object.keys(assignment).sort().map(key=>key+':'+assignment[key]).join('|');
              if(!signatures.has(signature)){
                signatures.add(signature);
                const metrics=fullMetrics(assignment);
                results.push({assignment,metrics,seed:seed+'-'+(attempt+1)});
                results.sort(({metrics:a},{metrics:b})=>a.hard-b.hard||a.unassigned-b.unassigned||
                  compareMissedNeeds(a.requirements.misses,b.requirements.misses,priority)||
                  a.requirements.teacherCost-b.requirements.teacherCost||b.groupRules.met-a.groupRules.met||b.fit-a.fit||a.fill-b.fill||a.moved-b.moved);
                if(results.length>candidateCount)results.length=candidateCount;
              }
              if(attempt%10===0)postMessage({type:'progress',completed:attempt+1,total:attempts});
            }
            return results;
          }
          self.onmessage=event=>{try{postMessage({type:'result',runId:event.data.runId,candidates:solve(event.data.payload)});}catch(error){postMessage({type:'error',runId:event.data.runId,message:error.message||String(error)});}};
        `;
  }
