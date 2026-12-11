"use client";

import { useEffect,useState } from "react";
import { fetchAssessment } from "./client";

const api="/api/assessment-reviews";
const button="rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-50";
const input="block w-full rounded-lg border bg-transparent px-3 py-2 text-sm";
type Rubric={label:string;criterion:string}[];
type Outcome="MET"|"PARTIAL"|"NOT_MET"|"NOT_ASSESSED";
type Assignment={questionId:string;reviewerName:string|null;submittedAt:string|null;feedback:{criteria:{index:number;outcome:Outcome}[];comment:string}|null};
const outcomes:Record<Outcome,string>={MET:"Хангасан",PARTIAL:"Хэсэгчлэн хангасан",NOT_MET:"Хангаагүй",NOT_ASSESSED:"Үнэлэгдээгүй"};

export function OwnerReviews({runId}:{runId:string}){
  const [data,setData]=useState<{questions:{id:string;prompt:string;rubric:Rubric}[];assignments:Assignment[]}|null>(null);
  const [reviewers,setReviewers]=useState<{id:string;name:string}[]>([]);
  const [query,setQuery]=useState("");
  const [reviewer,setReviewer]=useState("");
  const [question,setQuestion]=useState("");
  const [consent,setConsent]=useState(false);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const [revision,setRevision]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    fetchAssessment<NonNullable<typeof data>>(api+"?view=owner&runId="+runId,undefined,controller.signal)
      .then(setData).catch(reason=>{if(!controller.signal.aborted)setError(reason.message);});
    return ()=>controller.abort();
  },[runId,revision]);
  async function act(payload:unknown){
    setBusy(true);setError("");
    try{ await fetchAssessment(api,payload);setRevision(value=>value+1);setQuestion("");setConsent(false); }
    catch(reason){setError(reason instanceof Error?reason.message:"Хүсэлт амжилтгүй.");}
    finally{setBusy(false);}
  }
  if(!data?.questions.length)return error?<p role="alert">{error}</p>:null;
  const free=data.questions.filter(row=>!data.assignments.some(assignment=>assignment.questionId===row.id));
  return <section className="space-y-3 rounded-xl border p-3">
    <h3 className="font-semibold">Мэргэжилтний шалгуурт үнэлгээ</h3>
    {error&&<p role="alert" className="text-sm">{error}</p>}
    {data.assignments.map(row=>{
      const item=data.questions.find(question=>question.id===row.questionId);
      return <article className="space-y-1 rounded-lg border p-2 text-sm" key={row.questionId}>
        <h4 className="font-semibold">{item?.prompt}</h4><p>{row.reviewerName} · {row.submittedAt?"Үнэлсэн":"Хүлээгдэж буй"}</p>
        {row.feedback?.criteria.map(criterion=><p key={criterion.index}>{item?.rubric[criterion.index]?.label} · {outcomes[criterion.outcome]}</p>)}
        {row.feedback?.comment&&<p className="whitespace-pre-wrap break-words">{row.feedback.comment}</p>}
        {!row.submittedAt&&<button className={button} disabled={busy} onClick={()=>void act({action:"revoke",runId,questionId:row.questionId})}>Хуваалцах зөвшөөрлийг цуцлах</button>}
      </article>;
    })}
    {free.length>0&&<div className="space-y-2 text-sm">
      <label>Хариулт<select className={input} value={question} onChange={event=>{setQuestion(event.target.value);setConsent(false);}}>
        <option value="">Сонгоно уу</option>{free.map(row=><option key={row.id} value={row.id}>{row.prompt}</option>)}</select></label>
      <div className="flex flex-wrap items-end gap-2"><label>Мэргэжилтний нэр<input className={input} value={query} onChange={event=>setQuery(event.target.value)}/></label>
        <button className={button} onClick={async()=>{
          setReviewer("");setError("");
          try{const result=await fetchAssessment<{items:typeof reviewers}>(api+"?view=reviewers&q="+encodeURIComponent(query));setReviewers(result.items);}
          catch(reason){setError(reason instanceof Error?reason.message:"Хайлт амжилтгүй.");}
        }}>Хайх</button></div>
      <label>Мэргэжилтэн<select className={input} value={reviewer} onChange={event=>{setReviewer(event.target.value);setConsent(false);}}>
        <option value="">Сонгоно уу</option>{reviewers.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
      <label className="block"><input type="checkbox" checked={consent} onChange={event=>setConsent(event.target.checked)}/> Сонгосон хариултыг энэ мэргэжилтэнд шалгуулахаар хуваалцахыг зөвшөөрнө.</label>
      <button className={button} disabled={busy||!consent||!reviewer||!question}
        onClick={()=>void act({action:"assign",runId,questionId:question,reviewerId:reviewer,consent})}>Үнэлүүлэх хүсэлт илгээх</button>
    </div>}
  </section>;
}

