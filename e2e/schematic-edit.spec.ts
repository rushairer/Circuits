import {test,expect} from '@playwright/test';

test('explicit schematic connection creates one real wire and shares circuit undo/redo',async({page})=>{
 await page.goto('/');
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('circuits-project')!));
 const before=await read();
 await page.locator('#tab-schematic').click();
 await page.locator('.schematic-connect summary').click();
 const from=page.locator('#schematic-connect-from'),to=page.locator('#schematic-connect-to');
 const connect=page.locator('[data-action="schematic-connect"]');
 await from.selectOption('r1::a');await to.selectOption('b1::positive');
 await connect.click();
 await expect(page.locator('#schematic-connect-status')).toContainText('同一电气网络');
 expect(await read()).toEqual(before);
 await from.selectOption('a1::d13');await to.selectOption('r1::a');
 expect(await read()).toEqual(before);
 await connect.click();
 await expect(page.locator('#schematic-connect-status')).toContainText('已创建实际导线');
 const after=await read(),wire=after.wires.at(-1);
 expect(after.wires).toHaveLength(before.wires.length+1);
 expect(wire.from).toEqual({componentId:'a1',pinId:'d13'});
 expect(wire.to).toEqual({componentId:'r1',pinId:'a'});
 expect(wire.autoAvoid).toBe(true);
 const net=await page.locator('[data-terminal="r1::a"]').getAttribute('data-schematic-net');
 await expect(page.locator('[data-terminal="a1::d13"]')).toHaveAttribute('data-schematic-net',net!);
 await page.locator('#tab-circuit').click();
 await expect(page.locator('.wire[data-wire="'+wire.id+'"]')).toHaveCount(1);
 await page.locator('.topbar [data-action="undo"]').click();
 expect(await read()).toEqual(before);
 await page.locator('.topbar [data-action="redo"]').click();
 expect(await read()).toEqual(after);
 await page.reload();
 expect(await read()).toEqual(after);
});

test('schematic connection is disabled while simulation runs and absent from legacy viewer',async({page})=>{
 await page.goto('/');
 await page.locator('[data-action="run"]').click();
 await page.locator('#tab-schematic').click();
 await page.locator('.schematic-connect summary').click();
 await expect(page.locator('[data-action="schematic-connect"]')).toBeDisabled();
 await expect(page.locator('#schematic-connect-from')).toBeDisabled();
 await page.locator('[data-action="run"]').click();
 await page.locator('.schematic-connect summary').click();
 await expect(page.locator('[data-action="schematic-connect"]')).toBeEnabled();
 await page.locator('[data-action="schematic-open"]').click();
 await expect(page.locator('.schematic-dialog')).toBeVisible();
 await expect(page.locator('.schematic-connect')).toHaveCount(0);
});

test('visual terminal picking is a cancellable draft, survives zoom and commits through canonical editor',async({page})=>{
 await page.goto('/');
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('circuits-project')!));
 const before=await read();
 await page.locator('#tab-schematic').click();
 const svg=page.locator('.schematic-svg'),editor=page.locator('.schematic-connect');
 const from=page.locator('#schematic-connect-from'),to=page.locator('#schematic-connect-to');
 const source=svg.locator('[data-terminal="a1::d13"] .sch-terminal-picker');
 const target=svg.locator('[data-terminal="r1::a"] .sch-terminal-picker');
 await expect(svg.locator('.sch-terminal-picker')).toHaveCount(0);
 await editor.locator('summary').click();
 await expect(source).toBeVisible();await source.click();
 await expect(from).toHaveValue('a1::d13');
 await expect(source).toHaveAttribute('data-pick-state','from');
 await target.click();await expect(to).toHaveValue('r1::a');
 await expect(target).toHaveAttribute('data-pick-state','to');
 expect(await read()).toEqual(before);
 await page.locator('.schematic-workspace [data-action="schematic-zoom-in"]').click();
 await expect(from).toHaveValue('a1::d13');await expect(to).toHaveValue('r1::a');
 await expect(source).toHaveAttribute('data-pick-state','from');
 await editor.locator('summary').click();
 await expect(svg.locator('.sch-terminal-picker')).toHaveCount(0);
 await editor.locator('summary').click();
 await expect(from).toHaveValue('');await expect(to).toHaveValue('');
 await source.click();await target.click();
 await page.locator('[data-action="schematic-connect-clear"]').click();
 await expect(from).toHaveValue('');await expect(to).toHaveValue('');
 await source.click();await to.selectOption('r1::a');
 await expect(target).toHaveAttribute('data-pick-state','to');
 const dl=page.waitForEvent('download');
 await page.locator('.schematic-workspace [data-action="schematic-export"]').click();
 const {readFile}=await import('node:fs/promises');
 const content=await readFile((await (await dl).path())!,'utf8');
 expect(content).not.toContain('sch-terminal-picker');
 expect(content).not.toContain('data-schematic-picking');
 await page.locator('[data-action="schematic-connect"]').click();
 await expect(page.locator('#schematic-connect-status')).toContainText('已创建实际导线');
 const after=await read();
 expect(after.wires).toHaveLength(before.wires.length+1);
 expect(after.wires.at(-1).from).toEqual({componentId:'a1',pinId:'d13'});
 expect(after.wires.at(-1).to).toEqual({componentId:'r1',pinId:'a'});
 await page.locator('#tab-circuit').click();
 await page.locator('.topbar [data-action="undo"]').click();
 expect(await read()).toEqual(before);
});

