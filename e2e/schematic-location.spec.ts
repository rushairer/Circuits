import {test,expect} from '@playwright/test';

test('locate a schematic net in the circuit without selecting editable wires or changing persistence',async({page})=>{
 await page.goto('/');
 const before=await page.evaluate(()=>localStorage.getItem('circuits-project'));
 await page.locator('#tab-schematic').click();
 const picker=page.locator('#schematic-net-focus'),locate=page.locator('[data-action="schematic-locate-net"]');
 await expect(locate).toBeDisabled();
 const net=await page.locator('[data-terminal="r1::a"]').getAttribute('data-schematic-net');
 await picker.selectOption(net!);
 await locate.click();
 await expect(page.locator('#tab-circuit')).toHaveAttribute('aria-selected','true');
 await expect(page.locator('.wire.net-inspected')).toHaveCount(1);
 await expect(page.locator('.wire[data-wire="w1"]')).toHaveClass(/net-inspected/);
 await expect(page.locator('.pin.net-inspected')).toHaveCount(2);
 await expect(page.locator('.pin[data-part="r1"][data-pin="a"]')).toHaveClass(/net-inspected/);
 await expect(page.locator('.endpoint-handle,.bend-handle')).toHaveCount(0);
 await expect(page.locator('.item[aria-pressed="true"]')).toHaveCount(0);
 await page.locator('[data-action="zoom-in"]').click();
 await expect(page.locator('.wire.net-inspected')).toHaveCount(1);
 await page.locator('#tab-schematic').click();
 await expect(picker).toHaveValue(net!);
 await locate.click();
 await page.locator('[data-action="clear-net-inspection"]').click();
 await expect(page.locator('.net-inspected')).toHaveCount(0);
 await expect(page.locator('[data-action="undo"]')).toBeDisabled();
 expect(await page.evaluate(()=>localStorage.getItem('circuits-project'))).toBe(before);
});

test('physical net highlights internally joined rail holes and clears after an actual edit',async({page})=>{
 await page.goto('/');
 const parts=[{id:'bb',kind:'breadboard',x:200,y:400,rotation:0},
  {id:'r',kind:'resistor',x:100,y:100,rotation:0,value:330},
  {id:'other',kind:'resistor',x:500,y:100,rotation:0,value:330}];
 const wires=[{id:'w1',from:{componentId:'r',pinId:'a'},to:{componentId:'bb',pinId:'top-plus-0'},color:'#35b65d'},
  {id:'w2',from:{componentId:'other',pinId:'a'},to:{componentId:'bb',pinId:'top-plus-11'},color:'#35b65d'}];
 await page.locator('#file').setInputFiles({name:'rail.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({schemaVersion:2,name:'Rail',parts,wires,code:''}))});
 await expect(page.locator('#name')).toHaveValue('Rail');
 await page.locator('#tab-schematic').click();
 const id=await page.locator('[data-terminal="r::a"]').getAttribute('data-schematic-net');
 await page.locator('#schematic-net-focus').selectOption(id!);
 await page.locator('[data-action="schematic-locate-net"]').click();
 await expect(page.locator('.pin.net-inspected')).toHaveCount(12);
 await expect(page.locator('.pin[data-part="bb"][data-pin="top-plus-7"]')).toHaveClass(/net-inspected/);
 await expect(page.locator('.pin[data-part="bb"][data-pin="top-plus-11"]')).not.toHaveClass(/net-inspected/);
 await expect(page.locator('.wire[data-wire="w2"]')).not.toHaveClass(/net-inspected/);
 await page.locator('[data-action="select-all"]').click();
 // Both the toolbar and multi-selection inspector expose Rotate. Use the
 // explicitly intended toolbar command rather than an ambiguous locator.
 await page.locator('.topbar [data-action="rotate"]').click();
 await expect.poll(()=>page.evaluate(()=>{
   const saved=JSON.parse(localStorage.getItem('circuits-project')??'null');
   return saved?.parts.map((part:{rotation:number})=>part.rotation);
 })).toEqual([90,90,90]);
 await expect(page.locator('.net-inspected')).toHaveCount(0);
 await expect(page.locator('[data-action="clear-net-inspection"]')).toHaveCount(0);
});
