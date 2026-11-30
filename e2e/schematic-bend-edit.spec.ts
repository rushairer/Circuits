import {readFile} from 'node:fs/promises';
import {test,expect} from '@playwright/test';
test('manual schematic corner is saved, rendered, rejected atomically and reset',async({page})=>{
 await page.goto('/');
 await page.evaluate(()=>{
  const p=JSON.parse(localStorage.getItem('circuits-project')!);
  p.parts=p.parts.slice(0,2);p.wires=p.wires.slice(0,1);
  localStorage.removeItem('circuits:workspaces:v1');
  localStorage.setItem('circuits-project',JSON.stringify(p));
 });
 await page.reload();
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('circuits-project')!));
 await page.locator('#tab-schematic').click();
 await page.locator('#schematic-part-focus').selectOption('b1');
 await page.locator('[data-action="schematic-layout-toggle"]').click();
 const before=await saved();
 const route=page.locator('.schematic-workspace [data-route-terminal="b1::positive"]');
 await expect(route).toHaveCount(1);
 await page.locator('#schematic-bend-pin').selectOption('positive');
 await page.locator('#schematic-bend-x').fill('451');
 await page.locator('#schematic-bend-y').fill('245');
 await page.locator('[data-action="schematic-bend-apply"]').click();
 await expect(route).toHaveAttribute('d',/L451 245/);
 const after=await saved();
 expect(after.parts[0].schematicBends).toEqual([{pinId:'positive',x:451,y:245}]);
 expect(after.wires).toEqual(before.wires);
 expect(after.parts.map(({schematicBends,...p}:any)=>p)).toEqual(before.parts);
 await page.locator('#schematic-bend-x').fill('500');
 await page.locator('#schematic-bend-y').fill('160');
 await page.locator('[data-action="schematic-bend-apply"]').click();
 await expect(page.locator('#schematic-layout-status')).toContainText('未修改工程');
 expect(await saved()).toEqual(after);
 await page.locator('#tab-circuit').click();
 await page.locator('.topbar [data-action="undo"]').click();
 expect(await saved()).toEqual(before);
 await page.locator('.topbar [data-action="redo"]').click();
 expect(await saved()).toEqual(after);
 await page.reload();
 await page.locator('#tab-schematic').click();
 await expect(route).toHaveAttribute('d',/L451 245/);
 await page.locator('#schematic-part-focus').selectOption('b1');
 await page.locator('#schematic-bend-pin').selectOption('positive');
 await page.locator('[data-action="schematic-bend-reset"]').click();
 expect(await saved()).toEqual(before);
});

test('stored schematic bend handle previews, cancels and commits safely at zoom',async({page})=>{
 await page.setViewportSize({width:1800,height:1200});
 await page.goto('/');
 await page.evaluate(()=>{
  const p=JSON.parse(localStorage.getItem('circuits-project')!);
  p.parts=p.parts.slice(0,2);p.wires=p.wires.slice(0,1);
  localStorage.removeItem('circuits:workspaces:v1');
  localStorage.setItem('circuits-project',JSON.stringify(p));
 });
 await page.reload();
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('circuits-project')!));
 await page.locator('#tab-schematic').click();
 await page.locator('#schematic-part-focus').selectOption('b1');
 await page.locator('[data-action="schematic-layout-toggle"]').click();
 await page.locator('#schematic-bend-pin').selectOption('positive');
 await page.locator('#schematic-bend-x').fill('451');
 await page.locator('#schematic-bend-y').fill('245');
 await page.locator('[data-action="schematic-bend-apply"]').click();
 const before=await saved();
 const svg=page.locator('.schematic-workspace .schematic-svg');
 const handle=svg.locator('.sch-bend-handle[data-bend-part="b1"][data-bend-pin="positive"][data-schematic-bend-index="0"]');
 const committed=svg.locator('[data-manual-route-layer] [data-route-terminal="b1::positive"]');
 const preview=svg.locator('[data-bend-route-preview] [data-route-terminal="b1::positive"]');
 await expect(handle).toHaveCount(1);
 await page.locator('.schematic-workspace [data-action="schematic-zoom-in"]').click();
 await page.locator('.schematic-scroll').evaluate(el=>{el.scrollLeft=0;el.scrollTop=0;});
 const coords=(x:number,y:number)=>svg.evaluate((el,p)=>{
  const q=new DOMPoint(p.x,p.y).matrixTransform((el as unknown as SVGSVGElement).getScreenCTM()!);
  return {x:q.x,y:q.y};
 },{x,y});
 const gesture=async(x:number,y:number)=>{
  const start=await coords(451,245),end=await coords(x,y);
  expect(await page.evaluate(p=>document.elementFromPoint(p.x,p.y)?.getAttribute('data-bend-pin'),start)).toBe('positive');
  await page.mouse.move(start.x,start.y);await page.mouse.down();
  await page.mouse.move(end.x,end.y,{steps:6});
 };
 await gesture(451,255);
 await expect(handle).toHaveAttribute('data-bend-preview','valid');
 await expect(preview).toHaveAttribute('d',/L451 255/);
 await expect(committed).toBeHidden();
 expect(await saved()).toEqual(before);
 await page.keyboard.press('Escape');await page.mouse.up();
 await expect(preview).toHaveCount(0);await expect(committed).toBeVisible();
 expect(await saved()).toEqual(before);
 await gesture(501,165);
 await expect(handle).toHaveAttribute('data-bend-preview','invalid');
 await expect(preview).toHaveCount(0);await expect(committed).toBeVisible();
 await page.mouse.up();
 expect(await saved()).toEqual(before);
 await gesture(451,255);
 const geometry=await preview.getAttribute('d');
 await page.mouse.up();
 const after=await saved();
 expect(after.parts[0].schematicBends).toEqual([{pinId:'positive',x:451,y:255}]);
 expect(after.wires).toEqual(before.wires);
 expect(after.parts.map(({schematicBends,...p}:any)=>p)).toEqual(before.parts.map(({schematicBends,...p}:any)=>p));
 await expect(committed).toHaveAttribute('d',geometry!);
 await expect(preview).toHaveCount(0);
 await page.locator('[data-action="run"]').click();
 await expect(handle).toHaveCount(0);
 await page.locator('[data-action="run"]').click();
 await expect(handle).toHaveCount(1);
 await page.locator('#tab-circuit').click();
 await page.locator('.topbar [data-action="undo"]').click();expect(await saved()).toEqual(before);
 await page.locator('.topbar [data-action="redo"]').click();expect(await saved()).toEqual(after);
 await page.reload();await page.locator('#tab-schematic').click();
 await expect(committed).toHaveAttribute('d',geometry!);
 await expect(handle).toHaveAttribute('y','250');
 const download=page.waitForEvent('download');
 await page.locator('.schematic-workspace [data-action="schematic-export"]').click();
 const exported=await (await download).path();
 expect(exported).toBeTruthy();
 const markup=await readFile(exported!,'utf8');
 expect(markup).toContain(geometry!);
 expect(markup).not.toContain('sch-bend-handle');
 expect(markup).not.toContain('data-bend-route-preview');
});

