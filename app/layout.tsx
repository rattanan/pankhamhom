import type { Metadata } from "next";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import "@/components/cpe/cpe.css";
import "@/components/company-brand.css";
import "@/components/pankhamhom/workspace.css";

export const metadata: Metadata = { title: "ปั้นคำหอม Intelligence | pankhamhom.rattanan.dev", description: "ศูนย์ข้อมูลยอดขาย ของเสีย และการวางแผนสาขาปั้นคำหอม — เดโมจากข้อมูลจริง พร้อมแนวทางเชื่อม ERP, POS และ Excel", icons: { icon: "/pankhamhom/logo.png", apple: "/pankhamhom/logo.png" } };
const themeBoot = `(function(){try{var t=localStorage.getItem('ntop-theme');var d=t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.dataset.theme=d?'dark':'light';document.documentElement.style.colorScheme=d?'dark':'light'}catch(e){}})()`;
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="th" suppressHydrationWarning data-scroll-behavior="smooth"><head><script dangerouslySetInnerHTML={{ __html: themeBoot }}/></head><body>{children}</body></html>; }
