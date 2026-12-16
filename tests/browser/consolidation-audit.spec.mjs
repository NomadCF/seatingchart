import {test,expect} from '@playwright/test';

const passphrase='consolidation regression password 2026';
async function open(page){
  await page.goto('/index.html');
  await page.fill('#welcomeEncryptionKeyInput',passphrase);
  await page.fill('#welcomeEncryptionKeyConfirmInput',passphrase);
  await page.click('#welcomeSecurityStartBtn');
  await expect(page.locator('#classroom')).toBeVisible();
}
test('canonical controls remain accessible and the advanced room editor retains the room',async({page})=>{
  await open(page);
  await page.locator('[data-cp=layout-teams]').click();
  await expect(page.locator('#classroom [data-cp=add]:visible')).toHaveCount(1);
  await page.locator('[data-cp=add]:visible').click();
  await page.fill('#cpPaste','Avery Chen');
  await page.locator('[data-cp=append]').click();
  await expect(page.locator('#classroom [data-cp=add]:visible')).toHaveCount(1);
  await page.evaluate(()=>Classroom.navigate('design'));
  await expect(page.locator('#classroom [data-cp=roomSize]:visible')).toHaveCount(1);
  await page.locator('#cpPaper [data-kind=table]').first().click();
  await expect(page.locator('#classroom [data-cp=copy]:visible')).toHaveCount(1);
  await expect(page.locator('#classroom [data-cp=remove]:visible')).toHaveCount(1);
  const roomRecords=()=>page.evaluate(()=>({classId:state.activeClassId,students:state.students.map(s=>s.id),objects:state.freeformLayout.objects.map(({id,type,x,y,width,height,rotation,assignedStudentId,locked})=>({id,type,x,y,width,height,rotation,assignedStudentId,locked}))}));
  const before=await roomRecords();
  await page.getByRole('button',{name:'Advanced room editor',exact:true}).click();
  await expect(page.locator('body')).toHaveClass(/cp-detail/);
  expect(await roomRecords()).toEqual(before);
  await page.evaluate(()=>Classroom.navigate('tools'));
  await expect(page.locator('#classroom [data-cp=daily]:visible')).toHaveCount(1);
});
test('shared context menu positioning fits lower-right edge and privacy profiles are independent',async({page})=>{
  await open(page);
  await page.locator('[data-cp=layout-teams]').click();
  const result=await page.evaluate(()=>{
    const menu=el('cellContextMenu');
    positionContextMenu(menu,innerWidth-1,innerHeight-1);
    const {left,right,top,bottom}=menu.getBoundingClientRect();
    hideCellContextMenu();
    const control=el('settingPrivacyDisplayMode');
    control.value='student';control.dispatchEvent(new Event('change',{bubbles:true}));
    const student={...pageSettings().visibility};
    control.value='privacy';control.dispatchEvent(new Event('change',{bubbles:true}));
    return {fits:left>=0&&top>=0&&right<=innerWidth&&bottom<=innerHeight,privacy:pageSettings().visibility.hidePrint,defaults:DEFAULT_PAGE_SETTINGS.visibility.hidePrint,student:student.hidePrint};
  });
  expect(result).toEqual({fits:true,privacy:true,defaults:true,student:true});
});

test('all primary pages and group membership dialog fit the viewport; About has one home',async({page})=>{
  await open(page);
  await page.locator('[data-cp=sample]').click();
  const within=()=>page.evaluate(()=>{
    const visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility==='visible';
    const outside=[...document.querySelectorAll('#classroom button[data-cp]')].filter(visible).filter(e=>{
      const r=e.getBoundingClientRect();return r.left< -2||r.right>innerWidth+2;
    }).map(e=>e.dataset.cp);
    return {outside,overflow:document.documentElement.scrollWidth-innerWidth};
  });
  for(const key of ['chart','design','students','groups','shuffle','review','tools','share']){
    await page.evaluate(key=>Classroom.navigate(key),key);
    expect(await within(),key).toEqual({outside:[],overflow:0});
  }
  await page.evaluate(()=>{Classroom.navigate('groups');Classroom.command('section-manager');});
  const modal=page.locator('#groupManagerModal .modal');
  await expect(modal).toBeVisible();
  expect(await modal.evaluate(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight;})).toBeTruthy();
  await page.evaluate(()=>closeGroupManagerModal());
  await expect(page.locator('#aboutModal')).toHaveCount(0);
  await expect(page.locator('#settingsPageAbout')).toHaveCount(1);
  await expect(page.locator('[data-paypal-donate-target]')).toHaveCount(1);
});

test('expanded Room designer keeps selection and canvas controls separate across desktop widths',async({page})=>{
  await page.setViewportSize({width:1920,height:900});
  await open(page);
  await page.locator('[data-cp=layout-teams]').click();
  await page.evaluate(()=>Classroom.navigate('design'));
  await page.getByRole('button',{name:'Advanced room editor',exact:true}).click();
  const bar=page.locator('#freeformTools .freeform-primary-bar');
  if(!await bar.isVisible())await page.locator('#toggleLayoutToolsBtn').click();
  await expect(bar).toBeVisible();
  for(const width of [1920,1601,1600,1366,1024]){
    await page.setViewportSize({width,height:900});
    for(const expanded of [false,true]){
      const details=page.locator('#freeformAdvancedTools');
      if(await details.evaluate(e=>e.open)!==expanded)await details.locator('summary').click();
      await expect(bar.locator('#duplicateFreeformObjectBtn')).toBeVisible();
      await expect(bar.locator('#fitFreeformRoomInlineBtn')).toBeVisible();
      const issues=await bar.evaluate(root=>{
        const items=[...root.querySelectorAll('.freeform-command-group button,.freeform-group-label,#freeformObjectTool,summary')].filter(e=>e.getClientRects().length);
        const bounds=root.getBoundingClientRect(),errors=[];
        for(const [i,item] of items.entries()){
          const a=item.getBoundingClientRect();
          if(a.left<bounds.left-1||a.right>bounds.right+1||item.scrollWidth>item.clientWidth+2)errors.push(item.id+' overflow');
          for(const other of items.slice(i+1)){
            const b=other.getBoundingClientRect();
            if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)errors.push(item.id+' overlaps '+other.id);
          }
        }
        return errors;
      });
      expect(issues,width+'px, expanded='+expanded).toEqual([]);
    }
  }
});