test('drag selected automatic escape stub to create a corner, then double-click to reset',async({page})=>{
 await page.setViewportSize({width:1800,height:1200});
 await page.goto('/');
 await page.evaluate(()=>{
  const p=JSON.parse(localStorage.getItem('circuits-project')!);
  p.parts=p.parts.slice(0,2);p.wires=p.wires.slice(0,1);
  localStorage.removeItem('circuits:workspaces:v1');
  localStorage.setItem('circuits-project',JSON.stringify(p));
 });
 await page.reload();
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('circuits-project')!));
 await page.locator('#tab-schematic').click();
 await page.locator('[data-action="schematic-layout-toggle"]').click();
 const svg=page.locator('.schematic-workspace .schematic-svg');
 const handle=svg.locator('.sch-bend-handle[data-bend-part="b1"][data-bend-pin="positive"][data-schematic-bend-index="0"]');
 await expect(handle).toHaveCount(0);
 await page.locator('#schematic-part-focus').selectOption('b1');
 await page.locator('.schematic-scroll').evaluate(el=>{el.scrollLeft=0;el.scrollTop=0;});
 const before=await saved();
 await expect(handle).toHaveAttribute('data-bend-kind','seed');
 await expect(svg.locator('.sch-bend-handle[data-bend-pin="negative"]')).toHaveCount(0);
 const coords=(x:number,y:number)=>svg.evaluate((el,p)=>{
  const q=new DOMPoint(p.x,p.y).matrixTransform((el as unknown as SVGSVGElement).getScreenCTM()!);
  return {x:q.x,y:q.y};
 },{x,y});
 const gesture=async()=>{
  const start=await coords(451,155),end=await coords(451,245);
  expect(await page.evaluate(p=>document.elementFromPoint(p.x,p.y)?.getAttribute('data-bend-kind'),start)).toBe('seed');
  await page.mouse.move(start.x,start.y);await page.mouse.down();
  await page.mouse.move(end.x,end.y,{steps:6});
 };
 const initial=await coords(451,155);
 await page.mouse.click(initial.x,initial.y);
 expect(await saved()).toEqual(before);
 await gesture();
 await expect(handle).toHaveAttribute('data-bend-preview','valid');
 await expect(svg.locator('[data-bend-route-preview] [data-route-terminal="b1::positive"]')).toHaveAttribute('d',/L451 245/);
 expect(await saved()).toEqual(before);
 await page.keyboard.press('Escape');await page.mouse.up();
 await expect(handle).toHaveAttribute('data-bend-kind','seed');
 expect(await saved()).toEqual(before);
 await gesture();await page.mouse.up();
 await expect(handle).toHaveAttribute('data-bend-kind','stored');
 const after=await saved();
 expect(after.parts[0].schematicBends).toEqual([{pinId:'positive',x:451,y:245}]);
 expect(after.wires).toEqual(before.wires);
 expect(after.parts.map(({schematicBends,...p}:any)=>p)).toEqual(before.parts);
 const point=await coords(451,245);
 expect(await page.evaluate(p=>document.elementFromPoint(p.x,p.y)?.getAttribute('data-bend-kind'),point)).toBe('stored');
 await page.mouse.dblclick(point.x,point.y);
 await expect(handle).toHaveAttribute('data-bend-kind','seed');
 expect(await saved()).toEqual(before);
 await page.locator('#tab-circuit').click();
 await page.locator('.topbar [data-action="undo"]').click();expect(await saved()).toEqual(after);
 await page.locator('.topbar [data-action="undo"]').click();expect(await saved()).toEqual(before);
 await page.locator('.topbar [data-action="redo"]').click();expect(await saved()).toEqual(after);
 await page.locator('.topbar [data-action="redo"]').click();expect(await saved()).toEqual(before);
});

test('additional manual corners can be authored and cleared independently',async({page})=>{
 await page.goto('/');
 await page.evaluate(()=>{
  const p=JSON.parse(localStorage.getItem('circuits-project')!);
  p.parts=p.parts.slice(0,2);p.wires=p.wires.slice(0,1);
  localStorage.removeItem('circuits:workspaces:v1');localStorage.setItem('circuits-project',JSON.stringify(p));
 });
 await page.reload();
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('circuits-project')!));
 await page.locator('#tab-schematic').click();
 await page.locator('#schematic-part-focus').selectOption('b1');
 await page.locator('[data-action="schematic-layout-toggle"]').click();
 await page.locator('#schematic-bend-pin').selectOption('positive');
 await page.locator('#schematic-bend-x').fill('451');await page.locator('#schematic-bend-y').fill('245');
 await page.locator('[data-action="schematic-bend-apply"]').click();
 const before=await saved();
 await page.locator('#schematic-bend-pin').selectOption('positive');
 await page.locator('#schematic-bend-via').fill('600,260;720,280');
 await page.locator('[data-action="schematic-bend-via"]').click();
 const route=page.locator('.schematic-workspace [data-route-terminal="b1::positive"]');
 await expect(route).toHaveAttribute('d',/L600 260.*L720 280/);
 const after=await saved();
 expect(after.parts[0].schematicBends[0].via).toEqual([{x:600,y:260},{x:720,y:280}]);
 expect(after.wires).toEqual(before.wires);
 await page.locator('#schematic-bend-pin').selectOption('positive');
 await page.locator('#schematic-bend-via').fill('500,160');
 await page.locator('[data-action="schematic-bend-via"]').click();
 await expect(page.locator('#schematic-layout-status')).toContainText('未修改工程');expect(await saved()).toEqual(after);
 await page.reload();await page.locator('#tab-schematic').click();
 await expect(route).toHaveAttribute('d',/L600 260.*L720 280/);
 await page.locator('#schematic-part-focus').selectOption('b1');await page.locator('#schematic-bend-pin').selectOption('positive');
 await page.locator('#schematic-bend-via').fill('');await page.locator('[data-action="schematic-bend-via"]').click();
 expect(await saved()).toEqual(before);
 await page.locator('#tab-circuit').click();await page.locator('.topbar [data-action="undo"]').click();expect(await saved()).toEqual(after);
});

test('additional corner handles drag independently, cancel and delete one point',async({page})=>{
 await page.setViewportSize({width:1800,height:1200});
 await page.goto('/');
 await page.evaluate(()=>{
  const p=JSON.parse(localStorage.getItem('circuits-project')!);
  p.parts=p.parts.slice(0,2);p.wires=p.wires.slice(0,1);
  localStorage.removeItem('circuits:workspaces:v1');localStorage.setItem('circuits-project',JSON.stringify(p));
 });
 await page.reload();
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('circuits-project')!));
 await page.locator('#tab-schematic').click();
 await page.locator('#schematic-part-focus').selectOption('b1');
 await page.locator('[data-action="schematic-layout-toggle"]').click();
 await page.locator('#schematic-bend-pin').selectOption('positive');
 await page.locator('#schematic-bend-x').fill('451');await page.locator('#schematic-bend-y').fill('245');
 await page.locator('[data-action="schematic-bend-apply"]').click();
 await page.locator('#schematic-bend-pin').selectOption('positive');
 await page.locator('#schematic-bend-via').fill('600,260;720,280');
 await page.locator('[data-action="schematic-bend-via"]').click();
 const svg=page.locator('.schematic-workspace .schematic-svg');
 const handles=svg.locator('.sch-bend-handle[data-bend-kind="stored"][data-bend-part="b1"][data-bend-pin="positive"]');
 await expect(handles).toHaveCount(3);
 const handle=svg.locator('.sch-bend-handle[data-bend-part="b1"][data-bend-pin="positive"][data-schematic-bend-index="1"]');
 await page.locator('.schematic-workspace [data-action="schematic-zoom-in"]').click();
 await page.locator('.schematic-scroll').evaluate(el=>{el.scrollLeft=0;el.scrollTop=0;});
 const before=await saved();
 const coords=(x:number,y:number)=>svg.evaluate((el,p)=>{
  const q=new DOMPoint(p.x,p.y).matrixTransform((el as unknown as SVGSVGElement).getScreenCTM()!);
  return {x:q.x,y:q.y};
 },{x,y});
 const drag=async(x:number,y:number)=>{
  const start=await coords(600,260),end=await coords(x,y);
  expect(await page.evaluate(p=>document.elementFromPoint(p.x,p.y)?.getAttribute('data-schematic-bend-index'),start)).toBe('1');
  await page.mouse.move(start.x,start.y);await page.mouse.down();await page.mouse.move(end.x,end.y,{steps:6});
 };
 await drag(600,270);
 await expect(handle).toHaveAttribute('data-bend-preview','valid');
 await expect(svg.locator('[data-bend-route-preview] [data-route-terminal="b1::positive"]')).toHaveAttribute('d',/L600 270.*L720 280/);
 expect(await saved()).toEqual(before);
 await page.keyboard.press('Escape');await page.mouse.up();expect(await saved()).toEqual(before);
 await drag(600,270);await page.mouse.up();
 const moved=await saved();
 expect(moved.parts[0].schematicBends[0].via).toEqual([{x:600,y:270},{x:720,y:280}]);
 expect(moved.wires).toEqual(before.wires);
 await expect(handle).toHaveAttribute('y','265');
 const point=await coords(600,270);
 await page.mouse.dblclick(point.x,point.y);
 await expect(handles).toHaveCount(2);
 const after=await saved();
 expect(after.parts[0].schematicBends[0]).toEqual({pinId:'positive',x:451,y:245,via:[{x:720,y:280}]});
 expect(after.wires).toEqual(before.wires);
 await page.locator('#tab-circuit').click();await page.locator('.topbar [data-action="undo"]').click();expect(await saved()).toEqual(moved);
 await page.locator('.topbar [data-action="undo"]').click();expect(await saved()).toEqual(before);
 await page.locator('.topbar [data-action="redo"]').click();expect(await saved()).toEqual(moved);
 await page.reload();await page.locator('#tab-schematic').click();await expect(handles).toHaveCount(3);
});

