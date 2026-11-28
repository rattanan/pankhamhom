import { SignJWT, jwtVerify } from "jose";
import type { PkhAccount } from "./access-policy";

const issuer="pankhamhom-poc", audience="pankhamhom-workspace";
const key=(secret:string)=>{if(secret.length<32) throw new Error("PKH_AUTH_SECRET must have at least 32 characters");return new TextEncoder().encode(secret);};
export async function signPkhToken(account:PkhAccount,secret:string) {
  return new SignJWT({version:account.version}).setSubject(account.id).setProtectedHeader({alg:"HS256"}).setIssuer(issuer).setAudience(audience).setIssuedAt().setExpirationTime("8h").sign(key(secret));
}
export async function verifyPkhToken(token:string,secret:string,accounts:PkhAccount[]):Promise<PkhAccount|null> {
  try {
    const {payload}=await jwtVerify(token,key(secret),{algorithms:["HS256"],issuer,audience});
    return accounts.find(a=>a.id===payload.sub&&a.version===payload.version&&a.active&&a.permissions.includes("analytics.read"))??null;
  }catch{return null;}
}
