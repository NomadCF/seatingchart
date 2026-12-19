import {test, expect} from '@playwright/test';
import {ready} from './ready.mjs';

for (const workflow of ['seating', 'review']) {
  test(`mobile ${workflow} allows native chart scrolling with Pan off`, async ({page, isMobile}) => {
    test.skip(!isMobile);
    await ready(page);
    await page.evaluate(key => {
      Classroom.command('layout-teams');
      Classroom.openWorkspace(key);
      // Normal Seating opens the simple chart. Exercise the detailed freeform grid.
      Classroom.showTask(key);
      setMobilePanel('layout');
      setSeatViewZoom(200);
    }, workflow);
    const grid = page.locator('#seatGrid.freeform-canvas');
    const wrap = page.locator('.grid-wrap:has(#seatGrid)');
    await expect(page.locator('body')).toHaveAttribute('data-workflow', workflow);
    await expect(grid).toBeVisible();
    await expect(page.locator('body')).not.toHaveClass(/mobile-room-pan-mode/);
    const session = await page.context().newCDPSession(page);
    for (const axis of ['scrollLeft', 'scrollTop']) {
      await wrap.evaluate(w => w.scrollTo(0, 0));
      const {x,y} = await wrap.evaluate(w => {
        const r = w.getBoundingClientRect();
        return {x:r.left+r.width/2, y:r.top+r.height/2};
      });
      expect(await grid.evaluate((g,p) => g.contains(document.elementFromPoint(p.x,p.y)), {x,y})).toBe(true);
      const touch = (type,touchPoints) => session.send('Input.dispatchTouchEvent',{type,touchPoints});
      await touch('touchStart',[{x,y}]);
      for (let d=10; d<=70; d+=10) {
        await touch('touchMove',[axis==='scrollLeft' ? {x:x-d,y} : {x,y:y-d}]);
      }
      await touch('touchEnd',[]);
      await expect.poll(() => wrap.evaluate((w,k) => w[k], axis),{timeout:2000}).toBeGreaterThan(20);
    }
  });
}
