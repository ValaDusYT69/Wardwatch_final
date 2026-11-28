"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ClipboardCheck, LoaderCircle, Play, Upload } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { MEDIA_BUCKET, safeImageName, validateImage } from "@/lib/media";

export function TaskActions({assignmentId,status,reportId}:{assignmentId:string;status:string;reportId:string}) {
  const [message,setMessage]=useState<string>();
  const [description,setDescription]=useState("");
  const [beforeFiles,setBeforeFiles]=useState<File[]>([]);
  const [afterFiles,setAfterFiles]=useState<File[]>([]);
  const [submitting,setSubmitting]=useState(false);
  const router=useRouter();
  const progressIndex = status === "RESOLVED"
    ? 4
    : status === "RESOLUTION_SUBMITTED"
      ? 3
      : ["IN_PROGRESS", "REVISION_REQUESTED", "REOPEN_REQUESTED", "REOPENED"].includes(status)
        ? 2
        : status === "ACCEPTED"
          ? 1
          : 0;
  const progressSteps = ["Assigned", "Accepted", "Work in progress", "Submitted for review", "Resolved"];

  async function call(action:"accept"|"start"){
    setSubmitting(true);
    const response=await fetch(`/api/assignments/${assignmentId}/${action}`,{method:"POST"});
    const json=await response.json();
    setMessage(response.ok?`${action==="accept"?"Assignment accepted":"Work started"}.`:json.error??"Action failed");
    if(response.ok)router.refresh();
    setSubmitting(false);
  }

  async function submitResolution(){
    setSubmitting(true);setMessage(undefined);
    try{
      const db=createClient();
      const {data:{user}}=await db.auth.getUser();
      if(!user)throw new Error("Sign in to submit resolution evidence.");
      for(const [kind,files] of [["BEFORE",beforeFiles],["AFTER",afterFiles]] as const){
        for(const file of files){
          validateImage(file);
          const path=`${reportId}/${user.id}/${safeImageName(file)}`;
          const {error}=await db.storage.from(MEDIA_BUCKET).upload(path,file,{contentType:file.type,upsert:false});
          if(error)throw error;
          const {error:metadataError}=await db.from("report_media").insert({report_id:reportId,storage_path:path,kind,uploaded_by:user.id});
          if(metadataError){await db.storage.from(MEDIA_BUCKET).remove([path]);throw metadataError;}
        }
      }
      const response=await fetch("/api/resolutions",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({assignmentId,description})});
      const json=await response.json();
      if(!response.ok)throw new Error(json.error??"Resolution submission failed.");
      setMessage("Resolution evidence submitted.");
      router.refresh();
    }catch(error){setMessage(error instanceof Error?error.message:"Resolution submission failed.");}
    finally{setSubmitting(false);}
  }

  return (
    <div className="mt-5 grid max-w-3xl gap-5">
      <ol className="task-progress grid gap-2 sm:grid-cols-5" aria-label="Task progress">
        {progressSteps.map((step, index) => {
          const complete = index < progressIndex;
          const current = index === progressIndex;
          return (
            <li className={`task-progress-step ${complete ? "is-complete" : ""} ${current ? "is-current" : ""}`} key={step} aria-current={current ? "step" : undefined}>
              <span className="task-progress-marker">{complete ? <Check className="size-3.5" aria-hidden="true" /> : index + 1}</span>
              <span className="min-w-0 text-[11px] font-semibold leading-4">{step}</span>
            </li>
          );
        })}
      </ol>
      <div className="flex flex-wrap gap-3">
        {status === "ASSIGNED" && (
          <button disabled={submitting} className="primary-button disabled:opacity-60" onClick={() => void call("accept")}>
            {submitting ? <LoaderCircle className="size-4 animate-spin" /> : <ClipboardCheck className="size-4" />}
            {submitting ? "Processing..." : "Accept assignment"}
          </button>
        )}
        {status === "ACCEPTED" && (
          <button disabled={submitting} className="primary-button disabled:opacity-60" onClick={() => void call("start")}>
            {submitting ? <LoaderCircle className="size-4 animate-spin" /> : <Play className="size-4" />}
            {submitting ? "Processing..." : "Start work"}
          </button>
        )}
      </div>
      {(status === "IN_PROGRESS" || status === "REVISION_REQUESTED") && (
        <div className="grid gap-4 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 sm:p-5">
          <div>
            <p className="text-sm font-bold text-slate-900">Document the work</p>
            <p className="mt-1 text-xs leading-5 text-slate-500">A clear note and before/after evidence help reviewers verify the outcome.</p>
          </div>
          <label className="grid gap-2 text-sm font-bold text-slate-700">
            Work description
            <textarea value={description} onChange={(event) => setDescription(event.target.value)} minLength={20} maxLength={4000} placeholder="Describe the completed work" className="min-h-28 rounded-xl border border-slate-200 bg-white p-3 font-normal" />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-2 rounded-xl border border-slate-200 bg-white p-3 text-sm font-bold text-slate-700">
              <span className="flex items-center gap-2"><Upload className="size-4 text-slate-400" aria-hidden="true" /> Before-work photos</span>
              <input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={(event) => setBeforeFiles(Array.from(event.target.files ?? []))} className="block w-full text-xs font-medium text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:px-3 file:py-2 file:font-bold file:text-emerald-800" />
            </label>
            <label className="grid gap-2 rounded-xl border border-slate-200 bg-white p-3 text-sm font-bold text-slate-700">
              <span className="flex items-center gap-2"><Upload className="size-4 text-slate-400" aria-hidden="true" /> After-work photos</span>
              <input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={(event) => setAfterFiles(Array.from(event.target.files ?? []))} className="block w-full text-xs font-medium text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:px-3 file:py-2 file:font-bold file:text-emerald-800" />
            </label>
          </div>
          <button disabled={submitting || description.trim().length < 20} onClick={() => void submitResolution()} className="primary-button w-fit disabled:cursor-not-allowed disabled:opacity-60">
            {submitting ? <LoaderCircle className="size-4 animate-spin" /> : <ClipboardCheck className="size-4" />}
            {submitting ? "Submitting..." : "Submit resolution evidence"}
          </button>
        </div>
      )}
      {message && <p role="status" className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700">{message}</p>}
    </div>
  );
}