test('topology schematic marks actual symbol leads and disables pick mode while simulating',async({page})=>{
 await page.goto('/');
 const parts=[{id:'bat',kind:'battery',x:0,y:0,rotation:0,value:9},{id:'r',kind:'resistor',x:200,y:100,rotation:0,value:330}];
 const wires=[{id:'w1',from:{componentId:'bat',pinId:'positive'},to:{componentId:'r',pinId:'a'},color:'#35b65d'},
 {id:'w2',from:{componentId:'r',pinId:'b'},to:{componentId:'bat',pinId:'negative'},color:'#35b65d'}];
 await page.locator('#file').setInputFiles({name:'pick-branches.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({schemaVersion:2,name:'Pick branches',parts,wires,code:''}))});
 await page.locator('#tab-schematic').click();
 const svg=page.locator('.schematic-svg');
 await expect(svg).toHaveAttribute('data-schematic-route-mode','branches');
 await page.locator('.schematic-connect summary').click();
 await expect(svg.locator('.sch-terminal-picker')).toHaveCount(4);
 const marker=svg.locator('[data-terminal="r::a"] .sch-terminal-picker');
 await marker.click();await expect(page.locator('#schematic-connect-from')).toHaveValue('r::a');
 await page.locator('[data-action="run"]').click();
 await page.locator('.schematic-connect summary').click();
 await expect(svg.locator('.sch-terminal-picker')).toHaveCount(0);
 await expect(page.locator('[data-action="schematic-connect"]')).toBeDisabled();
});

test('schematic physical wire editing scopes a net, retargets and deletes only real wire IDs with shared history',async({page})=>{
 await page.goto('/');
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('circuits-project')!));
 const before=await read();
 await page.locator('#tab-schematic').click();
 const editor=page.locator('.schematic-wire-editor'),picker=page.locator('#schematic-wire-id');
 const target=page.locator('#schematic-wire-target'),remove=page.locator('[data-action="schematic-wire-delete"]');
 await editor.locator('summary').click();
 await expect(remove).toBeDisabled();
 const net=await page.locator('[data-terminal="b1::positive"]').getAttribute('data-schematic-net');
 await page.locator('#schematic-net-focus').selectOption(net!);
 await expect(picker.locator('option')).toHaveCount(2);
 await picker.selectOption('w1');await target.selectOption('a1::d13');
 await page.locator('#schematic-wire-side').selectOption('to');
 await page.locator('.schematic-workspace [data-action="schematic-zoom-in"]').click();
 await expect(picker).toHaveValue('w1');await expect(target).toHaveValue('a1::d13');
 expect(await read()).toEqual(before);
 await page.locator('[data-action="schematic-wire-reconnect"]').click();
 await expect(page.locator('#schematic-wire-status')).toContainText('已重接');
 const after=await read();
 expect(after.wires[0]).toEqual({...before.wires[0],to:{componentId:'a1',pinId:'d13'}});
 expect(after.wires.slice(1)).toEqual(before.wires.slice(1));
 await expect(page.locator('#schematic-net-focus')).toHaveValue('');
 await picker.selectOption('w1');await remove.click();
 await expect(page.locator('#schematic-wire-status')).toContainText('已删除');
 const deleted=await read();
 expect(deleted.wires).toEqual(after.wires.slice(1));
 expect(deleted.parts).toEqual(before.parts);
 await page.locator('#tab-circuit').click();
 await page.locator('.topbar [data-action="undo"]').click();expect(await read()).toEqual(after);
 await page.locator('.topbar [data-action="undo"]').click();expect(await read()).toEqual(before);
 await page.locator('.topbar [data-action="redo"]').click();expect(await read()).toEqual(after);
 await page.locator('.topbar [data-action="redo"]').click();expect(await read()).toEqual(deleted);
 await page.reload();expect(await read()).toEqual(deleted);
});
test('physical wire editing cannot change a running simulation or the legacy schematic',async({page})=>{
 await page.goto('/');
 await page.locator('[data-action="run"]').click();
 await page.locator('#tab-schematic').click();
 await page.locator('.schematic-wire-editor summary').click();
 await expect(page.locator('#schematic-wire-id')).toBeDisabled();
 await expect(page.locator('[data-action="schematic-wire-delete"]')).toBeDisabled();
 await expect(page.locator('[data-action="schematic-wire-reconnect"]')).toBeDisabled();
 await page.locator('[data-action="schematic-open"]').click();
 await expect(page.locator('.schematic-wire-editor')).toHaveCount(0);
});

