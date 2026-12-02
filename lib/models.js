import mongoose from 'mongoose';
const {Schema}=mongoose;
const menuSchema=new Schema({name:{type:String,required:true,trim:true},nameKey:{type:String},description:{type:String,default:''},price:{type:String,default:''},category:{type:String,default:'All Items'},image:{type:String,default:'assets/menu-burger.jpg'},available:{type:Boolean,default:true},sortOrder:{type:Number}},{timestamps:true});
menuSchema.index({nameKey:1},{unique:true,partialFilterExpression:{nameKey:{$type:'string'}}});
const offerSchema=new Schema({title:{type:String,required:true,trim:true},description:{type:String,default:''},valid:{type:String,default:''},expiresAt:{type:Date,default:null}},{timestamps:true});
const stateSchema=new Schema({_id:String,initialized:{type:Boolean,default:true}},{timestamps:true});
const rateSchema=new Schema({_id:String,count:Number,expiresAt:Date});rateSchema.index({expiresAt:1},{expireAfterSeconds:0});
const sessionSchema=new Schema({_id:String,expiresAt:Date});sessionSchema.index({expiresAt:1},{expireAfterSeconds:0});
const logSchema=new Schema({action:String,entity:String,entityId:String,username:String},{timestamps:true});
export const MenuItem=mongoose.models.MenuItem||mongoose.model('MenuItem',menuSchema);
export const Offer=mongoose.models.Offer||mongoose.model('Offer',offerSchema);
export const SiteState=mongoose.models.SiteState||mongoose.model('SiteState',stateSchema);
export const LoginRate=mongoose.models.LoginRate||mongoose.model('LoginRate',rateSchema);
export const AdminSession=mongoose.models.AdminSession||mongoose.model('AdminSession',sessionSchema);
export const AuditLog=mongoose.models.AuditLog||mongoose.model('AuditLog',logSchema);

const mediaSchema=new Schema({_id:String,mime:String,bytes:Buffer},{timestamps:true});
export const Media=mongoose.models.Media||mongoose.model("Media",mediaSchema);
