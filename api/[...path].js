import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import {randomUUID,createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {connectDB} from '../lib/db.js';
import {MenuItem,Offer,SiteState,LoginRate,AdminSession,AuditLog,Media} from '../lib/models.js';
import {InputError,menuInput,offerInput,nameKey,guessCategory} from '../lib/validation.js';
const starter=JSON.parse(readFileSync(new URL('../lib/starter-menu.json',import.meta.url),'utf8'));
const COOKIE='hardees_admin';
function secret(){const s=process.env.JWT_SECRET;if(!s||s.length<32)throw new Error('Configure JWT_SECRET (32+ characters).');return s;}
function cookie(req,value,age){const local=/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host||'');return `${COOKIE}=${value}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=${age}${local&&process.env.VERCEL!=='1'?'':'; Secure'}`;}
function token(req){return (req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(COOKIE+'='))?.slice(COOKIE.length+1)||'';}
async function admin(req){const signed=token(req);if(!signed)return null;try{const t=jwt.verify(signed,secret(),{algorithms:['HS256'],issuer:'hardees'});if(t.role==='admin'&&t.username===process.env.ADMIN_USERNAME&&await AdminSession.exists({_id:t.jti,expiresAt:{$gt:new Date()}}))return t;}catch(e){if(e.name!=='JsonWebTokenError'&&e.name!=='TokenExpiredError'&&e.name!=='NotBeforeError')throw e;}return null;}
function originCheck(req){if(req.headers['sec-fetch-site']==='cross-site')throw new InputError('Cross-site request rejected.',403);const origin=req.headers.origin;if(origin){let host;try{host=new URL(origin).host;}catch{throw new InputError('Invalid origin.',403);}if(host!==req.headers.host)throw new InputError('Cross-site request rejected.',403);}}
async function markInitialized(){await SiteState.updateOne({_id:'menu'},{$setOnInsert:{initialized:true}},{upsert:true});}
async function initialized(){return Boolean(await SiteState.exists({_id:'menu'}))||Boolean(await MenuItem.exists({}));}
async function log(user,action,entity,id){try{await AuditLog.create({username:user.username,action,entity,entityId:String(id||'')});}catch(e){console.error('Audit log write failed',e.name);}}
async function storeImage(data){if(!data.image.startsWith('data:'))return;const [prefix,encoded]=data.image.split(',');const bytes=Buffer.from(encoded,'base64');const id=createHash('sha256').update(prefix).update(bytes).digest('hex');await Media.updateOne({_id:id},{$setOnInsert:{mime:prefix.slice(5,-7),bytes}},{upsert:true});data.image=`/api/media/${id}`;}
async function uniqueName(key,id){const rows=await MenuItem.find(id?{_id:{$ne:id}}:{}).select('name nameKey').lean();if(rows.some(r=>(r.nameKey||nameKey(r.name))===key))throw new InputError('A menu item with this name already exists.',409);}
async function initialize(mode,user){if(!['starter','empty'].includes(mode))throw new InputError('Choose starter or empty.');let count=0; const session=await mongoose.startSession();try{await session.withTransaction(async()=>{count=0;if(await SiteState.exists({_id:'menu'}).session(session)||await MenuItem.exists({}).session(session))throw new InputError('Menu already initialized. Existing products were not changed.',409);await SiteState.create([{_id:'menu',initialized:true}],{session});if(mode==='starter'){const seen=new Set();const docs=starter.map((item,i)=>({...menuInput({...item,category:guessCategory(item.name)}),sortOrder:i})).filter(x=>!seen.has(x.nameKey)&&seen.add(x.nameKey));await MenuItem.insertMany(docs,{session});count=docs.length;}});}finally{await session.endSession();}await log(user,'initialize:'+mode,'menu','');return {ok:true,count};}
export default async function handler(req,res){
 const send=(status,body)=>res.status(status).json(body);
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
 const method=req.method;const path=(req.url||'').split('?')[0].replace(/^\/api\/?/,'').split('/').filter(Boolean);const route=path.join('/');
 try{
  if(!['GET','POST','PUT','DELETE'].includes(method))return send(405,{error:'Method not allowed.'});
  if(method!=='GET'){originCheck(req);if(method!=='DELETE'&&!String(req.headers['content-type']||'').includes('application/json'))return send(415,{error:'JSON required.'});}
  await connectDB();
  if(path[0]==='media'&&path.length===2&&method==='GET'){if(!/^[a-f0-9]{64}$/.test(path[1]))return send(404,{error:'Image not found.'});const media=await Media.findById(path[1]);if(!media)return send(404,{error:'Image not found.'});res.setHeader('Content-Type',media.mime);res.setHeader('Cache-Control','public, max-age=31536000, immutable');return res.status(200).end(Buffer.from(media.bytes));}
  if(route==='health'&&method==='GET')return send(200,{ok:true,database:'connected'});
  if(route==='auth/login'&&method==='POST'){
   const {username,password}=req.body||{};const expectedUser=process.env.ADMIN_USERNAME,hash=process.env.ADMIN_PASSWORD_HASH;secret();if(!expectedUser||!hash)throw new Error('Admin credentials not configured.');
   const ip=String(req.headers['x-vercel-forwarded-for']||req.socket?.remoteAddress||'unknown').split(',')[0].trim();const window=Math.floor(Date.now()/900000);const key=createHash('sha256').update(`${ip}:${window}`).digest('hex');
   const rate=await LoginRate.findOneAndUpdate({_id:key},{$inc:{count:1},$setOnInsert:{expiresAt:new Date((window+1)*900000)}},{upsert:true,new:true});
   if(rate.count>10){res.setHeader('Retry-After',String(Math.ceil(((window+1)*900000-Date.now())/1000)));return send(429,{error:'Too many login attempts. Try again later.'});}
   if(typeof username!=='string'||typeof password!=='string'||Buffer.byteLength(password,'utf8')>72||!(await bcrypt.compare(password,hash))||username!==expectedUser)return send(401,{error:'Invalid username or password.'});
   const jti=randomUUID();await AdminSession.create({_id:jti,expiresAt:new Date(Date.now()+8*3600000)});const signed=jwt.sign({role:'admin',username},secret(),{algorithm:'HS256',issuer:'hardees',jwtid:jti,expiresIn:'8h'});res.setHeader('Set-Cookie',cookie(req,signed,28800));await log({username},'login','auth','');return send(200,{username});
  }
  if(route==='auth/session'&&method==='GET'){const user=await admin(req);return send(200,{authenticated:!!user,username:user?.username});}
  if(route==='auth/logout'&&method==='POST'){const user=await admin(req);if(user)await AdminSession.deleteOne({_id:user.jti});res.setHeader('Set-Cookie',cookie(req,'',0));return send(200,{ok:true});}
  if(route==='menu'&&method==='GET'){const items=await MenuItem.find().select('-nameKey -__v').sort({createdAt:1,sortOrder:1,_id:1}).lean();return send(200,{items,initialized:items.length>0||Boolean(await SiteState.exists({_id:'menu'}))});}
  if(route==='offers'&&method==='GET'){const all=new URL(req.url,'http://localhost').searchParams.get('all')==='1'&&await admin(req);return send(200,await Offer.find(all?{}:{$or:[{expiresAt:null},{expiresAt:{$gt:new Date()}}]}).sort({createdAt:1,_id:1}).lean());}
  const user=await admin(req);if(!user)return send(401,{error:'Admin login required.'});
  if(route==='audit'&&method==='GET')return send(200,await AuditLog.find().sort({createdAt:-1}).limit(100).lean());
  if(route==='menu/initialize'&&method==='POST')return send(200,await initialize(req.body?.mode,user));
  if(['menu','offers'].includes(path[0])&&path.length<=2){const isMenu=path[0]==='menu',Model=isMenu?MenuItem:Offer,validate=isMenu?menuInput:offerInput,id=path[1];if(id&&!/^[a-f\d]{24}$/i.test(id))return send(400,{error:'Invalid record ID.'});
   if(isMenu&&!(await initialized()))return send(409,{error:'Initialize the menu in the admin portal first.'});
   if(isMenu)await markInitialized();
   if(!id&&method==='POST'){const data=validate(req.body);if(isMenu){await uniqueName(data.nameKey);await storeImage(data);}const item=await Model.create(data);await log(user,'create',path[0],item._id);return send(201,item);}
   if(id&&method==='PUT'){const data=validate(req.body);if(isMenu){await uniqueName(data.nameKey,id);await storeImage(data);}const item=await Model.findByIdAndUpdate(id,{$set:data},{new:true,runValidators:true});if(!item)return send(404,{error:'Record not found.'});await log(user,'update',path[0],id);return send(200,item);}
   if(id&&method==='DELETE'){const item=await Model.findByIdAndDelete(id);if(!item)return send(404,{error:'Record not found.'});await log(user,'delete',path[0],id);return send(200,{ok:true});}
  }
  return send(404,{error:'API route not found.'});
 }catch(e){if(e instanceof InputError)return send(e.status,{error:e.message});if(e.code===11000)return send(409,{error:'Record already exists or was initialized concurrently. Refresh and retry.'});console.error('API error:',e.name,e.code||'');return send(500,{error:'Server error. Check database configuration and function logs.'});}
}
