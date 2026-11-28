"use server";
import { compare, hash } from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { auditAuth, currentPkhAccount, fingerprint, pkhCookie, readAccounts, setPkhSession } from "@/lib/pankhamhom/auth";

const attempts=new Map<string,{count:number;until:number}>();
const dummyHash=hash("unusable-account-placeholder",12);
export async function signInPkh(_previous:{error:string},form:FormData):Promise<{error:string}> {
  const username=String(form.get("username")??"").trim().toLowerCase();
  const password=String(form.get("password")??"");
  const error="ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง หรือบัญชีถูกพัก กรุณาลองใหม่ภายหลัง";
  if(!username||username.length>120||!password||password.length>256)return {error};
  const key=fingerprint(username),now=Date.now();
  for(const [id,value] of attempts)if(value.until<now)attempts.delete(id);
  const previous=attempts.get(key);
  if((previous?.count??0)>=5||attempts.size>=256){auditAuth("identity.login",key,"THROTTLED");return {error};}
  // Reserve before awaiting bcrypt so concurrent attempts cannot bypass the limit.
  attempts.set(key,{count:(previous?.count??0)+1,until:previous?.until??now+15*60*1000});
  const account=readAccounts().find(a=>a.username.toLowerCase()===username);
  const valid=await compare(password,account?.passwordHash??await dummyHash);
  if(!account||!valid||!account.active||!account.permissions.includes("analytics.read")){
    auditAuth("identity.login",account?.id??key,"DENIED");return {error};
  }
  auditAuth("identity.login",account.id,"SUCCESS");
  attempts.delete(key);await setPkhSession(account);redirect("/");
}
export async function signOutPkh(){
  const account=await currentPkhAccount();
  if(account)auditAuth("identity.logout",account.id,"SUCCESS");
  (await cookies()).delete(pkhCookie);redirect("/sign-in");
}
