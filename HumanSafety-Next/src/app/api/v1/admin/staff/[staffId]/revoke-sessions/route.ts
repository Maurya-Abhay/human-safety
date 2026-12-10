import { NextRequest } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/server/auth/admin";
import { connectDb } from "@/server/db/mongoose";
import { StaffAccount, Session, AuditLog } from "@/server/db/models";
import { success, failure } from "@/lib/http";

export async function POST(request:NextRequest,{params}:{params:Promise<{staffId:string}>}){const auth=await requireAdmin("staff.write");if(!auth)return failure("FORBIDDEN","Permission denied.",403);const parsed=z.object({reason:z.string().trim().min(5).max(500)}).safeParse(await request.json().catch(()=>null));if(!parsed.success)return failure("VALIDATION_ERROR","A reason is required.",422);await connectDb();const{staffId}=await params;const staff=await StaffAccount.findById(staffId);if(!staff)return failure("NOT_FOUND","Staff account not found.",404);await Session.updateMany({accountId:staff._id,accountType:"staff",revokedAt:null},{$set:{revokedAt:new Date()}});await AuditLog.create({actorId:auth.account._id,actorType:"staff",action:"staff.sessions.revoked",resourceType:"staff",resourceId:staffId,reason:parsed.data.reason});return success({id:staff.id,sessionsRevoked:true})}
