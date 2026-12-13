  function stepTarget(step) {
    const root = document.querySelector('#classroom .cp-main');
    if (!root) return null;
    for (const selector of step.selectors) {
      const target=Array.from(root.querySelectorAll(selector)).find(node=>
        node.getClientRects().length && getComputedStyle(node).visibility!=='hidden');
      if (target) return target;
    }
    return null;
  }

  function queuePosition() {
    if(!learningState.active || learningState.frame) return;
    learningState.frame=requestAnimationFrame(()=>{
      learningState.frame=0;
      if(learningState.active) positionGuide(false);
    });
  }

  function positionGuide(reveal) {
    const target=stepTarget(activeStep());
    const ring=el('guidedLessonSpotlight'), card=el('guidedLessonPopover');
    const status=el('guidedLessonStatus');
    const width=document.documentElement.clientWidth, height=window.innerHeight;
    const pad=10;
    if(target && reveal) target.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
    const r=target?.getBoundingClientRect();
    ring.hidden=!r || r.top>=height || r.bottom<0;
    status.hidden=!ring.hidden;
    status.textContent=ring.hidden?'This view changed. Use Back or Next to continue, or return to this step.':'';
    const box=r||{top:0,left:0,bottom:0,right:0,width:0,height:0};
    if(r) Object.assign(ring.style,{
      left:Math.max(2,r.left-4)+'px',top:Math.max(2,r.top-4)+'px',
      width:Math.min(width-4,r.right+4)-Math.max(2,r.left-4)+'px',
      height:Math.min(height-4,r.bottom+4)-Math.max(2,r.top-4)+'px'
    });
    card.style.maxHeight=(height-2*pad)+'px';
    const w=card.offsetWidth,h=card.offsetHeight;
    const fit=(n,limit)=>Math.max(pad,Math.min(n,limit-pad));
    let x=fit(box.left+(box.width-w)/2,width-w),y=fit(box.top+(box.height-h)/2,height-h);
    if(ring.hidden){x=(width-w)/2;y=height-h-pad;}
    else if(box.right+w+2*pad<width)x=box.right+pad;
    else if(box.left>w+2*pad)x=box.left-w-pad;
    else if(box.bottom+h+2*pad<height)y=box.bottom+pad;
    else if(box.top>h+2*pad)y=box.top-h-pad;
    else {
      const below=box.top<height-box.bottom;
      const space=below?height-box.bottom:box.top;
      card.style.maxHeight=Math.min(height-2*pad,Math.max(Math.min(180,height*.45),space-2*pad))+'px';
      y=below?height-card.offsetHeight-pad:pad;
    }
    card.style.left=Math.max(0,x)+'px';
    card.style.top=Math.max(0,y)+'px';
  }