test('drag a routed tail seed to append a waypoint without editing the first',async({page})=>{
 await page.setViewportSize({width:1800,height:1200});
 await page.goto('/');
 await page.evaluate(()=>{
  const p=JSON.parse(localStorage.getItem('circuits-project')!);
  p.parts=p.parts.slice(0,2);p.wires=p.wires.slice(0,1);
  localStorage.removeItem('circuits:workspaces:v1');localStorage.setItem('circuits-project',JSON.stringify(p));
 });
 await page.reload();
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('circuits-project')!));
 await page.locator('#tab-schematic').click();
 await page.locator('#schematic-part-focus').selectOption('b1');
 await page.locator('[data-action="schematic-layout-toggle"]').click();
 await page.locator('#schematic-bend-pin').selectOption('positive');
 await page.locator('#schematic-bend-x').fill('451');await page.locator('#schematic-bend-y').fill('245');
 await page.locator('[data-action="schematic-bend-apply"]').click();
 const svg=page.locator('.schematic-workspace .schematic-svg');
 const handle=svg.locator('.sch-bend-handle[data-bend-part="b1"][data-bend-pin="positive"][data-schematic-bend-index="1"]');
 const preview=svg.locator('[data-bend-route-preview] [data-route-terminal="b1::positive"]');
 await expect(handle).toHaveAttribute('data-bend-kind','seed');
 await page.locator('.schematic-scroll').evaluate(el=>{el.scrollLeft=0;el.scrollTop=0;});
 const before=await saved();
 const x=Number(await handle.getAttribute('x'))+5,y=Number(await handle.getAttribute('y'))+5;
 const coords=(x:number,y:number)=>svg.evaluate((el,p)=>{
  const q=new DOMPoint(p.x,p.y).matrixTransform((el as unknown as SVGSVGElement).getScreenCTM()!);
  return {x:q.x,y:q.y};
 },{x,y});
 const start=await coords(x,y),end=await coords(x,y+20);
 const drag=async()=>{
  expect(await page.evaluate(p=>document.elementFromPoint(p.x,p.y)?.getAttribute('data-schematic-bend-index'),start)).toBe('1');
  await page.mouse.move(start.x,start.y);await page.mouse.down();await page.mouse.move(end.x,end.y,{steps:6});
 };
 await page.mouse.click(start.x,start.y);expect(await saved()).toEqual(before);
 await drag();await expect(handle).toHaveAttribute('data-bend-preview','valid');
 await expect(preview).toHaveCount(1);expect(await saved()).toEqual(before);
 await page.keyboard.press('Escape');await page.mouse.up();expect(await saved()).toEqual(before);
 await drag();const geometry=await preview.getAttribute('d');await page.mouse.up();
 await expect(handle).toHaveAttribute('data-bend-kind','stored');
 const after=await saved();
 expect(after.parts[0].schematicBends).toEqual([{pinId:'positive',x:451,y:245,via:[{x,y:y+20}]}]);
 expect(after.wires).toEqual(before.wires);
 await expect(svg.locator('[data-manual-route-layer] [data-route-terminal="b1::positive"]')).toHaveAttribute('d',geometry!);
 await page.locator('#tab-circuit').click();await page.locator('.topbar [data-action="undo"]').click();expect(await saved()).toEqual(before);
 await page.locator('.topbar [data-action="redo"]').click();expect(await saved()).toEqual(after);
 await page.reload();await page.locator('#tab-schematic').click();await expect(handle).toHaveAttribute('data-bend-kind','stored');
});

test('internal schematic segment grip slides perpendicularly with preview and one undo',async({page})=>{
 await page.setViewportSize({width:1800,height:1200});
 await page.goto('/');
 await page.evaluate(()=>{
  const p=JSON.parse(localStorage.getItem('circuits-project')!);
  p.parts=p.parts.slice(0,2);p.wires=p.wires.slice(0,1);
  localStorage.removeItem('circuits:workspaces:v1');localStorage.setItem('circuits-project',JSON.stringify(p));
 });
 await page.reload();
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('circuits-project')!));
 await page.locator('#tab-schematic').click();
 await page.locator('#schematic-part-focus').selectOption('b1');
 await page.locator('[data-action="schematic-layout-toggle"]').click();
 await page.locator('#schematic-bend-pin').selectOption('positive');
 await page.locator('#schematic-bend-x').fill('451');await page.locator('#schematic-bend-y').fill('245');
 await page.locator('[data-action="schematic-bend-apply"]').click();
 await page.locator('#schematic-bend-pin').selectOption('positive');
 await page.locator('#schematic-bend-via').fill('600,260');
 await page.locator('[data-action="schematic-bend-via"]').click();
 const svg=page.locator('.schematic-workspace .schematic-svg');
 const grip=svg.locator('.sch-segment-handle[data-bend-part="b1"][data-bend-pin="positive"][data-segment-axis="horizontal"][data-segment-bend-index="0"]');
 await expect(grip).toHaveCount(1);
 await page.locator('.schematic-scroll').evaluate(el=>{el.scrollLeft=0;el.scrollTop=0;});
 const before=await saved();
 const coords=(x:number,y:number)=>svg.evaluate((el,p)=>{
  const q=new DOMPoint(p.x,p.y).matrixTransform((el as unknown as SVGSVGElement).getScreenCTM()!);
  return {x:q.x,y:q.y};
 },{x,y});
 const start=await coords(525.5,245),end=await coords(545.5,265);
 const drag=async()=>{
  expect(await page.evaluate(p=>document.elementFromPoint(p.x,p.y)?.getAttribute('data-segment-axis'),start)).toBe('horizontal');
  await page.mouse.move(start.x,start.y);await page.mouse.down();await page.mouse.move(end.x,end.y,{steps:6});
 };
 const preview=svg.locator('[data-bend-route-preview] [data-route-terminal="b1::positive"]');
 await drag();await expect(grip).toHaveAttribute('data-bend-preview','valid');
 await expect(grip).toHaveAttribute('transform','translate(0 20)');
 await expect(preview).toHaveAttribute('d',/L451 265 L600 265 L600 260/);
 expect(await saved()).toEqual(before);
 await page.keyboard.press('Escape');await page.mouse.up();expect(await saved()).toEqual(before);
 await drag();const geometry=await preview.getAttribute('d');await page.mouse.up();
 const after=await saved();
 expect(after.parts[0].schematicBends).toEqual([{pinId:'positive',x:451,y:265,via:[{x:600,y:260}]}]);
 expect(after.wires).toEqual(before.wires);
 await expect(svg.locator('[data-manual-route-layer] [data-route-terminal="b1::positive"]')).toHaveAttribute('d',geometry!);
 await page.locator('#tab-circuit').click();await page.locator('.topbar [data-action="undo"]').click();expect(await saved()).toEqual(before);
 await page.locator('.topbar [data-action="redo"]').click();expect(await saved()).toEqual(after);
 await page.reload();await page.locator('#tab-schematic').click();
 expect(await saved()).toEqual(after);
});