test('schematic marker drag previews without mutation, rejects redundant drops and commits once on release',async({page})=>{
 // Give the diagram enough vertical space for both native pointer targets.
 await page.setViewportSize({width:1440,height:1100});
 await page.goto('/');
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('circuits-project')!));
 const before=await read();
 await page.locator('#tab-schematic').click();
 await page.locator('.schematic-connect summary').click();
 const from=page.locator('#schematic-connect-from'),to=page.locator('#schematic-connect-to');
 const target=page.locator('[data-terminal="r1::a"] .sch-terminal-picker');
 const preview=page.locator('.sch-terminal-drag-preview');
 // At 50%, explicitly bring the two marker centers into the SAME scroll viewport.
 // A bounding box alone can describe an element hidden by overflow.
 await page.locator('[data-action="schematic-zoom-out"]').click();
 await page.locator('[data-action="schematic-zoom-out"]').click();
 const points=async(startKey:string)=>{
  await expect(page.locator('[data-terminal="'+startKey+'"] .sch-terminal-picker')).toBeVisible();await expect(target).toBeVisible();
  return page.evaluate((key)=>{
   const scroll=document.querySelector<HTMLElement>('.schematic-scroll')!;
   const a=document.querySelector<SVGCircleElement>('[data-terminal="'+key+'"] .sch-terminal-picker')!;
   const b=document.querySelector<SVGCircleElement>('[data-terminal="r1::a"] .sch-terminal-picker')!;
   const center=(el:SVGCircleElement)=>{
    const p=new DOMPoint(el.cx.baseVal.value,el.cy.baseVal.value).matrixTransform(el.getScreenCTM()!);
    return {x:Math.round(p.x),y:Math.round(p.y)};
   };
   const v=scroll.getBoundingClientRect(),p=center(a),q=center(b);
   scroll.scrollLeft+=(p.x+q.x)/2-(v.left+v.width/2);
   scroll.scrollTop+=(p.y+q.y)/2-(v.top+v.height/2);
   const start=center(a),end=center(b);
   return {start,end,startHit:document.elementFromPoint(start.x,start.y)===a,
    endHit:document.elementFromPoint(end.x,end.y)===b};
  },startKey);
 };
 const drag=async(startKey='a1::d13')=>{
  const {start,end,startHit,endHit}=await points(startKey);
  expect(startHit,'source marker must receive native pointerdown').toBe(true);
  expect(endHit,'target marker must receive native pointerup').toBe(true);
  await page.mouse.move(start.x,start.y);await page.mouse.down();
  await page.mouse.move(end.x,end.y,{steps:6});
 };
 await drag();
 await expect(preview).toHaveCount(1);
 await expect(preview).toHaveAttribute('data-target-acquired','');
 expect(await read()).toEqual(before);
 await page.keyboard.press('Escape');await page.mouse.up();
 await expect(preview).toHaveCount(0);
 await expect(from).toHaveValue('');await expect(to).toHaveValue('');
 expect(await read()).toEqual(before);
 // The default demo already connects b1::positive and r1::a.
 // A rejected native drop must preserve an unrelated existing form draft.
 await from.selectOption('a1::d13');
 await drag('b1::positive');await expect(preview).toHaveCount(1);
 await page.mouse.up();
 await expect(preview).toHaveCount(0);
 await expect(page.locator('#schematic-connect-status')).toContainText('同一电气网络');
 await expect(from).toHaveValue('a1::d13');await expect(to).toHaveValue('');
 expect(await read()).toEqual(before);
 await drag();await expect(preview).toHaveCount(1);
 await expect(preview).toHaveAttribute('data-target-acquired','');
 expect(await read()).toEqual(before);
 await page.mouse.up();
 await expect(preview).toHaveCount(0);
 await expect(from).toHaveValue('');await expect(to).toHaveValue('');
 await expect(page.locator('#schematic-connect-status')).toContainText('已创建实际导线');
 const after=await read();expect(after.wires).toHaveLength(before.wires.length+1);
 expect(after.wires.at(-1).from).toEqual({componentId:'a1',pinId:'d13'});
 expect(after.wires.at(-1).to).toEqual({componentId:'r1',pinId:'a'});
 expect(after.wires.at(-1).autoAvoid).toBe(true);
 expect(after.wires.slice(0,-1)).toEqual(before.wires);
 expect(after.parts).toEqual(before.parts);
 await page.locator('#tab-circuit').click();await page.locator('.topbar [data-action="undo"]').click();
 expect(await read()).toEqual(before);
 await page.locator('.topbar [data-action="redo"]').click();
 expect(await read()).toEqual(after);
 await page.reload();expect(await read()).toEqual(after);
});
