// Top-down plan symbols use the same geometry in the editor, chart and printed map.
const ClassroomFloor=(()=>{
  const E=ClassroomEngine,esc=escapeHtml;
  const rect=(x,y,w,h,r,fill,stroke='none',sw=2)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
  const dot=(x,y,r,color,stroke='none',sw=2)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="${stroke}" stroke-width="${sw}"/>`;
  const path=(d,stroke,width=3,fill='none')=>`<path d="${d}" stroke="${stroke}" stroke-linecap="round" stroke-linejoin="round" stroke-width="${width}" fill="${fill}"/>`;
  const text=(x,y,str,size,color='#203853',weight=700)=>`<text x="${x}" y="${y}" fill="${color}" font-size="${size}" font-weight="${weight}" text-anchor="middle" dominant-baseline="central">${esc(String(str))}</text>`;
  const at=(x,y,a,content)=>`<g transform="translate(${x} ${y}) rotate(${a})">${content}</g>`;
  const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const grad=(name,a,b,c)=>`<linearGradient id="cf${name}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${a}"/><stop offset=".6" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;
  const url=name=>'url(#cf'+name+')';
  const defs=`<defs>
    ${grad('oak','#ffebc5','#f8d69d','#e8b575')}
    ${grad('blue','#7bb8e4','#397cba','#235d98')}
    ${grad('marine','#70c8c6','#218892','#196074')}
    ${grad('white','#fff','#f6fbff','#d5e6f4')}
    ${grad('glass','#77bfdb','#d6f7ff','#6da4c0')}
    ${grad('green','#a1ce76','#4b995c','#235b4a')}
    ${grad('day','#fff9d8b3','#fffae949','#fffcf600')}
    <pattern id="cffloor" width="636" height="188" patternUnits="userSpaceOnUse">
    ${repeat(4,i=>rect(0,i*47,636,47,0,['#ede5d6','#f0e9dd','#f3ece0','#eee7db'][i])+path('M0 '+(i*47)+'h636M'+[116,303,54,214][i]+' '+(i*47)+'v47m318 0v-47','#ded5c6',1.8)+
      path('M0 '+(i*47+3)+'h636','#ffffff88',2)+repeat(4,j=>path('M'+(12+i*12+j*106)+' '+(i*47+12+(j*9)%27)+'q60 -4 132 0t103 -2','#d3bb9b45',1.3)))}
    </pattern>
    <pattern id="cfweave" width="26" height="26" patternUnits="userSpaceOnUse"><path fill="#80adb3" d="M0 0h26v26H0Z"/><path d="M0 13L13 0l13 13-13 13Z" stroke="#b7d9cf" stroke-width="2" fill="none"/></pattern>
    <pattern id="cfgrain" width="224" height="48" patternUnits="userSpaceOnUse">
    ${repeat(5,i=>path('M-2 '+(7+i*9)+'q58 '+(i%2?7:-6)+' 111 0t118 0',i%2?'#fffffe66':'#b9834344',1.6))}</pattern>
    <pattern id="cfdots" width="24" height="24" patternUnits="userSpaceOnUse">${dot(5,5,2,'#799eb7')}</pattern>
    <filter id="cfshade" x="-35%" y="-45%" width="175%" height="210%"><feDropShadow dx="3" dy="7" stdDeviation="5" flood-color="#342a1d" flood-opacity=".19"/></filter>
    </defs>`;
  function wood(w,h,r=17){
    return rect(0,6,w,h,r,'#97653e','#966039',3)+rect(0,0,w,h,r,url('oak'),'#ac784a',3)+rect(4,4,w-8,h-8,r-3,url('grain'),'#fff4db',3);
  }
  function chair(w,h,busy=false){
    return rect(0,6,w,h,20,'#32465c')+rect(0,0,w,h,20,url(busy?'marine':'blue'),'#254e71',3)+
      rect(6,5,w-12,h-21,16,'#ffffff12','#ffffff64',3)+rect(-5,h-23,w+10,28,12,url(busy?'marine':'blue'),'#2d526e',3)+
      path('M6 '+(h-17)+'h'+(w-12),'#ffffff88',3);
  }
  function leaf(i){
    const len=[49,36,55,41,35][i%5];
    return at(0,0,i*137.5,`<path d="M0 5Q-27 -18 1 -${len}Q29 -21 0 5" stroke="#336746" stroke-width="1.5" fill="${i%2?url('green'):'#61a66a'}"/>`+path('M0 2L1 -'+(len-7),'#c5e99e',1.9));
  }
  const plant=dot(0,4,45,'#986947')+dot(0,0,45,'#f6e5c7','#ac8763',4)+dot(0,0,36,'#674f40')+repeat(11,leaf)+
    '<g transform="scale(.61) rotate(55)">'+repeat(6,leaf)+'</g>'+dot(0,0,7,'#c9df82');
  const book=rect(1,3,49,62,5,'#d2b88a')+rect(0,0,49,59,4,'#fffdf7','#d5b584')+rect(0,0,8,59,2,'#5090b2')+repeat(4,i=>path('M14 '+(13+9*i)+'h25','#c1d2dd',2));
  function symbol(o,member=false){
    if(o.art)return ItemDesigner.draw(o,symbol({...o,art:null},member));
    const {width:w,height:h,type}=o, cx=w/2,cy=h/2;
    const scaled=(x,y,s)=>`<g transform="scale(${w/x} ${h/y})">${s}</g>`;
    switch(type){
      case 'seat':
        if(member)return scaled(178,112,at(31,7,0,chair(116,86,!!o.assignedStudentId)));
        return scaled(188,130,at(41,48,0,chair(106,80,!!o.assignedStudentId))+wood(188,83,12)+at(22,10,-5,book)+at(150,15,10,rect(0,0,7,54,2,'#bd7948')+rect(0,0,7,9,2,'#fcaa90')));
      case 'table':return o.shape==='round'?dot(cx,cy+7,cx,'#9a6942')+dot(cx,cy,cx,url('oak'),'#a77647',3)+dot(cx,cy,cx-6,url('grain'),'#fff1d2',4):wood(w,h,27);
      case 'teacher':return scaled(340,172,at(118,92,0,chair(104,78,true))+wood(340,126)+at(33,25,-9,book)+
        rect(115,14,122,73,9,'#233e54','#647e98',3)+rect(121,19,110,58,5,url('glass'))+rect(110,85,132,30,5,'#ced8de','#93a0ad')+
        repeat(3,i=>path('M121 '+(92+7*i)+'h107','#687e8e',3))+dot(288,74,21,'#f9fafb','#baa382',4)+dot(288,74,15,'#77533c')+rect(256,12,55,27,4,'#a2bec5'));
      case 'teacherArea':return rect(0,0,w,h,22,'#89afcd35','#7391a655',3)+rect(10,10,w-20,h-20,18,'#ffffff22','#ffffff9c',4);
      case 'plant':return at(cx,cy,0,`<g transform="scale(${Math.min(w,h)/118})">${plant}</g>`);
      case 'light':return rect(0,0,w,h,16,'#ede3b4','#ac9c78',4)+rect(8,6,w-16,h-12,12,'#fffef0','#fff',6);
      case 'window':if(h>w)return at(w,0,90,symbol({...o,width:h,height:w}));return rect(0,0,w,h,3,url('glass'),'#7691a1',5)+repeat(4,i=>rect(w*i/3-4,0,8,h,1,'#fbffff','#8ca1b2'))+rect(-8,h-5,w+16,13,2,'#fff','#a1aeb9');
      case 'door':
        if(o.doorHinge==='right')return '<g transform="translate('+w+' 0) scale(-1 1)">'+symbol({...o,doorHinge:'left'})+'</g>';
        return path('M0 0V'+h+'A'+w+' '+h+' 0 0 0 '+w+' 0Z','#a1a7a7',3,'#fcfbf3a6')+rect(0,0,18,h,3,'#bb8859','#896643')+dot(19,h*.83,8,'#805831');
      case 'board':return rect(0,0,w,h,8,'#eef7fa','#6b8395',6)+rect(8,6,w-16,h-13,4,'#fff','#b6c9d2',2)+rect(w*.67,h-12,62,8,3,'#4885c8')+rect(w*.78,h-12,48,8,3,'#55a591');
      case 'carpet':return rect(0,0,w,h,36,url('weave'),'#588d94',5)+rect(12,12,w-24,h-24,29,'none','#e8f2df',6)+rect(22,22,w-44,h-44,21,'none','#66969a',5);
      case 'cushion':return dot(cx,cy+5,cx,'#b88044')+dot(cx,cy,cx,'#edc379','#b69053',3)+dot(cx,cy,cx-10,'none','#fce6b1',3)+dot(cx,cy,7,'#ae7949');
      case 'sofa':return scaled(390,165,rect(0,0,390,165,25,'#36526a')+rect(6,4,378,156,24,'#5b7f9d')+
        repeat(3,i=>rect(34+i*108,38,106,116,17,url('blue'),'#304f6a',3))+rect(5,0,380,43,18,'#6a99bd','#355c78',3)+rect(0,15,36,141,15,'#709cb9')+rect(354,15,36,141,15,'#709cb9'));
      case 'wall':return rect(0,0,w,h,4,'#536779','#334957',2)+rect(0,0,w,h*.73,4,'#c0cccf','#728796',3);
      case 'shelf':return wood(w,h,8)+repeat(Math.floor((w-22)/18),i=>rect(12+i*18,10+(i%4)*3,16,h-20-(i%4)*3,2,['#406682','#9ac0be','#e6a873','#a86653','#e5d9ad','#759d9d'][i%6],'#805736',1));
      case 'cabinet':return wood(w,h,9)+path('M'+cx+' 0v'+h,'#946440')+[-1,1].map(i=>rect(cx+20*i-4,h*.38,8,h*.28,3,'#696967')).join('');
      case 'lab':return scaled(440,160,rect(0,0,440,160,12,'#395569','#1e3947',4)+rect(22,24,120,108,18,'#b9cdd4','#778d9c',4)+dot(82,78,10,'#537581')+at(292,48,-6,book));
      case 'station':return scaled(294,202,rect(0,0,294,202,16,'#337876','#175555',4)+at(33,38,-7,book)+repeat(3,i=>dot(213,48+i*52,18,['#efb983','#96d9cf','#d4e8fc'][i])));
      case 'sink':return rect(0,0,w,h,7,'#d8dde0','#81919c',3)+rect(13,14,w-26,h-25,22,url('white'),'#81919c',3)+dot(cx,cy,9,'#8295a8')+rect(cx-6,0,12,34,3,'#9bafbf','#597181');
      case 'ada':case 'walkway':return `<g stroke-dasharray="14 12">${rect(0,0,w,h,13,type==='ada'?'#679fce50':'#ffffff59','#5a91b2',3)}</g>`;
      case 'blocked':return rect(0,0,w,h,10,'#e5c4ae','#aa684b',3)+path('M9 9L'+(w-9)+' '+(h-9)+'M'+(w-9)+' 9L9 '+(h-9),'#a4775d',5);
      case 'projector':return rect(0,0,w,h,14,url('white'),'#7e8996',4)+dot(cx,cy,h*.29,'#3b5f72','#bacbd3',5);
      default:return rect(0,0,w,h,17,'#75a4af','#467486',4)+rect(8,8,w-16,h-16,12,'none','#ffffff77',3);
    }
  }
  function miniature(type){
    const o=E.make(type,0,0);
    return `<svg viewBox="-12 -12 ${o.width+24} ${o.height+31}" aria-hidden="true">${symbol(o)}</svg>`;
  }
  function plan(l,opt={}){
    const {width:w,height:h,frontSide}=l.canvas;
    const people=new Map((opt.people||[]).map(s=>[s.id,s]));
    const tables=new Map(l.objects.filter(o=>o.type==='table').map(t=>[t.id,t]));
    const groups=new Map();
    for(const s of E.seats(l))if(tables.has(s.tableRef)){
      if(!groups.has(s.tableRef))groups.set(s.tableRef,[]);
      groups.get(s.tableRef).push(s);
    }
    const rank=o=>E.soft(o)?-1:o.type==='seat'?2:1;
    const items=l.objects.map((o,i)=>({o,i})).filter(({o})=>o.type!=='empty').sort((a,b)=>rank(a.o)-rank(b.o)||a.o.zIndex-b.o.zIndex);
    const bg=l.physicalRoom?.background;
    let room=rect(0,0,w,h,15,'#657785','#465f70',9)+rect(12,12,w-24,h-24,10,url('floor'),'#c4d0d7',12)+rect(22,22,w-44,h-44,4,'none','#917a5e33',10);
    if(bg?.visible&&/^data:image\/(png|jpeg|webp);base64,/.test(bg.dataUrl)){
      room+=`<image href="${esc(bg.dataUrl)}" width="${w}" height="${h}" opacity="${bg.opacity}" transform="translate(${w*(.5+bg.offsetXPct/100)} ${h*(.5+bg.offsetYPct/100)}) rotate(${bg.rotation}) scale(${bg.scalePct/100}) translate(${-w/2} ${-h/2})"/>`;
    }
    if(opt.design&&l.canvas.snap)room+=rect(13,13,w-26,h-26,0,url('dots'));
    for(const {o} of items)if(o.type==='window'&&o.x<90)room+=at(25,o.y+o.height/2,0,path('M0 -145l410 98v290l-410 -98Z','none',0,'#fffef646'));
    const front={top:[w/2,0,0],right:[w,h/2,90],left:[0,h/2,-90],bottom:[w/2,h,180]}[frontSide]||[w/2,0,0];
    const numbers=new Map(E.seats(l).map((o,i)=>[o.id,i+1]));
    const places=items.map(({o,i})=>{
      const {width:ow,height:oh,rotation:r}=o,x=ow/2,y=oh/2;
      const seat=o.type==='seat',part=tables.has(o.tableRef),kids=groups.get(o.id);
      const selected=opt.selected?.has(o.id),warn=opt.hits?.has(o.id);
      const student=people.get(o.assignedStudentId);
      const occupied=!!o.assignedStudentId;
      const name=student?studentDisplay(student):'';
      const num=seat?numbers.get(o.id):0;
      const label=seat?((opt.names!==false&&name)||'Seat '+num):E.title(o);
      let body=rect(0,0,ow,oh,5,'transparent')+`<g class="cf-object">${symbol(o,part)}</g>`;
      if(o.type==='table'||['board','lab','station','walkway','ada'].includes(o.type)||(!seat&&!o.art&&o.label&&o.label!==E.catalog[o.type]?.[0])){
        const str=(o.label||E.title(o)).slice(0,33);
        const angle=Math.abs(r)%360;
        const size=Math.max(15,Math.min(o.type==='table'?38:30,ow/(str.length*.59+1),oh*.56));
        body+=at(x,y,angle>90&&angle<270?180:0,text(0,kids?-16:0,str,size,o.type==='table'?'#614120':'#264763',750)+
          (kids?text(0,25,kids.filter(s=>s.assignedStudentId).length+' / '+kids.length+' seated',28,'#6d502d',600):''));
      }
      if(seat){
        const show=opt.names!==false&&name;
        const color=opt.selectedStudent&&o.assignedStudentId===opt.selectedStudent?'#0b5797':occupied?'#e7f7fa':'#f5faff';
        // Side chairs on neighboring round tables have a narrower label area.
        const round=tables.get(o.tableRef)?.shape==='round',tagWidth=round?146:Math.min(190,ow+10);
        const lines=show?(name.length>(round?7:10)&&name.includes(' ')?[name.split(' ')[0],name.slice(name.indexOf(' ')+1)]:[name]):[String(num)];
        const n=lines.length;
        const tag=show?rect(-tagWidth/2,-(n===2?43:28),tagWidth,n===2?86:56,15,color,'#397b9a',3)+lines.map((line,j)=>text(0,n===1?0:j===0?-18:18,line.length>12?line.slice(0,11)+'…':line,Math.min(34,tagWidth*1.46/Math.min(12,line.length)),color==='#0b5797'?'#fff':'#103c57')).join(''):
          dot(0,0,26,occupied?'#1a737b':'#f1f8ff','#407499',3)+text(0,1,num,27,occupied?'#fff':'#284e70');
        body+=at(x,oh*(round?.5:part?.45:.34),-r,tag);
        if(opt.design&&o.zoneIds.length)body+=rect(15,oh-8,ow-30,10,5,safeColor(l.zones?.find(z=>o.zoneIds.includes(z.id))?.color,'#1375aa'));
      }
      if(((seat&&!part)||kids)&&(o.accessible||o.surface==='high')){
        const flag=(o.accessible?'ADA':'')+(o.accessible&&o.surface==='high'?' · ':'')+(o.surface==='high'?'High':'');
        body+=at(x,kids?y+65:oh-9,-r,rect(-flag.length*8-11,-15,flag.length*16+22,33,9,'#154879')+text(0,1,flag,22,'white'));
      }
      if(o.locked||o.manual)body+=at(ow-8,6,-r,dot(0,0,24,'#153654')+path('M-8 0v-6a8 8 0 0 1 16 0v6','#fff',4)+rect(-12,-2,24,16,4,'#fff'));
      if(warn||selected)body+=rect(-8,-8,ow+16,oh+16,14,selected?'#338cff20':'none',selected?'#076dcd':'#b85839',8);
      return `<g data-item="${i}" data-kind="${esc(o.type)}" transform="translate(${o.x} ${o.y}) rotate(${r} ${x} ${y})"><title>${esc(label+(kids?' · '+kids.length+' places':''))}</title>${body}</g>`;
    }).join('');
    const marker=at(...front,rect(-124,-24,248,46,16,'#213f5e')+text(0,0,'FRONT',25,'white'));
    const html=`<svg class="cf-floor" aria-label="Classroom floor plan" viewBox="-36 -36 ${w+72} ${h+72}" xmlns="http://www.w3.org/2000/svg">${defs}${room}${places}${marker}</svg>`;
    return opt.prefix?html.replaceAll('id="cf','id="'+opt.prefix+'cf').replaceAll('url(#cf','url(#'+opt.prefix+'cf'):html;
  }
  return {plan,miniature,defs,symbol,rect};
})();