test('single authored entry segment slides horizontally with cancellation and one undo',async({page})=>{
 await page.setViewportSize({width:1800,height:1200});
 await page.goto('/');
 await page.evaluate(()=>{
  const p=JSON.parse(localStorage.getItem('circuits-project')!);
  p.parts=p.parts.slice(0,2);p.wires=p.wires.slice(0,1);
  localStorage.removeItem('circuits:workspaces:v1');localStorage.setItem('circuits-project',JSON.stringify(p));
 });
 await page.reload();
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('circuits-project')!));
 await page.locator('#tab-schematic').click();
 await page.locator('#schematic-part-focus').selectOption('b1');
 await page.locator('[data-action="schematic-layout-toggle"]').click();
 const svg=page.locator('.schematic-workspace .schematic-svg');
 const grip=svg.locator('.sch-segment-handle[data-bend-part="b1"][data-bend-pin="positive"][data-segment-axis="vertical"][data-segment-bend-index="0"]:not([data-segment-kind])');
 await expect(grip).toHaveCount(0);
 await page.locator('#schematic-bend-pin').selectOption('positive');
 await page.locator('#schematic-bend-x').fill('451');await page.locator('#schematic-bend-y').fill('245');
 await page.locator('[data-action="schematic-bend-apply"]').click();
 await expect(grip).toHaveCount(1);
 await page.locator('.schematic-scroll').evaluate(el=>{el.scrollLeft=0;el.scrollTop=0;});
 const before=await saved();
 const x=Number(await grip.getAttribute('x'))+4,y=Number(await grip.getAttribute('y'))+9;
 const coords=(x:number,y:number)=>svg.evaluate((el,p)=>{
  const q=new DOMPoint(p.x,p.y).matrixTransform((el as unknown as SVGSVGElement).getScreenCTM()!);
  return {x:q.x,y:q.y};
 },{x,y});
 const start=await coords(x,y),end=await coords(x+20,y+20);
 const drag=async()=>{
  expect(await page.evaluate(p=>document.elementFromPoint(p.x,p.y)?.getAttribute('data-segment-axis'),start)).toBe('vertical');
  await page.mouse.move(start.x,start.y);await page.mouse.down();await page.mouse.move(end.x,end.y,{steps:6});
 };
 const preview=svg.locator('[data-bend-route-preview] [data-route-terminal="b1::positive"]');
 await drag();await expect(grip).toHaveAttribute('data-bend-preview','valid');
 await expect(grip).toHaveAttribute('transform','translate(20 0)');
 await expect(preview).toHaveAttribute('d',/L471 155 L471 245/);
 expect(await saved()).toEqual(before);
 await page.keyboard.press('Escape');await page.mouse.up();expect(await saved()).toEqual(before);
 await drag();const geometry=await preview.getAttribute('d');await page.mouse.up();
 const after=await saved();
 expect(after.parts[0].schematicBends).toEqual([{pinId:'positive',x:471,y:245}]);
 expect(after.wires).toEqual(before.wires);
 await expect(svg.locator('[data-manual-route-layer] [data-route-terminal="b1::positive"]')).toHaveAttribute('d',geometry!);
 await page.locator('#tab-circuit').click();await page.locator('.topbar [data-action="undo"]').click();expect(await saved()).toEqual(before);
 await page.locator('.topbar [data-action="redo"]').click();expect(await saved()).toEqual(after);
 await page.reload();await page.locator('#tab-schematic').click();expect(await saved()).toEqual(after);
});


test('horizontal schematic tail grip slides independently of append seed with preview and one undo',async({page})=>{
 await page.setViewportSize({width:1800,height:1200});
 await page.goto('/');
 await page.evaluate(()=>{
  const p=JSON.parse(localStorage.getItem('circuits-project')!);
  p.parts=p.parts.slice(0,2);p.wires=p.wires.slice(0,1);
  localStorage.removeItem('circuits:workspaces:v1');localStorage.setItem('circuits-project',JSON.stringify(p));
 });
 await page.reload();
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('circuits-project')!));
 await page.locator('#tab-schematic').click();
 await page.locator('#schematic-part-focus').selectOption('b1');
 await page.locator('[data-action="schematic-layout-toggle"]').click();
 await page.locator('#schematic-bend-pin').selectOption('positive');
 await page.locator('#schematic-bend-x').fill('451');await page.locator('#schematic-bend-y').fill('245');
 await page.locator('[data-action="schematic-bend-apply"]').click();
 await page.locator('#schematic-bend-pin').selectOption('positive');
 await page.locator('#schematic-bend-via').fill('600,260');
 await page.locator('[data-action="schematic-bend-via"]').click();
 const svg=page.locator('.schematic-workspace .schematic-svg');
 const grip=svg.locator('.sch-segment-handle[data-bend-part="b1"][data-bend-pin="positive"][data-segment-axis="horizontal"][data-segment-bend-index="1"]');
 await expect(grip).toHaveCount(1);
 await page.locator('.schematic-scroll').evaluate(el=>{el.scrollLeft=0;el.scrollTop=0;});
 const before=await saved();
 const coords=(x:number,y:number)=>svg.evaluate((el,p)=>{
  const q=new DOMPoint(p.x,p.y).matrixTransform((el as unknown as SVGSVGElement).getScreenCTM()!);
  return {x:q.x,y:q.y};
 },{x,y});
 const seed=svg.locator('.sch-bend-seed[data-bend-part="b1"][data-bend-pin="positive"][data-schematic-bend-index="2"]');
 await expect(seed).toHaveCount(1);
 const x=Number(await grip.getAttribute('x'))+9,y=Number(await grip.getAttribute('y'))+4;
 expect(Math.abs(x-(Number(await seed.getAttribute('x'))+5))).toBeGreaterThanOrEqual(14);
 const start=await coords(x,y),end=await coords(x+20,y+20);
 const drag=async()=>{
  expect(await page.evaluate(p=>document.elementFromPoint(p.x,p.y)?.getAttribute('data-segment-axis'),start)).toBe('horizontal');
  await page.mouse.move(start.x,start.y);await page.mouse.down();await page.mouse.move(end.x,end.y,{steps:6});
 };
 const preview=svg.locator('[data-bend-route-preview] [data-route-terminal="b1::positive"]');
 await drag();await expect(grip).toHaveAttribute('data-bend-preview','valid');
 await expect(grip).toHaveAttribute('transform','translate(0 20)');
 await expect(preview).toHaveAttribute('d',/L451 245 L600 245 L600 280 L\d+ 280/);
 expect(await saved()).toEqual(before);
 await page.keyboard.press('Escape');await page.mouse.up();expect(await saved()).toEqual(before);
 await drag();const geometry=await preview.getAttribute('d');await page.mouse.up();
 const after=await saved();
 expect(after.parts[0].schematicBends).toEqual([{pinId:'positive',x:451,y:245,via:[{x:600,y:280}]}]);
 expect(after.wires).toEqual(before.wires);
 await expect(svg.locator('[data-manual-route-layer] [data-route-terminal="b1::positive"]')).toHaveAttribute('d',geometry!);
 await page.locator('#tab-circuit').click();await page.locator('.topbar [data-action="undo"]').click();expect(await saved()).toEqual(before);
 await page.locator('.topbar [data-action="redo"]').click();expect(await saved()).toEqual(after);
 await page.reload();await page.locator('#tab-schematic').click();
 expect(await saved()).toEqual(after);
});


