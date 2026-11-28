import { NextResponse } from "next/server";
import { ZodError } from "zod";
export function ok<T>(data:T,status=200){ return NextResponse.json({data},{status}); }
export function apiError(error:unknown){
  if(error instanceof ZodError) return NextResponse.json({error:"Invalid request",details:error.flatten()},{status:400});
  const message=error instanceof Error?error.message:"Unexpected error";
  const code=typeof error==="object"&&error!==null&&"code" in error?String(error.code):"";
  const status=code==="42501"?403:/not found/i.test(message)?404:/required|not authorized|permission/i.test(message)?403:400;
  return NextResponse.json({error:message},{status});
}
