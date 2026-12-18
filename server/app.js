import express from 'express';
import {ObjectId} from 'mongodb';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
export const states=['saved','applied','interview','closed'];
const allowed={saved:['applied','closed'],applied:['interview','closed'],interview:['closed'],closed:['saved']};
export class Bad extends Error{constructor(status,code,message){super(message);this.status=status;this.code=code;}}
function fail(code,message){throw new Bad(400,code,message);}
function fields(body,keys){if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!keys.includes(k)))fail('INVALID_INPUT','Unexpected request fields');}
function text(value,label,max){if(typeof value!=='string'||value.trim().length<2||value.trim().length>max||/[\x00-\x1f\x7f]/.test(value))fail('INVALID_INPUT',`Check ${label}`);return value.trim();}
export function canonical(value){
 if(typeof value!=='string'||value.length>1000)fail('INVALID_URL','Use an HTTPS job URL');
 let u;try{u=new URL(value);}catch{fail('INVALID_URL','Use an HTTPS job URL');}
 if(u.protocol!=='https:'||u.username||u.password)fail('INVALID_URL','Use an HTTPS URL without credentials');
 u.hash='';for(const key of [...u.searchParams.keys()])if(key.startsWith('utm_')||key==='isSelfProfile')u.searchParams.delete(key);
 u.searchParams.sort();return u.href;
}
export async function init(db){await db.collection('roles').createIndex({url:1},{unique:true});}
export function appFor(db){
 const app=express(),roles=db.collection('roles');
 app.disable('x-powered-by');app.use(express.json({limit:'16kb'}));
 app.get('/api/roles',async(req,res)=>{
  if(Object.keys(req.query).some(k=>!['status','q','page'].includes(k)))fail('INVALID_QUERY','Unknown query field');
  const {status,q='',page='1'}=req.query;
  if(typeof q!=='string'||q.length>80||typeof page!=='string'||!/^\d{1,5}$/.test(page)||Number(page)<1)fail('INVALID_QUERY','Check search and page');
  if(status!==undefined&&!states.includes(status))fail('INVALID_QUERY','Unknown status');
  const filter={};if(status)filter.status=status;
  if(q.trim()){const literal=q.trim().replace(/[.*+?^${}()|[\]\\]/g,'\\$&');filter.$or=[{company:{$regex:literal,$options:'i'}},{title:{$regex:literal,$options:'i'}}];}
  const items=await roles.find(filter).sort({createdAt:-1,_id:-1}).skip((Number(page)-1)*6).limit(7).toArray();
  res.json({items:items.slice(0,6),hasNext:items.length>6,page:Number(page)});
 });
 app.post('/api/roles',async(req,res)=>{
  fields(req.body,['company','title','url']);
  const row={company:text(req.body.company,'company',80),title:text(req.body.title,'title',120),url:canonical(req.body.url),status:'saved',version:1,createdAt:new Date().toISOString(),history:[]};
  const result=await roles.insertOne(row);res.status(201).json({...row,_id:result.insertedId});
 });
 app.patch('/api/roles/:id',async(req,res)=>{
  fields(req.body,['version','status']);
  if(!/^[a-f\d]{24}$/i.test(req.params.id))fail('INVALID_ID','Invalid role ID');
  const {version,status}=req.body;
  if(!Number.isSafeInteger(version)||version<1||!states.includes(status))fail('INVALID_INPUT','Check version and status');
  const _id=new ObjectId(req.params.id),current=await roles.findOne({_id});
  if(!current)throw new Bad(404,'NOT_FOUND','Role not found');
  if(current.version!==version)throw new Bad(409,'STALE_VERSION','Changed elsewhere. Refresh before trying again.');
  if(!allowed[current.status].includes(status))throw new Bad(409,'INVALID_TRANSITION','That status change is not allowed');
  if(current.history.length>=100)throw new Bad(409,'HISTORY_LIMIT','This demo allows 100 status changes per role');
  const updated=await roles.findOneAndUpdate({_id,version},{$set:{status},$inc:{version:1},$push:{history:{from:current.status,to:status,at:new Date().toISOString()}}},{returnDocument:'after'});
  if(!updated)throw new Bad(409,'STALE_VERSION','Changed elsewhere. Refresh before trying again.');
  res.json(updated);
 });
 app.use('/api',(_req,_res)=>{throw new Bad(404,'NOT_FOUND','Unknown API endpoint');});
 app.use(express.static(path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../dist')));
 app.use((err,_req,res,_next)=>{
  const duplicate=err.code===11000;const status=duplicate?409:err.status>=400&&err.status<500?err.status:500;
  res.status(status).json({code:duplicate?'DUPLICATE_URL':err.code&&typeof err.code==='string'?err.code:'REQUEST_FAILED',message:duplicate?'This URL is already saved':status===500?'Unexpected server error':err.message});
 });return app;
}
