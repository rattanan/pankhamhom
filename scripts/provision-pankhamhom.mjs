// Operator-only provisioning. Secrets are written to mode-0600 files, never stdout.
import fs from "node:fs/promises";
import path from "node:path";
import {randomBytes,randomUUID} from "node:crypto";
import {hash} from "bcryptjs";
const privateDir=process.env.PKH_PRIVATE_DIR??path.join(process.cwd(),".data");
await fs.mkdir(privateDir,{recursive:true,mode:0o700});
const source=JSON.parse(await fs.readFile(path.join(process.cwd(),".data/pankhamhom.json"),"utf8"));
const accountsPath=path.join(privateDir,"pkh-accounts.json");
try{await fs.access(accountsPath);throw new Error("Account file already exists; refusing to overwrite existing credentials");}catch(error){if(error.code!=="ENOENT")throw error;}
const username="demo@pankhamhom.local",password=randomBytes(20).toString("base64url");
const account={id:randomUUID(),username,name:"ผู้ทดสอบปั้นคำหอม",passwordHash:await hash(password,12),version:randomUUID(),active:true,permissions:["analytics.read"],datasetSha256:source.sha256,branches:[...new Set(source.rows.map(r=>r[1]))].sort()};
await fs.writeFile(accountsPath,JSON.stringify([account],null,2),{mode:0o600,flag:"wx"});
const envPath=process.env.PKH_ENV_FILE??path.join(process.cwd(),".env.local");
await fs.writeFile(envPath,`PKH_AUTH_SECRET=${randomBytes(48).toString("hex")}\nPKH_ACCOUNTS_FILE=${accountsPath}\nPKH_AUDIT_FILE=${path.join(privateDir,"pkh-auth-audit.jsonl")}\n`,{mode:0o600,flag:"wx"});
await fs.writeFile(path.join(privateDir,"test-access.txt"),`ปั้นคำหอม Intelligence\nURL: https://pankhamhom.rattanan.dev\nชื่อผู้ใช้: ${username}\nรหัสผ่าน: ${password}\nสิทธิ์: ดูข้อมูลชุดตัวอย่าง 58 สาขาและจำลองสมมติฐาน ไม่มีสิทธิ์แก้ธุรกรรม\n`,{mode:0o600,flag:"wx"});
await fs.appendFile(path.join(privateDir,"pkh-auth-audit.jsonl"),JSON.stringify({timestamp:new Date().toISOString(),actorId:"owner-request-2026-11-28",action:"identity.account.provisioned",target:account.id,outcome:"SUCCESS",context:"Read-only Pankhamhom test account, dataset fingerprint and explicit branch allowlist"})+"\n",{mode:0o600});
console.log("Provisioned one scoped read-only test account. Credentials are in the private test-access.txt file.");
