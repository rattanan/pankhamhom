import "server-only";
import { readFileSync, appendFileSync } from "node:fs";
import { createHmac } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { accountsSchema, type PkhAccount } from "./access-policy";
import { signPkhToken, verifyPkhToken } from "./session-policy";

export const pkhCookie=process.env.NODE_ENV==="production"?"__Host-pkh_session":"pkh_session";
export const accountFile=()=>process.env.PKH_ACCOUNTS_FILE??".data/pkh-accounts.json";
export function authSecret(){const secret=process.env.PKH_AUTH_SECRET??"";if(secret.length<32)throw new Error("Pankhamhom authentication is not configured");return secret;}
export function readAccounts(){return accountsSchema.parse(JSON.parse(readFileSync(/*turbopackIgnore: true*/ accountFile(),"utf8")));}
export function auditAuth(action:string,actorId:string,outcome:string,context?:Record<string,string>){
  const path=process.env.PKH_AUDIT_FILE??".data/pkh-auth-audit.jsonl";
  appendFileSync(/*turbopackIgnore: true*/ path,JSON.stringify({timestamp:new Date().toISOString(),actorId,action,target:"pankhamhom-workspace",outcome,context})+"\n",{mode:0o600});
}
export async function currentPkhAccount(){
  const token=(await cookies()).get(pkhCookie)?.value;
  if(!token)return null;
  return verifyPkhToken(token,authSecret(),readAccounts());
}
export async function requirePkhAccount(){const account=await currentPkhAccount();if(!account)redirect("/sign-in");return account;}
export async function setPkhSession(account:PkhAccount){
  const token=await signPkhToken(account,authSecret());
  (await cookies()).set(pkhCookie,token,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",maxAge:8*60*60});
}
export const fingerprint=(value:string)=>createHmac("sha256",authSecret()).update(value).digest("hex");