test('label approach grip previews a perpendicular move and resets independently',async({page})=>{
 await page.setViewportSize({width:1800,height:1200});
 await page.goto('/');
 await page.evaluate(()=>{
  const p=JSON.parse(localStorage.getItem('circuits-project')!);
  p.parts=p.parts.filter((part:any)=>part.id==='b1'||part.id==='bb1');
  p.wires=[{...p.wires[0],to:{componentId:'bb1',pinId:'top-plus-0'}}];
  localStorage.removeItem('circuits:workspaces:v1');localStorage.setItem('circuits-project',JSON.stringify(p));
 });
 await page.reload();
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('circuits-project')!));
 await page.locator('#tab-schematic').click();
 await page.locator('#schematic-part-focus').selectOption('b1');
 await page.locator('[data-action="schematic-layout-toggle"]').click();
 await page.locator('#schematic-bend-pin').selectOption('positive');
 await page.locator('#schematic-bend-x').fill('451');await page.locator('#schematic-bend-y').fill('245');
 await page.locator('[data-action="schematic-bend-apply"]').click();
 const svg=page.locator('.schematic-workspace .schematic-svg');
 const grip=svg.locator('.sch-segment-handle[data-bend-part="b1"][data-bend-pin="positive"][data-segment-kind="approach"]');
 await expect(grip).toHaveCount(1);
 await page.locator('.schematic-scroll').evaluate(el=>{el.scrollLeft=0;el.scrollTop=0;});
 const before=await saved();
 const x=Number(await grip.getAttribute('x'))+4,y=Number(await grip.getAttribute('y'))+9;
 const coords=(x:number,y:number)=>svg.evaluate((el,p)=>{
  const q=new DOMPoint(p.x,p.y).matrixTransform((el as unknown as SVGSVGElement).getScreenCTM()!);
  return {x:q.x,y:q.y};
 },{x,y});
 const start=await coords(x,y);
 expect(await page.evaluate(p=>document.elementFromPoint(p.x,p.y)?.getAttribute('data-segment-kind'),start)).toBe('approach');
 const preview=svg.locator('[data-bend-route-preview] [data-route-terminal="b1::positive"]');
 let delta=0;
 for(const dx of [-10,-20,-30,10,20]){
  const end=await coords(x+dx,y+20);
  await page.mouse.move(start.x,start.y);await page.mouse.down();await page.mouse.move(end.x,end.y,{steps:6});
  if(await grip.getAttribute('data-bend-preview')==='valid'){delta=dx;break;}
  await page.mouse.up();
 }
 expect(delta).not.toBe(0);
 await expect(grip).toHaveAttribute('transform','translate('+delta+' 0)');
 expect(await saved()).toEqual(before);
 const geometry=await preview.getAttribute('d');
 await page.keyboard.press('Escape');await page.mouse.up();expect(await saved()).toEqual(before);
 const end=await coords(x+delta,y+20);
 await page.mouse.move(start.x,start.y);await page.mouse.down();await page.mouse.move(end.x,end.y,{steps:6});await page.mouse.up();
 const after=await saved();
 expect(after.parts[0].schematicBends).toEqual([{pinId:'positive',x:451,y:245,approachX:x+delta}]);
 expect(after.wires).toEqual(before.wires);
 await expect(svg.locator('[data-manual-route-layer] [data-route-terminal="b1::positive"]')).toHaveAttribute('d',geometry!);
 await page.locator('#tab-circuit').click();await page.locator('.topbar [data-action="undo"]').click();expect(await saved()).toEqual(before);
 await page.locator('.topbar [data-action="redo"]').click();expect(await saved()).toEqual(after);
 await page.reload();await page.locator('#tab-schematic').click();
 await page.locator('#schematic-part-focus').selectOption('b1');await page.locator('#schematic-bend-pin').selectOption('positive');
 await page.locator('[data-action="schematic-approach-reset"]').click();expect(await saved()).toEqual(before);
});


test('automatic horizontal corridor drag authors a corner only on release',async({page})=>{
 await page.setViewportSize({width:1800,height:1200});
 await page.goto('/');
 await page.evaluate(()=>{
  const p=JSON.parse(localStorage.getItem('circuits-project')!);
  p.parts=p.parts.filter((part:any)=>part.id==='b1'||part.id==='bb1');
  p.wires=[{...p.wires[0],to:{componentId:'bb1',pinId:'top-plus-0'}}];
  localStorage.removeItem('circuits:workspaces:v1');
  localStorage.setItem('circuits-project',JSON.stringify(p));
  localStorage.setItem('circuits-grid','off');
 });
 await page.reload();
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('circuits-project')!));
 await page.locator('#tab-schematic').click();
 await page.locator('[data-action="schematic-layout-toggle"]').click();
 const svg=page.locator('.schematic-workspace .schematic-svg');
 const grip=svg.locator('.sch-segment-handle[data-bend-part="b1"][data-bend-pin="positive"][data-segment-kind="automatic"]');
 await expect(grip).toHaveCount(0);
 await page.locator('#schematic-part-focus').selectOption('b1');
 await expect(grip).toHaveCount(1);
 await page.locator('.schematic-scroll').evaluate(el=>{el.scrollLeft=0;el.scrollTop=0;});
 const before=await saved();
 const x=Number(await grip.getAttribute('x'))+9,y=Number(await grip.getAttribute('y'))+4;
 const coords=(x:number,y:number)=>svg.evaluate((el,p)=>{
  const q=new DOMPoint(p.x,p.y).matrixTransform((el as unknown as SVGSVGElement).getScreenCTM()!);
  return {x:q.x,y:q.y};
 },{x,y});
 const start=await coords(x,y),end=await coords(x+20,245);
 const drag=async()=>{
  expect(await page.evaluate(p=>document.elementFromPoint(p.x,p.y)?.getAttribute('data-segment-kind'),start)).toBe('automatic');
  await page.mouse.move(start.x,start.y);await page.mouse.down();await page.mouse.move(end.x,end.y,{steps:6});
 };
 await page.mouse.click(start.x,start.y);expect(await saved()).toEqual(before);
 const preview=svg.locator('[data-bend-route-preview] [data-route-terminal="b1::positive"]');
 await drag();await expect(grip).toHaveAttribute('data-bend-preview','valid');
 await expect(preview).toHaveAttribute('d',/L451 245/);
 expect(await saved()).toEqual(before);
 await page.keyboard.press('Escape');await page.mouse.up();expect(await saved()).toEqual(before);
 await drag();const geometry=await preview.getAttribute('d');await page.mouse.up();
 const after=await saved();
 expect(after.parts.find((p:any)=>p.id==='b1').schematicBends).toEqual([{pinId:'positive',x:451,y:245}]);
 expect(after.wires).toEqual(before.wires);
 await expect(grip).toHaveCount(0);
 await expect(svg.locator('[data-manual-route-layer] [data-route-terminal="b1::positive"]')).toHaveAttribute('d',geometry!);
 await page.locator('#tab-circuit').click();await page.locator('.topbar [data-action="undo"]').click();expect(await saved()).toEqual(before);
 await page.locator('.topbar [data-action="redo"]').click();expect(await saved()).toEqual(after);
 await page.reload();await page.locator('#tab-schematic').click();expect(await saved()).toEqual(after);
 await page.locator('#schematic-part-focus').selectOption('b1');
 await page.locator('#schematic-bend-pin').selectOption('positive');
 await page.locator('[data-action="schematic-bend-reset"]').click();expect(await saved()).toEqual(before);
 await expect(grip).toHaveCount(1);
});


