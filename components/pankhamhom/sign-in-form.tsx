"use client";
import {useActionState} from "react";
import {LockKeyhole} from "lucide-react";
import {signInPkh} from "@/app/sign-in/actions";
export function PkhSignInForm(){
  const [state,action,pending]=useActionState(signInPkh,{error:""});
  return <form action={action} className="pk-sign-in-form"><label className="required-label" htmlFor="username">ชื่อผู้ใช้</label><input id="username" name="username" autoComplete="username" required maxLength={120}/><label className="required-label" htmlFor="password">รหัสผ่าน</label><input id="password" name="password" type="password" autoComplete="current-password" required maxLength={256}/>{state.error&&<p role="alert">{state.error}</p>}<button className="pk-button pk-button-solid" disabled={pending} type="submit"><LockKeyhole size={17}/>{pending?"กำลังตรวจสอบ…":"เข้าสู่ระบบ"}</button><small>บัญชีทดสอบสำหรับดูข้อมูลและจำลองสมมติฐาน<br/>ไม่มีสิทธิ์แก้ไขรายการ ERP / POS</small></form>;
}
