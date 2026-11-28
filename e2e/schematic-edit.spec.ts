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
