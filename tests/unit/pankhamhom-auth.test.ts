import {describe,it,expect} from "vitest";
import {SignJWT} from "jose";
import {accountsSchema,scopeDataset,type PkhAccount} from "../../lib/pankhamhom/access-policy";
import {signPkhToken,verifyPkhToken} from "../../lib/pankhamhom/session-policy";
import type {Dataset} from "../../lib/pankhamhom/model";
const secret="test-only-secret-32-characters-minimum";
const account:PkhAccount={id:"synthetic-viewer",username:"viewer@example.invalid",name:"Test Viewer",passwordHash:"$2b$12$"+"a".repeat(53),version:"version-for-tests-only",active:true,permissions:["analytics.read"],datasetSha256:"a".repeat(64),branches:["801"]};
const source:Dataset={source:"test.xlsx",sha256:"a".repeat(64),period:["2025-08-01","2025-08-02"],sheets:{SALE:2},sourceTotals:{SALE:[2,200]},duplicateKeys:{SALE:0},reasons:{TR07:100},wasteUnits:{piece:2},products:{A:{name:"A",category:"TEST"},B:{name:"B",category:"TEST"}},rows:[["2025-08-01","801","A",1,100,null,null,null,null],["2025-08-01","802","B",1,100,null,null,null,null]]};
describe("Pankhamhom account authorization",()=>{
  it("restricts facts/products and source metadata to the explicit branch scope",()=>{
    const scoped=scopeDataset(source,account)!;
    expect(scoped.rows.map(r=>r[1])).toEqual(["801"]);expect(Object.keys(scoped.products)).toEqual(["A"]);
    expect(scoped.sourceTotals).toEqual({});expect(scoped.reasons).toEqual({});
  });
  it("denies disabled, unauthorized and mismatched datasets",()=>{
    expect(scopeDataset(source,{...account,active:false})).toBeNull();
    expect(scopeDataset(source,{...account,permissions:[]})).toBeNull();
    expect(scopeDataset(source,{...account,datasetSha256:"b".repeat(64)})).toBeNull();
    expect(scopeDataset(source,{...account,branches:[]})!.rows).toEqual([]);
  });
  it("retains independent source controls only for full dataset access",()=>{
    expect(scopeDataset(source,{...account,branches:["801","802"]})!.sourceTotals).toEqual(source.sourceTotals);
  });
  it("rejects malformed credential configuration",()=>{
    expect(()=>accountsSchema.parse([{...account,passwordHash:"plaintext"}])).toThrow();
    expect(()=>accountsSchema.parse([{...account,datasetSha256:"invalid"}])).toThrow();
  });
});
describe("Pankhamhom signed sessions",()=>{
  it("accepts the configured active account with valid signed claims",async()=>{
    const token=await signPkhToken(account,secret);expect(await verifyPkhToken(token,secret,[account])).toEqual(account);
  });
  it("denies tampering, wrong keys, revocation and removed permissions",async()=>{
    const token=await signPkhToken(account,secret);
    expect(await verifyPkhToken(token+"bad",secret,[account])).toBeNull();
    expect(await verifyPkhToken(token,"wrong-test-secret-32-characters-minimum",[account])).toBeNull();
    expect(await verifyPkhToken(token,secret,[{...account,version:"changed-version-after-reset"}])).toBeNull();
    expect(await verifyPkhToken(token,secret,[{...account,active:false}])).toBeNull();
    expect(await verifyPkhToken(token,secret,[{...account,permissions:[]}])).toBeNull();
    expect(await verifyPkhToken(token,secret,[])).toBeNull();
  });
  it("rejects expired tokens and other application audiences",async()=>{
    const make=(audience:string,expiration:string)=>new SignJWT({version:account.version}).setSubject(account.id).setProtectedHeader({alg:"HS256"}).setIssuer("pankhamhom-poc").setAudience(audience).setIssuedAt().setExpirationTime(expiration).sign(new TextEncoder().encode(secret));
    expect(await verifyPkhToken(await make("pankhamhom-workspace","-1h"),secret,[account])).toBeNull();
    expect(await verifyPkhToken(await make("other-app","8h"),secret,[account])).toBeNull();
  });
  it("fails closed when the signing secret is not configured",async()=>{
    await expect(signPkhToken(account,"short")).rejects.toThrow();
  });
});
