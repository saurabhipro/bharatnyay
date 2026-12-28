"use client";

import { usePathname } from "next/navigation";
import type { Capability, DeskRole, MasterKey } from "@/data/masters";
import type { Locale } from "@/lib/paths";

export function useLocale(): Locale {
  return usePathname().startsWith("/ar") ? "ar" : "en";
}

export function useT() {
  const locale = useLocale();
  return (en: string, ar: string) => (locale === "ar" ? ar : en);
}

export const ROLE_AR: Record<DeskRole, { name: string; summary: string }> = {
  super_admin: { name: "المسؤول الأعلى", summary: "ينشئ جهة لكل بنك ويسلّمها الإعدادات الافتراضية ومسؤول الجهة." },
  tenant_admin: { name: "مسؤول الجهة", summary: "يدير بنكاً واحداً: مستخدميه وإعداداته وقضاياه." },
  admin: { name: "مسؤول النظام", summary: "يدير القلم والإعدادات والموظفين." },
  case_manager: { name: "مدير القضية", summary: "يعمل على الملفات ضمن إمارة أو فرع محدد." },
  arbitrator: { name: "محكّم", summary: "عضو الهيئة الذي ينظر النزاعات ويوقّع الأحكام." },
  finance: { name: "المالية", summary: "تحوّل الرسوم غير المفوترة إلى فواتير وتسجّل الدفع." },
  lender: { name: "مستخدم الممول", summary: "جهة مدعية ترى محفظتها فقط." },
  customer: { name: "العميل", summary: "المدعى عليه الذي يطّلع على الإخطارات ويحضر الجلسات ويقرأ الحكم." },
};

export const CAPABILITY_AR: Record<Capability, string> = {
  "View all cases": "عرض كل القضايا",
  "Import batches": "استيراد الدفعات",
  "Move stages": "نقل المراحل",
  "Confirm delivery": "تأكيد التسليم",
  "Conduct hearings": "إدارة الجلسات",
  "Issue awards": "إصدار الأحكام",
  "Raise invoices": "إصدار الفواتير",
  "Edit masters": "تعديل البيانات الأساسية",
  "Manage users": "إدارة المستخدمين",
  "Own cases only": "قضاياه فقط",
};

export const MASTER_AR: Record<MasterKey, string> = {
  regions: "المناطق",
  emirates: "الإمارات",
  locations: "المواقع",
  branches: "الفروع",
  lenders: "الممولون",
  products: "المنتجات",
  productClasses: "فئات المنتجات",
  writeoffs: "الشطب",
  lawFirms: "مكاتب المحاماة",
};

export const FIELD_AR: Record<string, string> = {
  Code: "الرمز",
  "ISO code": "رمز ISO",
  "Licence no.": "رقم الترخيص",
  Registration: "رقم التسجيل",
  Region: "المنطقة",
  Emirate: "الإمارة",
  Class: "الفئة",
};
