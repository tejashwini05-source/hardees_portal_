export const categories = ['All Items','Chicken & More Combos','Charbroiled Burgers','Chicken & More','Beverages',"Biryani's",'Starters','Veg','Non Veg','Veg Starters','Non-Veg Starters','Sides','Breakfast','Desserts'];
export const nameKey = s => String(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/&/g,' and ').replace(/[^a-z0-9]+/g,' ').trim();
export function guessCategory(title) {
 const t=title.toLowerCase();
 if (/biryani/.test(t)) return "Biryani's";
 if (/non.?veg starter/.test(t)) return 'Non-Veg Starters';
 if (/veg starter/.test(t)) return 'Veg Starters';
 if (/starter/.test(t)) return 'Starters';
 if (/shake|coca-cola|coffee|drink|beverage|\bteas?\b|juice|water|lemonade|\bmilk\b/.test(t)) return 'Beverages';
 if (/pie|cinnamon|dessert|ice cream|turnover/.test(t)) return 'Desserts';
 if (/fries|hash rounds|crispy curls|onion rings|\bside\b|grits|cup of chili|apple sauce/.test(t)) return 'Sides';
 if (/biscuit|omelet|breakfast|burrito/.test(t)) return 'Breakfast';
 if (/burger|famous star|super star|frisco|mushroom & swiss/.test(t)) return 'Charbroiled Burgers';
 if (/combo/.test(t)) return 'Chicken & More Combos';
 if (/tender|chicken|steak|pork|sausage|bacon|ham|roast beef|hot dog|chili dog|sandwich|wrap/.test(t)) return 'Chicken & More';
 return 'All Items';
}
export class InputError extends Error { constructor(message,status=400){super(message);this.status=status;} }
function str(body,key,max,required=false){const v=body[key]??''; if(typeof v!=='string'||v.trim().length>max||(required&&!v.trim())) throw new InputError(`Invalid ${key} (maximum ${max} characters).`);return v.trim();}
export function validImage(value){
 if(/^\/api\/media\/[a-f0-9]{64}$/.test(value)) return true;
 if(/^assets\/[a-zA-Z0-9_.-]+\.(jpg|jpeg|png|webp|gif)$/i.test(value)) return true;
 if(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)) {
  const [prefix,encoded]=value.split(','); const b=Buffer.from(encoded,'base64');
  if(b.length>750000||b.length<12) return false;
  return prefix.includes('jpeg') ? b[0]===255&&b[1]===216&&b[2]===255 : prefix.includes('png') ? b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) : b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP';
 }
 try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&value.length<=2048;}catch{return false;}
}
function object(body){if(!body||typeof body!=='object'||Array.isArray(body))throw new InputError('JSON object required.');}
export function menuInput(body){object(body);const name=str(body,'name',90,true), category=str(body,'category',60,true), image=str(body,'image',1000100)||'assets/menu-burger.jpg';if(!categories.includes(category))throw new InputError('Invalid category.');if(!validImage(image))throw new InputError('Use a local image, HTTPS image URL, or JPEG/PNG/WebP upload up to 750 KB.');if(typeof body.available!=='boolean')throw new InputError('Availability must be true or false.');const key=nameKey(name);if(!key)throw new InputError('Invalid item name.');return {name,nameKey:key,description:str(body,'description',180),price:str(body,'price',40),category,image,available:body.available};}
export function offerInput(body){object(body);const expiresAt=body.expiresAt||null;if(expiresAt!==null&&(typeof expiresAt!=='string'||!Number.isFinite(Date.parse(expiresAt))))throw new InputError('Invalid offer expiry.');return {title:str(body,'title',90,true),description:str(body,'description',180),valid:str(body,'valid',80),expiresAt:expiresAt?new Date(expiresAt):null};}
