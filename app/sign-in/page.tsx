import Image from "next/image";
import {redirect} from "next/navigation";
import {Leaf} from "lucide-react";
import {currentPkhAccount} from "@/lib/pankhamhom/auth";
import {PkhSignInForm} from "@/components/pankhamhom/sign-in-form";
export const dynamic="force-dynamic";
export default async function SignInPage(){
  if(await currentPkhAccount())redirect("/");
  return <main className="pk-app pk-sign-in"><section className="pk-sign-in-story"><Image src="/pankhamhom/logo.png" alt="ปั้นคำหอม PAN KHAM HOM" width={210} height={77} priority/><div><span className="pk-tag"><Leaf size={17}/> PAN KHAM HOM INTELLIGENCE</span><h1>ความสดใหม่ที่พอดี<br/>เริ่มที่ข้อมูลที่เข้าใจ</h1><p>เชื่อมยอดขาย ของเสีย และแผนส่งสินค้า<br/>เพื่อให้ทุกสาขาเติบโตอย่างมีคุณภาพ</p></div><Image className="pk-sign-in-photo" src="/pankhamhom/desserts.png" alt="ลูกชุบปั้นคำหอม" width={300} height={400}/></section><section className="pk-sign-in-card"><span className="pk-overline">WELCOME TO YOUR WORKSPACE</span><h2>ยินดีต้อนรับ</h2><p>เข้าสู่ระบบเพื่อดูเดโมปั้นคำหอม</p><PkhSignInForm/></section></main>;
}
