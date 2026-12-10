import type { MetadataRoute } from "next";
import { appUrl } from "@/lib/app-url";
export default function sitemap(): MetadataRoute.Sitemap{const base=appUrl();return["","/about","/features","/how-it-works","/safety-guide","/organizations","/pricing","/download","/contact","/faq","/help","/accessibility","/emergency-directory","/privacy-policy","/terms","/emergency-disclaimer","/refund-policy","/delete-account","/security"].map((path)=>({url:`${base}${path}`,lastModified:new Date(),changeFrequency:path===""?"weekly":"monthly",priority:path===""?1:0.7}))}
