import { test, expect } from '@playwright/test';

test('occupied breadboard lead warns, releases on removal, and restores on undo/reload',async({page})=>{
 await page.setViewportSize({width:1440,height:1000});
 await page.goto('/');
 const parts=[
  {id:'board',kind:'breadboard',x:480,y:470,rotation:0},
  {id:'l',kind:'led',x:508,y:472,rotation:0},
  {id:'r',kind:'resistor',x:508,y:507,rotation:0,value:330}
 ];
 const insertions=[
  {componentId:'r',pinId:'a',boardId:'board',holeId:'hole-a-0'},
  {componentId:'r',pinId:'b',boardId:'board',holeId:'hole-a-8'}
 ];
 await page.locator('#file').setInputFiles({name:'occupied-socket.json',mimeType:'application/json',
  buffer:Buffer.from(JSON.stringify({schemaVersion:2,name:'Occupied socket',parts,wires:[],code:'',insertions}))});
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('circuits-project')!));
 const contact=(doc:{insertions:{componentId:string,pinId:string,holeId:string}[]},id:string,pin:string)=>
  doc.insertions.find(i=>i.componentId===id&&i.pinId===pin)?.holeId;
 const select=async(id:string)=>{
  await page.locator('.item[data-part="'+id+'"]').focus();
  await page.keyboard.press('Enter');
 };
 const original=await saved();
 expect(contact(original,'r','a')).toBe('hole-a-0');
 expect(contact(original,'l','anode')).toBeUndefined();
 expect(contact(original,'l','cathode')).toBe('hole-a-6');
 await select('l');
 await expect(page.locator('.inspector')).toContainText('面包板接触 1/2');
 await expect(page.locator('[data-breadboard-conflict]')).toContainText('插孔已被其他元件引脚占用');
 await select('r');
 await expect(page.locator('[data-breadboard-conflict]')).toHaveCount(0);
 await page.locator('.topbar [data-action="delete"]').click();
 expect(contact(await saved(),'l','anode')).toBe('hole-a-0');
 await select('l');
 await expect(page.locator('.inspector')).toContainText('面包板接触 2/2');
 await expect(page.locator('[data-breadboard-conflict]')).toHaveCount(0);
 await page.locator('.topbar [data-action="undo"]').click();
 expect(await saved()).toEqual(original);
 await page.reload();
 expect(await saved()).toEqual(original);
 await select('l');
 await expect(page.locator('[data-breadboard-conflict]')).toBeVisible();
});