export function SpecialistReview(){
  const [rows,setRows]=useState<{runId:string;questionId:string}[]>([]);
  const [selected,setSelected]=useState<(typeof rows)[number]|null>(null);
  const [material,setMaterial]=useState<{prompt:string;answer:string;version:number;rubric:Rubric}|null>(null);
  const [grades,setGrades]=useState<Record<number,Outcome>>({});
  const [comment,setComment]=useState("");
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [busy,setBusy]=useState(false);
  const [revision,setRevision]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    fetchAssessment<{items:typeof rows}>(api,undefined,controller.signal).then(data=>setRows(data.items)).catch(reason=>{if(!controller.signal.aborted)setError(reason.message);});
    return ()=>controller.abort();
  },[revision]);
  return <section className="space-y-4">
    {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
    {!rows.length&&<p>Хүлээгдэж буй хүсэлт алга.</p>}
    <div className="flex flex-wrap gap-2">{rows.map((row,index)=><button key={row.runId+row.questionId} className={button} disabled={busy} onClick={async()=>{
      setError("");setNotice("");setBusy(true);
      try{
        setMaterial(await fetchAssessment(api+"?"+new URLSearchParams({view:"material",...row})));
        setSelected(row);setGrades({});setComment("");
      }catch(reason){setError(reason instanceof Error?reason.message:"Хүсэлт амжилтгүй.");}
      finally{setBusy(false);}
    }}>Хариулт {index+1}</button>)}</div>
    {material&&selected&&<form className="space-y-3 rounded-xl border p-4" onSubmit={async event=>{
      event.preventDefault();setBusy(true);setError("");
      try{
        await fetchAssessment(api,{action:"grade",...selected,feedback:{comment,criteria:Object.entries(grades).map(([index,outcome])=>({index:Number(index),outcome}))}});
        setSelected(null);setMaterial(null);setRevision(value=>value+1);setNotice("Үнэлгээ хадгалагдлаа.");
      }catch(reason){setError(reason instanceof Error?reason.message:"Үнэлгээ хадгалагдсангүй.");}
      finally{setBusy(false);}
    }}>
      <h2 className="font-semibold">{material.prompt} · v{material.version}</h2>
      <p className="whitespace-pre-wrap break-words rounded-lg border p-3">{material.answer}</p>
      {material.rubric.map((criterion,index)=><label key={index} className="block text-sm">
        <strong>{criterion.label}</strong> · {criterion.criterion}
        <select className={input} required value={grades[index]??""} onChange={event=>setGrades(current=>({...current,[index]:event.target.value as Outcome}))}>
          <option value="">Үнэлгээ сонгох</option>{Object.entries(outcomes).map(([key,label])=><option key={key} value={key}>{label}</option>)}
        </select></label>)}
      <label>Тайлбар<textarea className={input} maxLength={4000} value={comment} onChange={event=>setComment(event.target.value)}/></label>
      <button className={button} disabled={busy||Object.values(grades).filter(Boolean).length!==material.rubric.length}>Үнэлгээ хадгалах</button>
    </form>}
  </section>;
}
