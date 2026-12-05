import {test,expect} from '@playwright/test';

test('literal PWM shows instantaneous GPIO phase and stable averaged LED glow without changing saved project',async({page})=>{
 await page.goto('/');
 const parts=[{id:'uno',kind:'arduino',x:100,y:200,rotation:0},
  {id:'r',kind:'resistor',x:400,y:160,rotation:0,value:330},{id:'l',kind:'led',x:650,y:160,rotation:0}];
 const wire=(id:string,a:string,ap:string,b:string,bp:string)=>({id,from:{componentId:a,pinId:ap},to:{componentId:b,pinId:bp},color:'#35b65d'});
 const wires=[wire('w1','uno','d9','r','a'),wire('w2','r','b','l','anode'),wire('w3','l','cathode','uno','gnd')];
 const code='void setup(){pinMode(9,OUTPUT);}void loop(){analogWrite(9,128);delay(10);digitalWrite(9,LOW);delay(10);}';
 await page.locator('#file').setInputFiles({name:'uno-pwm.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({schemaVersion:2,name:'Uno PWM',parts,wires,code}))});
 const saved=()=>page.evaluate(()=>localStorage.getItem('circuits-project')),before=await saved();
 await page.locator('.topbar [data-action="code"]').click();
 await page.locator('[data-action="uno-preview-run"]').click();
 const pin=page.locator('[data-uno-gpio="9"]'),glow=page.locator('[data-gpio-glow="l"]'),cursor=page.locator('#uno-time-exact');
 const seek=async(t:number)=>{await cursor.fill(String(t));await cursor.press('Tab');};
 const reading=page.locator('[data-gpio-pwm-average="l"]'),instant=page.locator('[data-gpio-led-status="l"]');
 await expect(pin).toHaveText('PWM 128/255 · HIGH');await expect(glow).toHaveAttribute('opacity','0.14');
 await expect(instant).toContainText('已点亮');await expect(reading).toContainText('mA');
 const mean=Number((await reading.innerText()).replace('mA',''));expect(mean).toBeGreaterThan(3);expect(mean).toBeLessThan(6);
 await seek(1);await expect(pin).toHaveText('PWM 128/255 · LOW');await expect(glow).toHaveAttribute('opacity','0.14');
 await expect(instant).toContainText('熄灭');await expect(reading).toHaveText(mean.toFixed(3)+'mA');
 await seek(2);await expect(pin).toHaveText('PWM 128/255 · HIGH');await expect(glow).toHaveAttribute('opacity','0.14');
 await page.locator('[data-action="uno-time-next"]').click();await expect(cursor).toHaveValue('10');
 await expect(pin).toHaveText('LOW');await expect(glow).toHaveAttribute('opacity','0');await expect(reading).toHaveCount(0);
 await seek(0);await expect(pin).toHaveText('PWM 128/255 · HIGH');
 await page.locator('[data-action="uno-preview-stop"]').click();await expect(glow).toHaveCount(0);
 expect(await saved()).toBe(before);
});

test('rotary ADC controls wired PWM LED brightness at retained time and restores design on stop',async({page})=>{
 await page.setViewportSize({width:1440,height:1000});await page.goto('/');
 const parts=[{id:'uno',kind:'arduino',x:100,y:200,rotation:0},{id:'pot',kind:'potentiometer',x:400,y:100,rotation:0,value:10000,wiperPercent:50},
 {id:'r',kind:'resistor',x:400,y:370,rotation:0,value:330},{id:'l',kind:'led',x:650,y:370,rotation:0}];
 const wire=(id:string,a:string,ap:string,b:string,bp:string)=>({id,from:{componentId:a,pinId:ap},to:{componentId:b,pinId:bp},color:'#35b65d'});
 const wires=[wire('w1','uno','v5','pot','a'),wire('w2','pot','b','uno','gnd'),wire('w3','pot','wiper','uno','a0'),wire('w4','uno','d9','r','a'),wire('w5','r','b','l','anode'),wire('w6','l','cathode','uno','gnd')];
 const code='void setup(){pinMode(9,OUTPUT);Serial.begin(9600);}void loop(){int value=analogRead(A0);analogWrite(9,value/4);Serial.println(value);delay(10);}';
 await page.locator('#file').setInputFiles({name:'adc-pwm.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({schemaVersion:2,name:'ADC PWM',parts,wires,code}))});
 const saved=()=>page.evaluate(()=>localStorage.getItem('circuits-project')),before=await saved();
 await page.locator('.topbar [data-action="code"]').click();await page.locator('[data-action="uno-preview-run"]').click();
 const knob=page.locator('[data-pot-knob="pot"]'),time=page.locator('#uno-time-exact'),glow=page.locator('[data-gpio-glow="l"]'),pin=page.locator('[data-uno-gpio="9"]');
 await time.fill('37');await time.press('Tab');
 await expect(pin).toContainText('PWM 127/255');await expect(page.locator('#uno-adc-pwm')).toContainText('511');
 const middle=Number(await glow.getAttribute('opacity'));expect(middle).toBeGreaterThan(0);expect(middle).toBeLessThan(.28);
 await knob.focus();await page.keyboard.press('Home');await expect(pin).toContainText('PWM 255/255');await expect(glow).toHaveAttribute('opacity','0.28');
 await page.keyboard.press('End');await expect(pin).toContainText('PWM 0/255');await expect(glow).toHaveAttribute('opacity','0');
 await expect(time).toHaveValue('37');expect(await saved()).toBe(before);
 await page.locator('[data-action="uno-preview-stop"]').click();await expect(knob).toHaveCount(0);
 await page.locator('[data-action="uno-preview-run"]').click();await expect(pin).toContainText('PWM 127/255');expect(await saved()).toBe(before);
});