test('automatic vertical entry grip slides sideways and commits one reversible corner',async({page})=>{
 await page.setViewportSize({width:1800,height:1200});
 await page.goto('/');
 await page.evaluate(()=>{
  const p=JSON.parse(localStorage.getItem('circuits-project')!);
  p.parts=p.parts.filter((part:any)=>part.id==='b1'||part.id==='bb1');
  p.wires=[{...p.wires[0],to:{componentId:'bb1',pinId:'top-plus-0'}}];
  localStorage.removeItem('circuits:workspaces:v1');localStorage.setItem('circuits-project',JSON.stringify(p));
  localStorage.setItem('circuits-grid','off');
 });
 await page.reload();
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('circuits-project')!));
 await page.locator('#tab-schematic').click();
 await page.locator('[data-action="schematic-layout-toggle"]').click();
 const svg=page.locator('.schematic-workspace .schematic-svg');
 const grip=svg.locator('.sch-segment-handle[data-bend-part="b1"][data-bend-pin="positive"][data-segment-kind="automatic-entry"]');
 await expect(grip).toHaveCount(0);
 await page.locator('#schematic-part-focus').selectOption('b1');
 await expect(grip).toHaveCount(1);
 await page.locator('.schematic-scroll').evaluate(el=>{el.scrollLeft=0;el.scrollTop=0;});
 const before=await saved();
 const committed=svg.locator('[data-manual-route-layer] [data-route-terminal="b1::positive"]');
 const points=(await committed.getAttribute('d'))!.match(/-?\d+(?:\.\d+)?/g)!.map(Number);
 const row=points[5];
 const x=Number(await grip.getAttribute('x'))+4,y=Number(await grip.getAttribute('y'))+9;
 const coords=(x:number,y:number)=>svg.evaluate((el,p)=>{
  const q=new DOMPoint(p.x,p.y).matrixTransform((el as unknown as SVGSVGElement).getScreenCTM()!);
  return {x:q.x,y:q.y};
 },{x,y});
 const start=await coords(x,y),end=await coords(x+20,y+20);
 const drag=async()=>{
  expect(await page.evaluate(p=>document.elementFromPoint(p.x,p.y)?.getAttribute('data-segment-kind'),start)).toBe('automatic-entry');
  await page.mouse.move(start.x,start.y);await page.mouse.down();await page.mouse.move(end.x,end.y,{steps:6});
 };
 const preview=svg.locator('[data-bend-route-preview] [data-route-terminal="b1::positive"]');
 await page.mouse.click(start.x,start.y);expect(await saved()).toEqual(before);
 await drag();await expect(grip).toHaveAttribute('data-bend-preview','valid');
 await expect(grip).toHaveAttribute('transform','translate(20 0)');
 expect(await saved()).toEqual(before);
 await page.keyboard.press('Escape');await page.mouse.up();expect(await saved()).toEqual(before);
 await drag();const geometry=await preview.getAttribute('d');await page.mouse.up();
 const after=await saved();
 expect(after.parts.find((p:any)=>p.id==='b1').schematicBends).toEqual([{pinId:'positive',x:x+20,y:row}]);
 expect(after.wires).toEqual(before.wires);
 await expect(committed).toHaveAttribute('d',geometry!);
 await expect(grip).toHaveCount(0);
 await page.locator('#tab-circuit').click();await page.locator('.topbar [data-action="undo"]').click();expect(await saved()).toEqual(before);
 await page.locator('.topbar [data-action="redo"]').click();expect(await saved()).toEqual(after);
 await page.reload();await page.locator('#tab-schematic').click();expect(await saved()).toEqual(after);
 await page.locator('#schematic-part-focus').selectOption('b1');
 await page.locator('#schematic-bend-pin').selectOption('positive');
 await page.locator('[data-action="schematic-bend-reset"]').click();expect(await saved()).toEqual(before);
 await expect(grip).toHaveCount(1);
});


test('automatic label approach can move directly and reset without a prior corner',async({page})=>{
 await page.setViewportSize({width:1800,height:1200});
 await page.goto('/');
 await page.evaluate(()=>{
  const p=JSON.parse(localStorage.getItem('circuits-project')!);
  p.parts=p.parts.filter((part:any)=>['b1','r1','bb1'].includes(part.id));
  p.wires=[{...p.wires[0],to:{componentId:'bb1',pinId:'top-plus-0'}}];
  p.parts.find((part:any)=>part.id==='b1').schematicPosition={x:38,y:300};
  p.parts.find((part:any)=>part.id==='r1').schematicPosition={x:500,y:93};
  localStorage.removeItem('circuits:workspaces:v1');
  localStorage.setItem('circuits-project',JSON.stringify(p));
  localStorage.setItem('circuits-grid','off');
 });
 await page.reload();
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('circuits-project')!));
 await page.locator('#tab-schematic').click();
 await page.locator('#schematic-part-focus').selectOption('b1');
 await page.locator('.schematic-scroll').evaluate(el=>{el.scrollLeft=0;el.scrollTop=0;});
 const svg=page.locator('.schematic-workspace .schematic-svg');
 const grip=svg.locator('.sch-segment-handle[data-bend-part="b1"][data-bend-pin="positive"][data-segment-kind="approach"]');
 const committed=svg.locator('[data-manual-route-layer] [data-route-terminal="b1::positive"]');
 const preview=svg.locator('[data-bend-route-preview] [data-route-terminal="b1::positive"]');
 await expect(grip).toHaveCount(1);
 const before=await saved(),original=await committed.getAttribute('d');
 const x=Number(await grip.getAttribute('x'))+4,y=Number(await grip.getAttribute('y'))+9;
 const coords=(x:number,y:number)=>svg.evaluate((el,p)=>{
  const q=new DOMPoint(p.x,p.y).matrixTransform((el as unknown as SVGSVGElement).getScreenCTM()!);
  return {x:q.x,y:q.y};
 },{x,y});
 const start=await coords(x,y),end=await coords(x-20,y+20);
 const drag=async()=>{
  expect(await page.evaluate(p=>document.elementFromPoint(p.x,p.y)?.getAttribute('data-segment-kind'),start)).toBe('approach');
  await page.mouse.move(start.x,start.y);await page.mouse.down();await page.mouse.move(end.x,end.y,{steps:6});
 };
 await drag();await expect(grip).toHaveAttribute('data-bend-preview','valid');
 await expect(grip).toHaveAttribute('transform','translate(-20 0)');
 expect(await saved()).toEqual(before);
 await page.keyboard.press('Escape');await page.mouse.up();expect(await saved()).toEqual(before);
 await drag();const geometry=await preview.getAttribute('d');await page.mouse.up();
 const after=await saved();expect(after.wires).toEqual(before.wires);
 expect(after.parts.find((p:any)=>p.id==='b1').schematicBends[0].approachX).toBe(x-20);
 await expect(committed).toHaveAttribute('d',geometry!);
 await page.locator('#tab-circuit').click();await page.locator('.topbar [data-action="undo"]').click();expect(await saved()).toEqual(before);
 await page.locator('.topbar [data-action="redo"]').click();expect(await saved()).toEqual(after);
 await page.reload();await page.locator('#tab-schematic').click();await expect(committed).toHaveAttribute('d',geometry!);
 await page.locator('#schematic-part-focus').selectOption('b1');await page.locator('#schematic-bend-pin').selectOption('positive');
 await page.locator('[data-action="schematic-approach-reset"]').click();expect(await saved()).toEqual(before);
 await expect(committed).toHaveAttribute('d',original!);
});


test('shared net approach inspector moves two terminal routes as one undoable edit',async({page})=>{
 await page.setViewportSize({width:1800,height:1200});
 await page.goto('/');
 await page.evaluate(()=>{
  const p=JSON.parse(localStorage.getItem('circuits-project')!);
  p.parts=p.parts.slice(0,2);p.wires=p.wires.slice(0,1);
  // Force a shared final vertical lane using a real unconnected obstacle.
  p.parts[0].schematicPosition={x:38,y:300};p.parts[1].schematicPosition={x:38,y:500};
  p.parts.push({...p.parts[1],id:'r2',x:700,y:430,schematicPosition:{x:450,y:150}});
  localStorage.removeItem('circuits:workspaces:v1');
  localStorage.setItem('circuits-project',JSON.stringify(p));
 });
 await page.reload();
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('circuits-project')!));
 const before=await saved();
 await page.locator('#tab-schematic').click();
 const focus=page.locator('#schematic-net-focus');
 const net=await focus.locator('option:not([value=""])').first().getAttribute('value');
 expect(net).toBeTruthy();await focus.selectOption(net!);
 const lane=page.locator('#schematic-shared-lane'),x=page.locator('#schematic-shared-x');
 const move=page.locator('[data-action="schematic-shared-move"]');
 await expect(lane.locator('option')).toHaveCount(1);
 await expect(lane.locator('option')).toContainText('2 个引脚');
 const original=Number(await lane.inputValue());expect(original).toBe(912);
 await x.fill('1');await move.click();
 await expect(page.locator('#schematic-shared-status')).toContainText('未修改工程');
 expect(await saved()).toEqual(before);
 await x.fill(String(original-20));await move.click();
 await expect(page.locator('#schematic-shared-status')).toContainText('已平移共享通道');
 const after=await saved();
 expect(after.wires).toEqual(before.wires);
 expect(after.parts.slice(0,2).map((p:any)=>p.schematicBends?.[0]?.approachX)).toEqual([original-20,original-20]);
 expect(after.parts[2]).toEqual(before.parts[2]);
 await page.locator('[data-action="run"]').click();await expect(move).toBeDisabled();
 await page.locator('[data-action="run"]').click();
 await page.locator('#tab-circuit').click();await page.locator('.topbar [data-action="undo"]').click();expect(await saved()).toEqual(before);
 await page.locator('.topbar [data-action="redo"]').click();expect(await saved()).toEqual(after);
 await page.reload();expect(await saved()).toEqual(after);
});

