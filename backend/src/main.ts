import 'reflect-metadata';
import {Module, Controller, Get, Post, Body, Req, Param, Query, Injectable, CanActivate, ExecutionContext, UnauthorizedException, ForbiddenException, BadRequestException, NotFoundException, UseGuards, OnModuleDestroy, ServiceUnavailableException, Logger} from '@nestjs/common';
import {NestFactory} from '@nestjs/core';
import {initializeApp, applicationDefault} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getFirestore, FieldValue} from 'firebase-admin/firestore';
import Redis from 'ioredis';
import helmet from 'helmet';
import {categories,transition,distance} from './domain';
import {authFailure} from './auth-errors';
import {readFileSync} from 'node:fs';
const projectId=process.env.FIREBASE_PROJECT_ID;
if (!projectId) throw new Error('FIREBASE_PROJECT_ID is required');
if (process.env.GOOGLE_APPLICATION_CREDENTIALS && !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
 const credential=JSON.parse(readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS,'utf8'));
 if(credential.type==='service_account' && credential.project_id!==projectId) throw new Error('Firebase service account project does not match FIREBASE_PROJECT_ID');
}
initializeApp({projectId:process.env.FIREBASE_PROJECT_ID, ...(process.env.FIRESTORE_EMULATOR_HOST ? {} : {credential:applicationDefault()})});
const db=getFirestore();
const fail=(message:string):never=>{throw new BadRequestException(message)};
function str(v:unknown,max=200):string { if(typeof v!=='string'||!v.trim()||v.trim().length>max) return fail('Invalid text'); return v.trim(); }
function num(v:unknown,min:number,max:number):number {if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max)return fail('Invalid number');return v;}
function location(v:any){return {lat:num(v?.lat,-90,90),lng:num(v?.lng,-180,180)};}
function id(v:unknown){const s=str(v,250);if(!/^[\w-]+$/.test(s))return fail('Invalid ID');return s;}
@Injectable() class AuthGuard implements CanActivate {
 private readonly logger=new Logger('AuthGuard');
 async canActivate(ctx:ExecutionContext){
  const req=ctx.switchToHttp().getRequest();
  if(req.method==='POST'&&(!req.body||typeof req.body!=='object'||Array.isArray(req.body)))throw new BadRequestException('JSON object required');
  const match=/^Bearer ([^\s]+)$/i.exec(req.headers.authorization||'');
  if(!match)throw new UnauthorizedException({code:'AUTH_REQUIRED',message:'Please sign in first.'});
  try{req.user=await getAuth().verifyIdToken(match[1],true);}
  catch(e){
   const code=(e as {code?:unknown})?.code;
   const failure=authFailure(code);
   this.logger.warn(`Firebase verification failed: ${typeof code==='string'&&/^[a-zA-Z0-9/_-]{1,100}$/.test(code)?code:'unknown'} (${failure.code})`);
   const response={code:failure.code,message:failure.message};
   if(failure.status===401)throw new UnauthorizedException(response);
   if(failure.status===403)throw new ForbiddenException(response);
   throw new ServiceUnavailableException(response);
  }
  return true;
 }
}
@Injectable() class CatalogCache implements OnModuleDestroy {
 private redis=new Redis(process.env.REDIS_URL||'redis://127.0.0.1:6379',{connectTimeout:1200,commandTimeout:1000,maxRetriesPerRequest:0,enableOfflineQueue:false});
 constructor(){this.redis.on('error',()=>{});}
 async get(){try{const v=await this.redis.get('neeget:v1:workers');return v?JSON.parse(v):null;}catch{return null;}}
 async set(v:unknown){try{await this.redis.set('neeget:v1:workers',JSON.stringify(v),'EX',60);}catch{}}
 async invalidate(){try{await this.redis.del('neeget:v1:workers');}catch{}}
 onModuleDestroy(){this.redis.disconnect();}
}
async function profile(uid:string){const s=await db.doc(`users/${uid}`).get();if(!s.exists)throw new ForbiddenException('Complete your profile');return s.data()!;}
function participant(j:any,uid:string){if(j.customerId!==uid&&j.workerId!==uid)throw new ForbiddenException();}
@Controller('health') class Health { @Get() check(){return {ok:true};} }
@Controller('v1') @UseGuards(AuthGuard) class Api {
 constructor(private cache:CatalogCache){}
 @Get('me') async me(@Req() r:any){return (await db.doc(`users/${r.user.uid}`).get()).data()||null;}
 @Post('profile') async create(@Req() r:any,@Body() b:any){const uid=r.user.uid;const name=str(b.name,100);const role=b.role;if(!['customer','worker'].includes(role))fail('Invalid role');const ref=db.doc(`users/${uid}`);await db.runTransaction(async t=>{const old=await t.get(ref);if(old.exists){if(old.data()!.role!==role)throw new ForbiddenException('Role cannot change');t.update(ref,{name});}else t.create(ref,{name,role,createdAt:FieldValue.serverTimestamp()});});return {ok:true};}
 @Post('worker/application') async apply(@Req() r:any,@Body() b:any){const uid=r.user.uid,p=await profile(uid);if(p.role!=='worker')throw new ForbiddenException();const category=str(b.category);if(!categories.includes(category))fail('Invalid category');const rate=num(b.rate,1,100000);const loc=location(b.location);const ref=db.doc(`workers/${uid}`);await db.runTransaction(async t=>{const old=await t.get(ref);if(old.exists&&old.data()!.status==='approved')throw new ForbiddenException('Approved profile requires review before edits');t.set(ref,{name:p.name,category,rate,experience:num(b.experience,0,70),bio:str(b.bio,1000),area:str(b.area,100),location:{lat:Math.round(loc.lat*100)/100,lng:Math.round(loc.lng*100)/100},status:'pending',updatedAt:FieldValue.serverTimestamp()});});await this.cache.invalidate();return {ok:true,status:'pending'};}
 @Get('worker/application') async application(@Req() r:any){return (await db.doc(`workers/${r.user.uid}`).get()).data()||null;}
 @Get('workers') async workers(@Query('category') category?:string,@Query('lat') lat?:string,@Query('lng') lng?:string){let rows:any[]=await this.cache.get();if(!rows){const snap=await db.collection('workers').where('status','==','approved').limit(200).get();rows=snap.docs.map(d=>{const w=d.data();return {id:d.id,name:w.name,category:w.category,rate:w.rate,experience:w.experience,bio:w.bio,area:w.area,location:w.location};});await this.cache.set(rows);}if(category)rows=rows.filter(w=>w.category===category);if(lat!==undefined&&lng!==undefined){const l=location({lat:Number(lat),lng:Number(lng)});rows=rows.map(w=>({...w,distanceKm:distance(l.lat,l.lng,w.location.lat,w.location.lng)})).sort((a,b)=>a.distanceKm-b.distanceKm);}return rows;}
 @Post('bookings') async book(@Req() r:any,@Body() b:any){const uid=r.user.uid,p=await profile(uid);if(p.role!=='customer')throw new ForbiddenException();const workerId=id(b.workerId),requestId=id(b.requestId),units=num(b.units,1,24);if(!Number.isInteger(units))fail('Whole hours required');const service=str(b.service),address=str(b.address,300),loc=location(b.location);const date=str(b.date,40);if(!Number.isFinite(Date.parse(date))||Date.parse(date)<Date.now())fail('Choose future appointment');const ref=db.doc(`bookings/${uid}_${requestId}`);await db.runTransaction(async t=>{const [old,ws]=await Promise.all([t.get(ref),t.get(db.doc(`workers/${workerId}`))]);if(old.exists)return;if(!ws.exists||ws.data()!.status!=='approved')fail('Worker unavailable');const w=ws.data()!;t.create(ref,{customerId:uid,customerName:p.name,workerId,workerName:w.name,service,address,location:loc,date,units,amount:Math.round(w.rate*units*100)/100,status:'pending',paymentStatus:'unpaid',createdAt:FieldValue.serverTimestamp()});});return {id:ref.id};}
 @Post('bookings/:id/action') async action(@Req() r:any,@Param('id') bid:string,@Body() b:any){const uid=r.user.uid;const ref=db.doc(`bookings/${id(bid)}`);await db.runTransaction(async t=>{const s=await t.get(ref);if(!s.exists)throw new NotFoundException();const j=s.data()!;participant(j,uid);const role=j.customerId===uid?'customer':'worker';const next=transition(role,j.status,b.action);if(!next)return fail('Invalid transition');if(role==='worker'){const w=await t.get(db.doc(`workers/${uid}`));if(w.data()?.status!=='approved')throw new ForbiddenException('Worker not approved');}t.update(ref,{status:next,updatedAt:FieldValue.serverTimestamp(),...(next==='completed'?{completedAt:FieldValue.serverTimestamp()}: {})});});return {ok:true};}
 @Post('bookings/:id/review') async review(@Req() r:any,@Param('id') bid:string,@Body() b:any){const ref=db.doc(`bookings/${id(bid)}`);const rating=num(b.rating,1,5);if(!Number.isInteger(rating))fail('Whole stars required');await db.runTransaction(async t=>{const s=await t.get(ref),j=s.data();if(!j||j.customerId!==r.user.uid)throw new ForbiddenException();if(j.status!=='completed'||j.rating)fail('Review unavailable');t.update(ref,{rating,review:str(b.review,500)});});return {ok:true};}
 @Post('bookings/:id/messages') async message(@Req() r:any,@Param('id') bid:string,@Body() b:any){const ref=db.doc(`bookings/${id(bid)}`);const text=str(b.text,1000),mid=id(b.requestId);await db.runTransaction(async t=>{const s=await t.get(ref);if(!s.exists)throw new NotFoundException();participant(s.data(),r.user.uid);const m=ref.collection('messages').doc(`${r.user.uid}_${mid}`);const old=await t.get(m);if(!old.exists)t.create(m,{senderId:r.user.uid,text,createdAt:FieldValue.serverTimestamp()});});return {ok:true};}
 @Post('bookings/:id/report') async report(@Req() r:any,@Param('id') bid:string,@Body() b:any){const s=await db.doc(`bookings/${id(bid)}`).get();if(!s.exists)throw new NotFoundException();participant(s.data(),r.user.uid);await db.collection('reports').add({bookingId:bid,reporterId:r.user.uid,text:str(b.text,1000),status:'open',createdAt:FieldValue.serverTimestamp()});return {ok:true};}
}
@Module({controllers:[Api,Health],providers:[AuthGuard,CatalogCache]}) class AppModule{}
async function bootstrap(){const app=await NestFactory.create(AppModule);app.use(helmet());app.enableShutdownHooks();await app.listen(Number(process.env.PORT||3000),'0.0.0.0');}void bootstrap();
