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
 const socket=(hole:string)=>page.locator('.breadboard-sockets[data-part="board"] .pin[data-pin="'+hole+'"]');
 await expect(socket('hole-a-0')).toHaveAttribute('data-socket-occupancy','occupied');
 await expect(socket('hole-a-0')).toHaveCSS('fill','rgb(25, 189, 137)');
 await expect(socket('hole-a-8')).toHaveAttribute('data-socket-occupancy','occupied');
 await expect(socket('hole-a-6')).toHaveAttribute('data-socket-occupancy','occupied');
 await expect(socket('hole-b-8')).toHaveAttribute('data-socket-occupancy','available');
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
 await expect(socket('hole-a-0')).toHaveAttribute('data-socket-occupancy','occupied');
 await expect(socket('hole-a-8')).toHaveAttribute('data-socket-occupancy','available');
 await select('l');
 await expect(page.locator('.inspector')).toContainText('面包板接触 2/2');
 await expect(page.locator('[data-breadboard-conflict]')).toHaveCount(0);
 await page.locator('.topbar [data-action="undo"]').click();
 expect(await saved()).toEqual(original);
 await expect(socket('hole-a-8')).toHaveAttribute('data-socket-occupancy','occupied');
 await page.reload();
 expect(await saved()).toEqual(original);
 await expect(socket('hole-a-8')).toHaveAttribute('data-socket-occupancy','occupied');
 await select('l');
 await expect(page.locator('[data-breadboard-conflict]')).toBeVisible();
});

test('single LED drag shows contact candidates without storing them and Escape clears preview',async({page})=>{
 await page.setViewportSize({width:1440,height:1000});
 await page.goto('/');
 const parts=[
  {id:'board',kind:'breadboard',x:480,y:470,rotation:0},
  {id:'l',kind:'led',x:308,y:472,rotation:0},
  {id:'r',kind:'resistor',x:508,y:507,rotation:0,value:330}
 ];
 const insertions=[
  {componentId:'r',pinId:'a',boardId:'board',holeId:'hole-a-0'},
  {componentId:'r',pinId:'b',boardId:'board',holeId:'hole-a-8'}
 ];
 await page.locator('#file').setInputFiles({name:'socket-preview.json',mimeType:'application/json',
  buffer:Buffer.from(JSON.stringify({schemaVersion:2,name:'Socket preview',parts,wires:[],code:'',insertions}))});
 const saved=()=>page.evaluate(()=>localStorage.getItem('circuits-project'));
 const original=await saved();
 const points=await page.evaluate(()=>{
   const svg=document.querySelector<SVGSVGElement>('#board')!;
   const scene=document.querySelector<SVGGElement>('#scene')!;
   const screen=(x:number,y:number)=>{
    const p=svg.createSVGPoint();p.x=x;p.y=y;
    const q=p.matrixTransform(scene.getScreenCTM()!);return {x:q.x,y:q.y};
   };
   return {start:screen(363,515),end:screen(563,515)};
 });
 await page.mouse.move(points.start.x,points.start.y);await page.mouse.down();
 await page.mouse.move(points.end.x,points.end.y,{steps:12});
 const conflict=page.locator('[data-insertion-preview="conflict"][data-preview-hole="hole-a-0"]');
 const free=page.locator('[data-insertion-preview="available"][data-preview-hole="hole-a-6"]');
 await expect(conflict).toHaveCount(1);await expect(free).toHaveCount(1);
 await expect(conflict).toHaveAttribute('pointer-events','none');
 expect(await saved()).toBe(original);
 await page.keyboard.press('Escape');await page.mouse.up();
 await expect(page.locator('[data-insertion-preview]')).toHaveCount(0);
 expect(await saved()).toBe(original);
 await page.mouse.move(points.start.x,points.start.y);await page.mouse.down();
 await page.mouse.move(points.end.x,points.end.y,{steps:12});
 await expect(conflict).toHaveCount(1);
 await page.mouse.up();
 await expect(page.locator('[data-insertion-preview]')).toHaveCount(0);
 const after=JSON.parse((await saved())!);
 expect(after.insertions.filter((i:{holeId:string})=>i.holeId==='hole-a-0')).toEqual([insertions[0]]);
 await page.locator('.topbar [data-action="undo"]').click();
 expect(await saved()).toBe(original);
});
