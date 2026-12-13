  function generatorWorkerSource() {
    return `
          const hashSeed = value => { let h=2166136261>>>0; for(const ch of String(value)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);} return h>>>0; };
          const rngFor = value => { let a=hashSeed(value)||1; return () => { a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; };
          const shuffle = (items,rng) => { const out=[...items]; for(let i=out.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[out[i],out[j]]=[out[j],out[i]];} return out; };
          const dist=(a,b)=>Math.hypot((Number.isFinite(a.ruleY)?a.ruleY:(a.row||0))-(Number.isFinite(b.ruleY)?b.ruleY:(b.row||0)),(Number.isFinite(a.ruleX)?a.ruleX:(a.col||0))-(Number.isFinite(b.ruleX)?b.ruleX:(b.col||0)));
          const ratio=(value,fallback)=>Number.isFinite(Number(value))?Math.max(0,Math.min(1,Number(value))):fallback;
          const pairs=items=>{const out=[];for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++)out.push([items[i],items[j]]);return out;};
          function solve(payload){
            const {students,groups,seats,rows,cols,attempts,candidateCount,seed,mode,currentAssignments,excludedSignatures=[]}=payload;
            const studentById=new Map(students.map(s=>[String(s.id),s]));
            const seatByKey=new Map(seats.map(s=>[String(s.key),s]));
            const memberships=new Map(students.map(s=>[String(s.id),groups.filter(b=>(b.studentIds||[]).map(String).includes(String(s.id)))]));
            const currentByStudent=new Map(Object.entries(currentAssignments||{}).map(([seat,id])=>[String(id||''),String(seat)]));
            const fixed=new Map(); seats.forEach(seat=>{if(seat.manual&&seat.assignedStudentId)fixed.set(String(seat.key),String(seat.assignedStudentId));});
            const results=[]; const signatures=new Set((excludedSignatures||[]).map(String));
            const scoreSeat=(student,seat,assigned,rng)=>{
              const r=student.requirements||{}; let penalty=0;
              const frontRatio=ratio(seat.frontRatio,(seat.row-1)/Math.max(1,rows-1));
              const sideRatio=ratio(seat.sideRatio,(seat.col-1)/Math.max(1,cols-1));
              if(r.front==='prefer')penalty+=frontRatio*180;
              if(r.front==='require'&&frontRatio>.42)penalty+=6000;
              if(r.side==='left')penalty+=sideRatio*90;
              if(r.side==='right')penalty+=(1-sideRatio)*90;
              if(r.nearTeacher)penalty+=Math.min(20,seat.teacherDistance)*85;
              if(r.aisle&&!seat.edge)penalty+=180;
              if(r.surface && r.surface!=='any' && r.surface!==seat.surface)penalty+=7000;
              if(r.ada&&!seat.nearAda)penalty+=7000;
              if(r.awayDoor&&seat.doorDistance<3)penalty+=(3-seat.doorDistance)*180;
              if(r.awayWindow&&seat.windowDistance<3)penalty+=(3-seat.windowDistance)*150;
              const zones=new Set((seat.zoneIds||[]).map(String));
              const memberGroupIds=new Set((memberships.get(String(student.id))||[]).map(group=>String(group.id)));
              if((seat.anchorGroupIds||[]).length&&!(seat.anchorGroupIds||[]).some(id=>memberGroupIds.has(String(id))))penalty+=9000;
              if((r.preferredZoneIds||[]).length&&!(r.preferredZoneIds||[]).some(id=>zones.has(String(id))))penalty+=220;
              if((r.excludedZoneIds||[]).some(id=>zones.has(String(id))))penalty+=6500;
              for(const otherId of r.minDistanceStudentIds||[]){const other=seatByKey.get(String(assigned.get(String(otherId))||''));if(other){const d=dist(seat,other);if(d<3)penalty+=(3-d)*1800;}}
              for(const group of memberships.get(String(student.id))||[]){
                const priority=Number(group.priority||1);
                const assignedMembers=(group.studentIds||[]).map(String).filter(id=>id!==String(student.id)&&assigned.has(id)).map(id=>seatByKey.get(String(assigned.get(id)))).filter(Boolean);
                if((group.type==='together'||group.type==='special')&&assignedMembers.length)penalty+=Math.min(...assignedMembers.map(other=>dist(seat,other)))*priority*24;
                if((group.type==='avoid'||group.type==='spread')&&assignedMembers.length){const d=Math.min(...assignedMembers.map(other=>dist(seat,other)));if(d<3)penalty+=(3-d)*priority*180;}
                if(group.type==='front')penalty+=frontRatio*priority*24;
                if(group.type==='back')penalty+=(1-frontRatio)*priority*24;
                if(group.type==='nearTeacher')penalty+=Math.min(20,seat.teacherDistance)*priority*18;
                if(group.type==='nearBoard')penalty+=Math.min(20,seat.boardDistance)*priority*18;
                if(group.type==='awayDoor'&&seat.doorDistance<3)penalty+=(3-seat.doorDistance)*priority*70;
                if(group.type==='awayWindow'&&seat.windowDistance<3)penalty+=(3-seat.windowDistance)*priority*60;
                if(group.zoneId&&!zones.has(String(group.zoneId)))penalty+=priority*120;
                if((group.anchorSeats||[]).length&&!(group.anchorSeats||[]).map(String).includes(String(seat.key)))penalty+=priority*90;
                if((seat.anchorGroupIds||[]).length&&!(seat.anchorGroupIds||[]).map(String).includes(String(group.id)))penalty+=priority*130;
              }
              return penalty+rng()*3;
            };
            const requirementMetrics=assigned=>{
              let total=0,met=0,hard=0;const issues=[];
              const check=(student,label,ok,isHard=false)=>{total++;if(ok)met++;else{if(isHard)hard++;issues.push({studentId:String(student.id),studentName:[student.firstName,student.lastName].filter(Boolean).join(' ')||String(student.id),label,hard:isHard});}};
              for(const student of students){
                const seat=seatByKey.get(String(assigned.get(String(student.id))||''));
                if(!seat){check(student,'Student is not assigned to a seat.',false,true);continue;}
                const r=student.requirements||{};const front=ratio(seat.frontRatio,(seat.row-1)/Math.max(1,rows-1));const side=ratio(seat.sideRatio,(seat.col-1)/Math.max(1,cols-1));const zones=new Set((seat.zoneIds||[]).map(String));
                if(r.front==='prefer')check(student,'Preferred front area',front<=.35,false);
                if(r.front==='require')check(student,'Required front area',front<=.42,true);
                if(r.side==='left')check(student,'Preferred left side',side<=.45,false);
                if(r.side==='right')check(student,'Preferred right side',side>=.55,false);
                if(r.nearTeacher)check(student,'Near teacher area',seat.teacherDistance<=2.5,false);
                if(r.aisle)check(student,'Aisle or room-edge seat',Boolean(seat.edge),false);
                if(r.surface&&r.surface!=='any')check(student,'Desk height',r.surface===seat.surface,true);
                if(r.ada)check(student,'ADA/accessibility area',Boolean(seat.nearAda),true);
                if(r.awayDoor)check(student,'Away from door',seat.doorDistance>=3,false);
                if(r.awayWindow)check(student,'Away from window',seat.windowDistance>=3,false);
                if((r.preferredZoneIds||[]).length)check(student,'Preferred zone',(r.preferredZoneIds||[]).some(id=>zones.has(String(id))),false);
                if((r.excludedZoneIds||[]).length)check(student,'Outside excluded zones',!(r.excludedZoneIds||[]).some(id=>zones.has(String(id))),true);
                for(const otherId of r.minDistanceStudentIds||[]){const other=seatByKey.get(String(assigned.get(String(otherId))||''));if(other)check(student,'Distance from '+([studentById.get(String(otherId))?.firstName,studentById.get(String(otherId))?.lastName].filter(Boolean).join(' ')||String(otherId)),dist(seat,other)>=3,true);}
              }
              return {total,met,hard,issues};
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
                else if((group.type==='together'||group.type==='special')&&memberSeats.length>=2){const max=Math.max(...distances);ok=max<=4;summary=ok?'Members stay within the nearby target.':'Farthest members are '+max.toFixed(1)+' seat widths apart.';}
                else if((group.type==='avoid'||group.type==='spread')&&memberSeats.length>=2){const min=Math.min(...distances);ok=min>=3;summary=ok?'Members maintain the separation target.':'Closest members are '+min.toFixed(1)+' seat widths apart.';}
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
              let penalty=0;for(const student of students){const seat=seatByKey.get(String(assigned.get(String(student.id))||''));if(!seat){penalty+=10000;continue;}penalty+=scoreSeat(student,seat,assigned,()=>0);}
              const requirements=requirementMetrics(assigned);const groupRules=groupMetrics(assigned);
              let moved=0;for(const [studentId,key] of assigned){if(currentByStudent.get(studentId)!==key)moved++;}
              const unassigned=Math.max(0,students.length-assigned.size);
              const softIssues=(requirements.total-requirements.met)+(groupRules.total-groupRules.met);
              const hard=requirements.hard;
              const warnings=Math.max(0,softIssues-requirements.hard);
              const totalChecks=requirements.total+groupRules.total;
              const metChecks=requirements.met+groupRules.met;
              const baseFit=totalChecks?Math.round(metChecks/totalChecks*100):100;
              const fit=Math.max(0,Math.min(100,baseFit-hard*18-unassigned*12));
              return {penalty:Math.round(penalty),fit,hard,warnings,moved,unassigned,requirements,groupRules};
            };
            for(let attempt=0;attempt<attempts;attempt++){
              const rng=rngFor(seed+'|'+mode+'|'+attempt);const assignment={};const assignedByStudent=new Map();
              fixed.forEach((id,key)=>{assignment[key]=id;assignedByStudent.set(id,key);});
              const freeSeats=seats.filter(seat=>!fixed.has(String(seat.key)));const remaining=students.filter(s=>!assignedByStudent.has(String(s.id)));
              const ordered=shuffle(remaining,rng).sort((a,b)=>{const ar=a.requirements||{},br=b.requirements||{};const aw=(ar.front==='require'?5:0)+(ar.ada?5:0)+(ar.minDistanceStudentIds||[]).length+(memberships.get(String(a.id))||[]).length;const bw=(br.front==='require'?5:0)+(br.ada?5:0)+(br.minDistanceStudentIds||[]).length+(memberships.get(String(b.id))||[]).length;return bw-aw+(mode==='randomize'?(rng()-.5):0);});
              const available=[...freeSeats];
              for(const student of ordered){if(!available.length)break;let bestIndex=0,bestPenalty=Infinity;for(let i=0;i<available.length;i++){const value=scoreSeat(student,available[i],assignedByStudent,rng);if(value<bestPenalty){bestPenalty=value;bestIndex=i;}}const [chosen]=available.splice(bestIndex,1);assignment[String(chosen.key)]=String(student.id);assignedByStudent.set(String(student.id),String(chosen.key));}
              const signature=Object.keys(assignment).sort().map(key=>key+':'+assignment[key]).join('|');
              if(!signatures.has(signature)){signatures.add(signature);const metrics=fullMetrics(assignment);results.push({assignment,metrics,seed:seed+'-'+(attempt+1)});results.sort((a,b)=>a.metrics.hard-b.metrics.hard||b.metrics.groupRules.met-a.metrics.groupRules.met||b.metrics.requirements.met-a.metrics.requirements.met||b.metrics.fit-a.metrics.fit||a.metrics.penalty-b.metrics.penalty||a.metrics.moved-b.metrics.moved);if(results.length>candidateCount)results.length=candidateCount;}
              if(attempt%10===0)postMessage({type:'progress',completed:attempt+1,total:attempts});
            }
            return results;
          }
          self.onmessage=event=>{try{postMessage({type:'result',runId:event.data.runId,candidates:solve(event.data.payload)});}catch(error){postMessage({type:'error',runId:event.data.runId,message:error.message||String(error)});}};
        `;
  }