test('shared approach grip previews all member routes, cancels and commits one visual edit',async({page})=>{
 await page.setViewportSize({width:1800,height:1200});
 await page.goto('/');
 await page.evaluate(()=>{
  const p=JSON.parse(localStorage.getItem('circuits-project')!);
  p.parts=p.parts.slice(0,2);p.wires=p.wires.slice(0,1);
  // Force a shared final vertical lane using a real unconnected obstacle.
  p.parts[0].schematicPosition={x:38,y:300};p.parts[1].schematicPosition={x:38,y:500};
  p.parts.push({...p.parts[1],id:'r2',x:700,y:430,schematicPosition:{x:450,y:150}});
  localStorage.removeItem('circuits:workspaces:v1');localStorage.setItem('circuits-project',JSON.stringify(p));
 });
 await page.reload();
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('circuits-project')!));
 const before=await saved();
 await page.locator('#tab-schematic').click();
 const svg=page.locator('.schematic-workspace .schematic-svg');
 const grip=svg.locator('[data-segment-kind="shared-approach"]');
 await expect(grip).toHaveCount(0);
 const focus=page.locator('#schematic-net-focus');
 const net=await focus.locator('option:not([value=""])').first().getAttribute('value');
 expect(net).toBeTruthy();await focus.selectOption(net!);
 await expect(grip).toHaveCount(1);
 await page.locator('.schematic-scroll').evaluate(el=>{el.scrollLeft=0;el.scrollTop=0;});
 const x=Number(await grip.getAttribute('data-shared-x')),y=Number(await grip.getAttribute('y'))+9;
 expect(x).toBe(912);
 const coords=(x:number,y:number)=>svg.evaluate((el,p)=>{
  const q=new DOMPoint(p.x,p.y).matrixTransform((el as unknown as SVGSVGElement).getScreenCTM()!);
  return {x:q.x,y:q.y};
 },{x,y});
 const start=await coords(x,y),end=await coords(x-20,y+20);
 const drag=async()=>{
  expect(await page.evaluate(p=>document.elementFromPoint(p.x,p.y)?.getAttribute('data-segment-kind'),start)).toBe('shared-approach');
  await page.mouse.move(start.x,start.y);await page.mouse.down();
  await page.mouse.move(end.x,end.y,{steps:6});
 };
 const preview=svg.locator('[data-bend-route-preview] [data-route-terminal]');
 const committed=svg.locator('[data-manual-route-layer] [data-route-terminal]');
 const original=await committed.evaluateAll(nodes=>nodes.map(n=>n.getAttribute('d')));
 await drag();await expect(grip).toHaveAttribute('data-bend-preview','valid');
 await expect(grip).toHaveAttribute('transform','translate(-20 0)');
 await expect(preview).toHaveCount(2);
 const geometries=await preview.evaluateAll(nodes=>nodes.map(n=>n.getAttribute('d')));
 expect(geometries.every((d,i)=>d!==original[i])).toBe(true);
 expect(await saved()).toEqual(before);
 await page.keyboard.press('Escape');await page.mouse.up();
 await expect(preview).toHaveCount(0);expect(await saved()).toEqual(before);
 expect(await committed.evaluateAll(nodes=>nodes.map(n=>n.getAttribute('d')))).toEqual(original);
 await drag();await page.mouse.up();
 const after=await saved();
 expect(after.wires).toEqual(before.wires);
 expect(after.parts.slice(0,2).map((p:any)=>p.schematicBends?.[0]?.approachX)).toEqual([x-20,x-20]);
 expect(after.parts[2]).toEqual(before.parts[2]);
 expect(await committed.evaluateAll(nodes=>nodes.map(n=>n.getAttribute('d')))).toEqual(geometries);
 await expect(page.locator('#schematic-shared-status')).toContainText('已平移共享通道');
 await page.locator('[data-action="run"]').click();await expect(grip).toHaveCount(0);
 await page.locator('[data-action="run"]').click();
 await page.locator('#tab-circuit').click();await page.locator('.topbar [data-action="undo"]').click();expect(await saved()).toEqual(before);
 await page.locator('.topbar [data-action="redo"]').click();expect(await saved()).toEqual(after);
 await page.reload();expect(await saved()).toEqual(after);
});


test('shared T junction drags the entire lane with preview, cancellation and one undo',async({page})=>{
 await page.setViewportSize({width:1800,height:1200});
 await page.goto('/');
 await page.evaluate(()=>{
  const p=JSON.parse(localStorage.getItem('circuits-project')!);
  p.parts=p.parts.slice(0,2);p.wires=p.wires.slice(0,1);
  // Force a shared final vertical lane using a real unconnected obstacle.
  p.parts[0].schematicPosition={x:38,y:300};p.parts[1].schematicPosition={x:38,y:500};
  p.parts.push({...p.parts[1],id:'r2',x:700,y:430,schematicPosition:{x:450,y:150}});
  localStorage.removeItem('circuits:workspaces:v1');localStorage.setItem('circuits-project',JSON.stringify(p));
 });
 await page.reload();
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('circuits-project')!));
 const before=await saved();
 await page.locator('#tab-schematic').click();
 const svg=page.locator('.schematic-workspace .schematic-svg');
 const grip=svg.locator('[data-segment-kind="shared-junction"]');
 await expect(grip).toHaveCount(0);
 const focus=page.locator('#schematic-net-focus');
 const net=await focus.locator('option:not([value=""])').first().getAttribute('value');
 expect(net).toBeTruthy();await focus.selectOption(net!);
 await expect(grip).toHaveCount(1);
 await page.locator('.schematic-scroll').evaluate(el=>{el.scrollLeft=0;el.scrollTop=0;});
 const x=Number(await grip.getAttribute('data-shared-x')),y=Number(await grip.getAttribute('y'))+6;
 expect(x).toBe(912);expect(y).toBe(362);
 const coords=(x:number,y:number)=>svg.evaluate((el,p)=>{
  const q=new DOMPoint(p.x,p.y).matrixTransform((el as unknown as SVGSVGElement).getScreenCTM()!);
  return {x:q.x,y:q.y};
 },{x,y});
 const start=await coords(x,y),end=await coords(x-20,y+20);
 const drag=async()=>{
  expect(await page.evaluate(p=>document.elementFromPoint(p.x,p.y)?.getAttribute('data-segment-kind'),start)).toBe('shared-junction');
  await page.mouse.move(start.x,start.y);await page.mouse.down();
  await page.mouse.move(end.x,end.y,{steps:6});
 };
 const preview=svg.locator('[data-bend-route-preview] [data-route-terminal]');
 const committed=svg.locator('[data-manual-route-layer] [data-route-terminal]');
 const original=await committed.evaluateAll(nodes=>nodes.map(n=>n.getAttribute('d')));
 await drag();await expect(grip).toHaveAttribute('data-bend-preview','valid');
 await expect(grip).toHaveAttribute('transform','translate(-20 0)');
 await expect(preview).toHaveCount(2);
 await expect(svg.locator('[data-bend-route-preview] .sch-junction[cx="892"][cy="362"]')).toHaveCount(1);
 const geometries=await preview.evaluateAll(nodes=>nodes.map(n=>n.getAttribute('d')));
 expect(geometries.every((d,i)=>d!==original[i])).toBe(true);
 expect(await saved()).toEqual(before);
 await page.keyboard.press('Escape');await page.mouse.up();
 await expect(preview).toHaveCount(0);expect(await saved()).toEqual(before);
 expect(await committed.evaluateAll(nodes=>nodes.map(n=>n.getAttribute('d')))).toEqual(original);
 await drag();await page.mouse.up();
 const after=await saved();
 expect(after.wires).toEqual(before.wires);
 expect(after.parts.slice(0,2).map((p:any)=>p.schematicBends?.[0]?.approachX)).toEqual([x-20,x-20]);
 expect(after.parts[2]).toEqual(before.parts[2]);
 expect(await committed.evaluateAll(nodes=>nodes.map(n=>n.getAttribute('d')))).toEqual(geometries);
 await expect(svg.locator('[data-manual-route-layer] .sch-junction[cx="892"][cy="362"]')).toHaveCount(1);
 await expect(page.locator('#schematic-shared-status')).toContainText('已平移共享通道');
 await page.locator('[data-action="run"]').click();await expect(grip).toHaveCount(0);
 await page.locator('[data-action="run"]').click();
 await page.locator('#tab-circuit').click();await page.locator('.topbar [data-action="undo"]').click();expect(await saved()).toEqual(before);
 await page.locator('.topbar [data-action="redo"]').click();expect(await saved()).toEqual(after);
 await page.reload();expect(await saved()).toEqual(after);
});


