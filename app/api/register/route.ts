import { NextRequest, NextResponse } from 'next/server';
import { createHash, randomBytes } from 'crypto';
import { supabaseAdmin } from '@/lib/supabase-admin';

export const runtime='nodejs';
const allowedClasses=new Set(['9А','9Б','9В','9Г','10А','10Б','11А','11Б']);
function clean(value:unknown){return String(value??'').normalize('NFKC').trim().replace(/\s+/g,' ');}
function norm(value:string){return value.toLocaleLowerCase('ru-RU');}
export async function POST(req:NextRequest){
  try{
    const origin=req.headers.get('origin'); const host=req.headers.get('x-forwarded-host')||req.headers.get('host');
    if(origin&&host){let oh='';try{oh=new URL(origin).host;}catch{return NextResponse.json({message:'Запрос отклонён.'},{status:403});}if(oh!==host)return NextResponse.json({message:'Запрос отклонён.'},{status:403});}
    const body=await req.json(); const lastName=clean(body.lastName); const firstName=clean(body.firstName); const classLabel=clean(body.classLabel).toLocaleUpperCase('ru-RU').replace(/\s/g,'');
    if(lastName.length<2||lastName.length>60||firstName.length<2||firstName.length>60||!allowedClasses.has(classLabel)||/[<>]/.test(lastName+firstName)||/https?:\/\//i.test(lastName+firstName)) return NextResponse.json({message:'Проверь фамилию, имя и класс.'},{status:400});
    const registrationKey=createHash('sha256').update([norm(lastName),norm(firstName),classLabel].join('|')).digest('hex');
    const token=randomBytes(32).toString('base64url'); const tokenHash=createHash('sha256').update(token).digest('hex');
    const db=supabaseAdmin();
    const {error}=await db.from('participants').insert({code_hash:tokenHash,first_name:firstName,last_name:lastName,grade:Number(classLabel.match(/^\d+/)?.[0]),class_label:classLabel,registration_key:registrationKey,is_active:true});
    if(error){if(error.code==='23505')return NextResponse.json({message:'Участник с такими фамилией, именем и классом уже зарегистрирован. Повторная регистрация невозможна.'},{status:409});throw error;}
    const response=NextResponse.json({ok:true});
    response.cookies.set('only_device',token,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',maxAge:60*60*24*365});
    return response;
  }catch(error){console.error('registration error',error);return NextResponse.json({message:'Не удалось завершить регистрацию. Попробуй позже.'},{status:500});}
}
