  function freeformSeatOverlapPairs() {
    const seats=(state.freeformLayout?.objects||[]).filter(obj=>obj.type==='seat');
    const pairs=[];
    for(let i=0;i<seats.length;i++)for(let j=i+1;j<seats.length;j++)if(freeformRectOverlaps(seats[i],seats[j],{padding:0}))pairs.push([seats[i],seats[j]]);
    return pairs;
  }

  function auditFreeformLayout() {
    ensureFreeformLayout();
    const objects=state.freeformLayout.objects||[];const canvas=state.freeformLayout.canvas||{};const findings=[];const lookups=buildLookupMaps();
    for(let i=0;i<objects.length;i++){
      const obj=objects[i];const b=freeformObjectBounds(obj);
      if(!Number.isFinite(obj.x)||!Number.isFinite(obj.y)||!Number.isFinite(obj.width)||!Number.isFinite(obj.height)||obj.width<=0||obj.height<=0)findings.push({severity:'error',type:'dimensions',ids:[obj.id],message:`${freeformObjectLabel(obj,lookups)} has invalid geometry.`});
      if(b.x<0||b.y<0||b.x+b.width>canvas.width||b.y+b.height>canvas.height)findings.push({severity:'warning',type:'bounds',ids:[obj.id],message:`${freeformObjectLabel(obj,lookups)} extends outside the canvas.`});
      if(obj.type==='seat'&&obj.assignedStudentId&&!getStudent(obj.assignedStudentId))findings.push({severity:'error',type:'missing-student',ids:[obj.id],message:`${freeformObjectLabel(obj,lookups)} references a missing student.`});
      if(obj.type==='seat'&&obj.locked&&!obj.assignedStudentId)findings.push({severity:'info',type:'empty-lock',ids:[obj.id],message:`${freeformObjectLabel(obj,lookups)} is locked but empty.`});
      for(let j=i+1;j<objects.length;j++){
        const other=objects[j];if(!freeformRectOverlaps(obj,other,{padding:0}))continue;
        findings.push({severity:(obj.type==='seat'&&other.type==='seat')?'warning':'error',type:'overlap',ids:[obj.id,other.id],message:`${freeformObjectLabel(obj,lookups)} overlaps ${freeformObjectLabel(other,lookups)}.`});
      }
      const covering=objects.find(other=>other.id!==obj.id&&(Number(other.zIndex)||1)>(Number(obj.zIndex)||1)&&(()=>{const ob=freeformObjectBounds(other);return ob.x<=b.x&&ob.y<=b.y&&ob.x+ob.width>=b.x+b.width&&ob.y+ob.height>=b.y+b.height;})());
      if(covering)findings.push({severity:'warning',type:'hidden',ids:[obj.id,covering.id],message:`${freeformObjectLabel(obj,lookups)} is fully hidden under ${freeformObjectLabel(covering,lookups)}.`});
    }
    const definedGroups=new Set((state.freeformLayout.groups||[]).map(group=>String(group.id)));
    objects.filter(obj=>obj.groupId&&!definedGroups.has(String(obj.groupId))).forEach(obj=>findings.push({severity:'warning',type:'orphan-group',ids:[obj.id],message:`${freeformObjectLabel(obj,lookups)} references a missing named group.`}));
    const assignments=new Map();objects.filter(obj=>obj.type==='seat'&&obj.assignedStudentId).forEach(obj=>{const id=String(obj.assignedStudentId);if(!assignments.has(id))assignments.set(id,[]);assignments.get(id).push(obj);});assignments.forEach((items,id)=>{if(items.length>1)findings.push({severity:'error',type:'duplicate-assignment',ids:items.map(obj=>obj.id),message:`${studentDisplay(getStudent(id)||{id})} is assigned to ${items.length} freeform seats.`});});
    uiState.freeformAuditFindings=findings;
    return findings;
  }

  function renderFreeformAudit() {
    const findings=auditFreeformLayout();const body=el('freeformAuditResults');if(!body)return;
    if(!findings.length){body.innerHTML='<div class="successbox">No Freeform integrity problems were found.</div>';return;}
    const counts={error:0,warning:0,info:0};findings.forEach(f=>counts[f.severity]=(counts[f.severity]||0)+1);
    body.innerHTML=`<div class="audit-summary"><span class="pill avoid">${counts.error} errors</span><span class="pill special">${counts.warning} warnings</span><span class="pill">${counts.info} notes</span></div><div class="audit-finding-list">${findings.map((finding,index)=>`<button type="button" class="audit-finding ${finding.severity}" data-audit-finding="${index}"><strong>${escapeHtml(finding.type.replaceAll('-',' '))}</strong><span>${escapeHtml(finding.message)}</span></button>`).join('')}</div>`;
  }

  function openFreeformAudit() {renderFreeformAudit();el('freeformAuditModal')?.classList.add('show');}
  function highlightAuditFinding(index){const finding=uiState.freeformAuditFindings?.[Number(index)];uiState.freeformAuditObjectIds=new Set(finding?.ids||[]);renderFreeformLayout();if(finding?.ids?.[0])centerFreeformObject(finding.ids[0]);}
  function clearAuditHighlights(){uiState.freeformAuditObjectIds=new Set();renderFreeformLayout();}
  function resolveFreeformOverlaps(){
    let pairs=freeformSeatOverlapPairs();if(!pairs.length){setLiveStatusMessage('No overlapping seat pairs need resolution.');return;}
    pushUndoSnapshot('Before resolving freeform overlaps');saveRoomVersion('Before overlap resolution',false);
     
    pairs=freeformSeatOverlapPairs();
    const moved=new Set();
    const canvas=state.freeformLayout.canvas||{};
    const step=Math.max(24,Number(canvas.gridSize)||40);
    pairs.forEach(([first,second])=>{
      let target=second.locked&&!first.locked?first:second;
      if(target.locked||moved.has(target.id))return;
      const layout=state.freeformLayout;
      const items=StudioModel.expand(layout,[target],{tablesOnly:true,infer:true});
      if(items.length>1){
        if(StudioModel.locked(layout,items)||items.includes(first)&&items.includes(second))return;
        if(StudioModel.freePosition(items,layout,{exclude:new Set(items.map(o=>o.id))}))items.forEach(o=>moved.add(o.id));
        return;
      }
      const start={x:target.x,y:target.y};
      positionFreeformObjectWithoutOverlap(target,{startX:target.x,startY:target.y,forceSeatCollision:true});
      if(findFreeformOverlap(target,null,state.freeformLayout.objects,{phase:'drop',forceSeatCollision:true})){
        let found=false;
        for(let radius=1;radius<80&&!found;radius++){
          const candidates=[[radius,0],[-radius,0],[0,radius],[0,-radius],[radius,radius],[-radius,radius],[radius,-radius],[-radius,-radius]];
          for(const [dx,dy] of candidates){
            const x=clampNumber(start.x+dx*step,0,Math.max(0,(canvas.width||2800)-target.width));
            const y=clampNumber(start.y+dy*step,0,Math.max(0,(canvas.height||1800)-target.height));
            if(!findFreeformOverlap(target,{x,y},state.freeformLayout.objects,{phase:'drop',forceSeatCollision:true})){target.x=x;target.y=y;found=true;break;}
          }
        }
      }
      if(target.x!==start.x||target.y!==start.y)moved.add(target.id);
    });
    rememberFreeformGeometry(state.freeformLayout.objects);commitFreeformLayoutChange('freeform-resolve-overlaps',{render:true});renderFreeformAudit();setLiveStatusMessage(`Resolved ${moved.size} overlapping seat${moved.size===1?'':'s'} without moving locked objects.`);
  }

  function handleSeatOverlapSettingChanged() {
    if(state.layoutMode!=='freeform'||state.freeformLayout?.canvas?.allowSeatOverlapOnDrop)return;
    const pairs=freeformSeatOverlapPairs();if(!pairs.length)return;
    uiState.freeformAuditObjectIds=new Set(pairs.flat().map(obj=>obj.id));
    renderFreeformLayout();
    renderFreeformAudit();
    el('freeformAuditModal')?.classList.add('show');
    setLiveStatusMessage(`${pairs.length} existing seat overlap${pairs.length===1?'':'s'} remain in place. Review or resolve them from the Freeform audit.`);
  }