test('shared horizontal row numeric editor commits once and preserves physical wires',async({page})=>{
 await page.goto('/');
 await page.evaluate(()=>{
  const p=JSON.parse(localStorage.getItem('circuits-project')!);
  p.parts=p.parts.slice(0,2);p.wires=p.wires.slice(0,1);
  p.parts[0].schematicPosition={x:38,y:300};p.parts[1].schematicPosition={x:38,y:500};
  p.parts.push({...p.parts[1],id:'r2',x:700,y:430,schematicPosition:{x:450,y:150}});
  const pin=(id:string)=>[p.wires[0].from,p.wires[0].to].find(e=>e.componentId===id).pinId;
  p.parts[0].schematicBends=[{pinId:pin('b1'),x:451,y:450,approachX:912}];
  p.parts[1].schematicBends=[{pinId:pin('r1'),x:475,y:450,approachX:912}];
  localStorage.removeItem('circuits:workspaces:v1');localStorage.setItem('circuits-project',JSON.stringify(p));
 });
 await page.reload();
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('circuits-project')!));
 const before=await saved();
 await page.locator('#tab-schematic').click();
 const focus=page.locator('#schematic-net-focus');
 const net=await focus.locator('option:not([value=""])').first().getAttribute('value');
 expect(net).toBeTruthy();await focus.selectOption(net!);
 const row=page.locator('#schematic-shared-row'),y=page.locator('#schematic-shared-y');
 const move=page.locator('[data-action="schematic-shared-row-move"]');
 const status=page.locator('#schematic-shared-row-status');
 await expect(row.locator('option')).toHaveCount(1);await expect(row).toHaveValue('450');
 await y.fill('1');await move.click();await expect(status).toContainText('未修改工程');expect(await saved()).toEqual(before);
 await y.fill('450');await move.click();await expect(status).toContainText('没有需要保存');expect(await saved()).toEqual(before);
 await y.fill('460');await move.click();await expect(status).toContainText('已平移共享水平通道');
 const after=await saved();expect(after.wires).toEqual(before.wires);expect(after.parts[2]).toEqual(before.parts[2]);
 expect(after.parts.slice(0,2).map((p:any)=>p.schematicBends[0].y)).toEqual([460,460]);
 await expect(row).toHaveValue('460');
 await page.locator('[data-action="run"]').click();await expect(move).toBeDisabled();
 await page.locator('[data-action="run"]').click();
 await page.locator('#tab-circuit').click();await page.locator('.topbar [data-action="undo"]').click();expect(await saved()).toEqual(before);
 await page.locator('.topbar [data-action="redo"]').click();expect(await saved()).toEqual(after);
 await page.reload();expect(await saved()).toEqual(after);
});

test('shared horizontal grip previews and moves all row members with one undo',async({page})=>{
 await page.setViewportSize({width:1800,height:1200});
 await page.goto('/');
 await page.evaluate(()=>{
  const p=JSON.parse(localStorage.getItem('circuits-project')!);
  p.parts=p.parts.slice(0,2);p.wires=p.wires.slice(0,1);
  p.parts[0].schematicPosition={x:38,y:300};p.parts[1].schematicPosition={x:38,y:500};
  p.parts.push({...p.parts[1],id:'r2',x:700,y:430,schematicPosition:{x:450,y:150}});
  const pin=(id:string)=>[p.wires[0].from,p.wires[0].to].find(e=>e.componentId===id).pinId;
  p.parts[0].schematicBends=[{pinId:pin('b1'),x:451,y:450,approachX:912}];
  p.parts[1].schematicBends=[{pinId:pin('r1'),x:475,y:450,approachX:912}];
  localStorage.removeItem('circuits:workspaces:v1');localStorage.setItem('circuits-project',JSON.stringify(p));
 });
 await page.reload();
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('circuits-project')!));
 const before=await saved();
 await page.locator('#tab-schematic').click();
 const svg=page.locator('.schematic-workspace .schematic-svg');
 const grip=svg.locator('[data-segment-kind="shared-row"]');
 await expect(grip).toHaveCount(0);
 const focus=page.locator('#schematic-net-focus');
 const net=await focus.locator('option:not([value=""])').first().getAttribute('value');
 expect(net).toBeTruthy();await focus.selectOption(net!);
 await expect(grip).toHaveCount(1);
 await page.locator('.schematic-scroll').evaluate(el=>{el.scrollLeft=0;el.scrollTop=0;});
 const x=Number(await grip.getAttribute('x'))+9,y=Number(await grip.getAttribute('data-shared-y'));
 expect(y).toBe(450);
 const coords=(x:number,y:number)=>svg.evaluate((el,p)=>{
  const q=new DOMPoint(p.x,p.y).matrixTransform((el as unknown as SVGSVGElement).getScreenCTM()!);
  return {x:q.x,y:q.y};
 },{x,y});
 const start=await coords(x,y),end=await coords(x+20,y+10);
 const drag=async()=>{
  expect(await page.evaluate(p=>document.elementFromPoint(p.x,p.y)?.getAttribute('data-segment-kind'),start)).toBe('shared-row');
  await page.mouse.move(start.x,start.y);await page.mouse.down();
  await page.mouse.move(end.x,end.y,{steps:6});
 };
 const preview=svg.locator('[data-bend-route-preview] [data-route-terminal]');
 const committed=svg.locator('[data-manual-route-layer] [data-route-terminal]');
 const original=await committed.evaluateAll(nodes=>nodes.map(n=>n.getAttribute('d')));
 await drag();await expect(grip).toHaveAttribute('data-bend-preview','valid');
 await expect(grip).toHaveAttribute('transform','translate(0 10)');
 await expect(preview).toHaveCount(2);
 const geometries=await preview.evaluateAll(nodes=>nodes.map(n=>n.getAttribute('d')));
 expect(geometries.every((d,i)=>d!==original[i])).toBe(true);
 expect(await saved()).toEqual(before);
 await page.keyboard.press('Escape');await page.mouse.up();
 await expect(preview).toHaveCount(0);expect(await saved()).toEqual(before);
 expect(await committed.evaluateAll(nodes=>nodes.map(n=>n.getAttribute('d')))).toEqual(original);
 await drag();await page.mouse.up();
 const after=await saved();
 expect(after.wires).toEqual(before.wires);expect(after.parts[2]).toEqual(before.parts[2]);
 expect(after.parts.slice(0,2).map((p:any)=>p.schematicBends[0].y)).toEqual([460,460]);
 expect(await committed.evaluateAll(nodes=>nodes.map(n=>n.getAttribute('d')))).toEqual(geometries);
 await expect(page.locator('#schematic-shared-row-status')).toContainText('已平移共享水平通道');
 await page.locator('[data-action="run"]').click();await expect(grip).toHaveCount(0);
 await page.locator('[data-action="run"]').click();
 await page.locator('#tab-circuit').click();await page.locator('.topbar [data-action="undo"]').click();expect(await saved()).toEqual(before);
 await page.locator('.topbar [data-action="redo"]').click();expect(await saved()).toEqual(after);
 await page.reload();expect(await saved()).toEqual(after);
});
