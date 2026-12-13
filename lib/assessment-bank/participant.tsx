"use client";

import { useEffect, useState } from "react";
import { OwnerReviews } from "./reviews";
import { fetchAssessment } from "./client";

export type ParticipantAnswer = { kind:"VALUE"; value:string|string[]|number } | { kind:"NA"|"UNKNOWN" };
type Answer = ParticipantAnswer;
type Facet = { code:string; label:string };
type Item = { href?:string; id:string; code:string; directions?:string[]; subcategories?:Facet[]; tags?:Facet[]; title:string; description:string; size:string; category:string; ages:string[] };
type History = { id:string; assessmentId:string; title:string; assessmentVersion:number; startedAt:string; completedAt:string|null };
type Info = { id:string; title:string; version:number; description:string; safety:string; subjectRoles:string[]; respondentRoles:string[]; selfAssessment:string; intake:{code:string;required:boolean}[]; ageRequired:boolean };
export type ParticipantQuestion = { id:string; version:number; prompt:string; description?:string; presentation:string; type:string;
  required:boolean; min?:number; max?:number; step?:number; minLabel?:string; maxLabel?:string; timeRange:string; allowNA:boolean; allowUnknown:boolean;
  options:{id:string;label:string;matchLabel?:string}[] };
type ResultGroup = {key:string;label?:string;value:number|null;count:number};
type Result = { status:string; answered:number; available:number; score:number|null; band:{label:string;level?:number;outcome?:string}|null;
  profile:ResultGroup[]; directions:ResultGroup[]; subcategories:ResultGroup[]; dimensions:ResultGroup[]; competencies:ResultGroup[];
  patterns:string[]; qualitative:{id:string;status:string}[];
  comparison:{competencyId:string;observed:number;selfReported:number;delta:number}[] };
type Run = { id:string; title:string; revision:number; answers:Record<string,Answer>; questions:ParticipantQuestion[]; result:Result|null;
  selfTargets:string[]; selfReport:Record<string,number>; selfAssessment:string; comparableMeasure:string|null; safety:string; completedAt:string|null };
type Wheel = { id:string; savedAt:string; content:{satisfaction:number[]} };
type Competency = {id:string;title:string};
const api="/api/assessments";
const card="rounded-2xl border border-slate-300 p-4 sm:p-6 dark:border-slate-700";
const field="block w-full min-w-0 rounded-lg border border-slate-400 bg-transparent px-3 py-2";
const btn="rounded-lg border border-slate-400 px-3 py-2 text-sm font-semibold disabled:opacity-50";
const action="rounded-lg bg-blue-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";
const names:Record<string,string>={
  SELF:"Өөрөө", PARENT:"Эцэг эх", CHILD:"Хүүхэд", ADULT:"Насанд хүрэгчид", TEACHER:"Багш", OTHER:"Бусад",
  SHORT:"Богино", STANDARD:"Стандарт", DETAILED:"Дэлгэрэнгүй", CUSTOM:"Өөрийн тохиргоо",
  ALL_AGES:"Бүх нас", ADOLESCENT:"Өсвөр нас", SENIOR:"Ахмад настан",
  KNOWLEDGE:"Мэдлэг", UNDERSTANDING:"Ойлголт", SKILL:"Чадвар", HABIT:"Дадал", TRAIT:"Хувь хүний онцлог",
  ACQUIRED:"Эзэмшсэн", DEVELOP:"Хөгжүүлэх боломжтой", ATTENTION:"Анхаарах шаардлагатай",
  NOT_ASSESSED:"Үнэлэгдээгүй", NOT_APPLICABLE:"Хамаарахгүй", RESULT:"Үр дүн",
  p1:"Сэтгэл зүй",p2:"Эрүүл мэнд",p7:"Боловсрол",p3:"Санхүү",p8:"Хууль",p10:"Нийгэм",p11:"Технологи",p9:"Амьдрах орчин",
};
type BaselineValue=string|number|null;
type Baseline={ values:Record<string,BaselineValue>;age:number|null;ageGroup:string|null };
type BaselineField={code:string;label:string;inputType:"TEXT"|"NUMBER"|"DATE";options?:string[]};
const ageOptions=["CHILD","ADOLESCENT","ADULT","SENIOR"];
const wheelOrder=["p1","p2","p7","p3","p8","p10","p11","p9"];

export function QuestionField({item,answer,onChange}:{item:ParticipantQuestion;answer?:Answer;onChange:(answer?:Answer)=>void}) {
  const value=answer?.kind==="VALUE"?answer.value:undefined;
  const radio = ["SINGLE_CHOICE","TRUE_FALSE","SCENARIO"].includes(item.type);
  const numeric = item.type==="SCALE"||item.type==="NUMBER";
  const open = item.type==="TEXT"||item.presentation==="PRACTICAL";
  const selected=Array.isArray(value)?value:[];
  return <fieldset className="min-w-0 space-y-2">
    <legend className="max-w-full break-words font-semibold">{item.prompt}{item.required?" *":""}</legend>
    {item.description && <p className="break-words text-sm">{item.description}</p>}
    {item.timeRange && <p className="text-sm">{item.timeRange}</p>}
    {open ? <textarea className={field} aria-label={item.prompt} value={typeof value==="string"?value:""} maxLength={8000} rows={3}
      onChange={event=>onChange(event.target.value?{kind:"VALUE",value:event.target.value}:undefined)} />
    : numeric ? <label className="block text-sm">{item.minLabel??item.min} – {item.maxLabel??item.max}
      <input className={field} type="number" min={item.min} max={item.max} step={item.step??"any"} value={typeof value==="number"?value:""}
        onChange={event=>onChange(event.target.value===""?undefined:{kind:"VALUE",value:Number(event.target.value)})}/></label>
    : item.type==="ORDERING" ? <div className="space-y-2">
      <p className="text-sm">Хариултуудыг дарааллаар сонгоно уу.</p>
      <ol className="list-inside list-decimal text-sm">{selected.map(id=><li key={id}>{item.options.find(row=>row.id===id)?.label}</li>)}</ol>
      <div className="flex flex-wrap gap-2">{item.options.filter(option=>!selected.includes(option.id)).map(option=>
        <button type="button" key={option.id} className={btn} onClick={()=>onChange({kind:"VALUE",value:[...selected,option.id]})}>{option.label}</button>)}</div>
    </div>:item.type==="MATCHING"?<div className="grid gap-2 sm:grid-cols-2">
      {item.options.map(option=><label key={option.id} className="text-sm">{option.label}
        <select className={field} value={selected.find(row=>row.startsWith(option.id+"="))?.split("=")[1]??""} onChange={event=>{
          const remaining=selected.filter(row=>!row.startsWith(option.id+"="));
          if(event.target.value)remaining.push(option.id+"="+event.target.value);
          onChange(remaining.length?{kind:"VALUE",value:remaining}:undefined);
        }}><option value="">Сонгоно уу</option>{item.options.map(match=><option key={match.id} value={match.id}>{match.matchLabel??match.label}</option>)}</select>
      </label>)}</div>
    :<div className="space-y-1">{item.options.map(option=><label className="flex items-start gap-2 text-sm" key={option.id}>
      <input type={radio?"radio":"checkbox"} name={item.id} checked={radio?value===option.id:selected.includes(option.id)}
        onChange={event=>{
          if(radio) onChange({kind:"VALUE",value:option.id});
          else {
            const values=event.target.checked?[...selected,option.id]:selected.filter(id=>id!==option.id);
            onChange(values.length?{kind:"VALUE",value:values}:undefined);
          }
        }}/>{option.label}</label>)}</div>}
    <div className="flex flex-wrap gap-2">
      {item.allowNA && <button type="button" className={btn} aria-pressed={answer?.kind==="NA"} onClick={()=>onChange({kind:"NA"})}>Хамаарахгүй</button>}
      {item.allowUnknown && <button type="button" className={btn} aria-pressed={answer?.kind==="UNKNOWN"} onClick={()=>onChange({kind:"UNKNOWN"})}>Мэдэхгүй</button>}
      {answer && <button type="button" className={btn} onClick={()=>onChange(undefined)}>Хариултыг цэвэрлэх</button>}
    </div>
  </fieldset>;
}

function Group({title,items,resolve}:{title:string;items:ResultGroup[];resolve?:(key:string)=>string}){
  if(!items.length)return null;
  return <section><h3 className="font-semibold">{title}</h3><ul className="space-y-1 text-sm">{items.map(item=>
    <li key={item.key}>{item.label??resolve?.(item.key)??names[item.key]??item.key} · {item.value??"Үнэлэгдээгүй"} ({item.count})</li>)}</ul></section>;
}

export function AssessmentParticipant(){
  const [ageGroup,setAgeGroup]=useState("");
  const [query,setQuery]=useState("");
  const [linkedId,setLinkedId]=useState("");
  const [direction,setDirection]=useState("");
  const [subcategory,setSubcategory]=useState("");
  const [tag,setTag]=useState("");
  const [baseline,setBaseline]=useState<Baseline|null>(null);
  const [baselineFields,setBaselineFields]=useState<BaselineField[]>([]);
  const [subjects,setSubjects]=useState<{id:string;label:string}[]>([]);
  const [subjectId,setSubjectId]=useState("");
  const [values,setValues]=useState<Record<string,BaselineValue>>({});
  const [intakeConsent,setIntakeConsent]=useState(false);
  const [remember,setRemember]=useState(false);
  const [newSubject,setNewSubject]=useState("");
  const [list,setList]=useState<Item[]>([]);
  const [history,setHistory]=useState<History[]>([]);
  const [historyPage,setHistoryPage]=useState(1);
  const [wheel,setWheel]=useState<Wheel[]>([]);
  const [competencies,setCompetencies]=useState<Competency[]>([]);
  const [info,setInfo]=useState<Info|null>(null);
  const [run,setRun]=useState<Run|null>(null);
  const [answers,setAnswers]=useState<Record<string,Answer>>({});
  const [selfReport,setSelfReport]=useState<Record<string,number>>({});
  const [subjectRole,setSubjectRole]=useState("SELF");
  const [subjectLabel,setSubjectLabel]=useState("");
  const [respondentRole,setRespondentRole]=useState("SELF");
  const [previousId,setPreviousId]=useState("");
  const [consent,setConsent]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [busy,setBusy]=useState(false);

  useEffect(()=>{
    const controller=new AbortController();
    const signal=controller.signal;
    setLinkedId(new URLSearchParams(window.location.search).get("assessment") ?? "");
    fetchAssessment<{items:Item[]}>("/api/assessment-catalog?view=participant",undefined,signal).then(result=>setList(result.items)).catch(reason=>{if(!signal.aborted)setError(reason.message);});
    fetchAssessment<Baseline>("/api/baseline",undefined,signal).then(row=>{
      setBaseline(row);setAgeGroup(current=>current||row.ageGroup||"");
    }).catch(()=>{});
    fetchAssessment<{fields:BaselineField[]}>("/api/baseline?view=fields",undefined,signal).then(row=>setBaselineFields(row.fields)).catch(()=>{});
    fetchAssessment<{subjects:{id:string;label:string}[]}>("/api/baseline?view=subjects",undefined,signal).then(row=>setSubjects(row.subjects)).catch(()=>{});
    fetchAssessment<{items:Wheel[]}>(api+"?view=wheel",undefined,signal).then(result=>setWheel(result.items)).catch(()=>{});
    async function loadCompetencies(){
      const result: Competency[]=[];
      let after="";
      do {
        const page=await fetchAssessment<{items:Competency[];next:string|null}>("/api/competencies?limit=100&after="+encodeURIComponent(after),undefined,signal);
        result.push(...page.items);
        after=page.next??"";
      } while(after && !signal.aborted);
      if(!signal.aborted)setCompetencies(result);
    }
    void loadCompetencies().catch(()=>{});
    return ()=>controller.abort();
  },[]);
  useEffect(()=>{
    const controller=new AbortController();
    fetchAssessment<{items:History[]}>(api+"?view=history&page="+historyPage,undefined,controller.signal)
      .then(result=>setHistory(result.items)).catch(reason=>{if(!controller.signal.aborted)setError(reason.message);});
    return ()=>controller.abort();
  },[historyPage]);
  async function work(task:()=>Promise<void>){
    setBusy(true);setError("");setNotice("");
    try{await task();}catch(reason){setError(reason instanceof Error?reason.message:"Хүсэлт амжилтгүй.");}
    finally{setBusy(false);}
  }
  function showRun(value:Run){setRun(value);setAnswers(value.answers);setSelfReport(value.selfReport);setInfo(null);}
  async function refreshHistory(){const result=await fetchAssessment<{items:History[]}>(api+"?view=history&page="+historyPage);setHistory(result.items);}
  const name=(id:string)=>competencies.find(row=>row.id===id)?.title??id;
  const result=run?.result;
  const facets = (key: "subcategories" | "tags") =>
    [...new Map(list.flatMap(item => (item[key] ?? []).map(value => [value.code, value] as const))).values()]
      .sort((left, right) => left.label.localeCompare(right.label, "mn"));
  const normalizeSearch = (value: string) => value.normalize("NFKC").toLocaleLowerCase("mn").trim();
  const search = normalizeSearch(query);
  const filtered = list.filter(item => {
    if (ageGroup && item.ages.length && !item.ages.includes("ALL_AGES") && !item.ages.includes(ageGroup)) return false;
    if (direction && !item.directions?.includes(direction)) return false;
    if (subcategory && !item.subcategories?.some(value => value.code === subcategory)) return false;
    if (tag && !item.tags?.some(value => value.code === tag)) return false;
    return !search || normalizeSearch([
      item.title, item.description, item.code, ...(item.directions ?? []).map(code => names[code] ?? code),
      ...(item.subcategories ?? []).map(value => value.label), ...(item.tags ?? []).map(value => value.label),
    ].join(" ")).includes(search);
  });
  const linked = list.find(item=>item.id===linkedId);
  const shown = linked ? [linked,...filtered.filter(item=>item.id!==linkedId)] : filtered;
  const intake=info?[...(info.intake??[]),...(info.ageRequired&&!(info.intake??[]).some(row=>row.code==="birth_date")?[{code:"birth_date",required:true}]:[])]:[];
  async function loadSubject(id:string){
    setSubjectId(id);setValues({});setIntakeConsent(false);
    if(id){const result=await fetchAssessment<Baseline>("/api/baseline?subject="+id);setValues(result.values);}
  }

  return <div className="space-y-4">
    {error && <p role="alert" className="rounded-lg border border-red-400 p-3 text-sm">{error}</p>}
    {notice && <p role="status" className="rounded-lg border border-blue-400 p-3 text-sm">{notice}</p>}
    {!run && <section id="catalog" className={card}><h2 className="mb-3 text-lg font-semibold">Найман чиглэлийн үнэлгээ</h2>
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <label className="block text-sm sm:col-span-2">Хайх
        <input className={field} type="search" value={query} onChange={event=>{setLinkedId("");setQuery(event.target.value);}} placeholder="Нэр, код, дэд сэдэв, TAG"/>
      </label>
      <label className="block text-sm">Чиглэл<select className={field} value={direction} onChange={event=>{setLinkedId("");setDirection(event.target.value);}}>
        <option value="">Бүх чиглэл</option>{wheelOrder.map(code=><option key={code} value={code}>{names[code]}</option>)}
      </select></label>
      <label className="block text-sm">Дэд сэдэв<select className={field} value={subcategory} onChange={event=>{setLinkedId("");setSubcategory(event.target.value);}}>
        <option value="">Бүх дэд сэдэв</option>{facets("subcategories").map(value=><option key={value.code} value={value.code}>{value.label}</option>)}
      </select></label>
      <label className="block text-sm">TAG<select className={field} value={tag} onChange={event=>{setLinkedId("");setTag(event.target.value);}}>
        <option value="">Бүх TAG</option>{facets("tags").map(value=><option key={value.code} value={value.code}>{value.label}</option>)}
      </select></label>
      <label className="block text-sm">Насны ангилал<select className={field} value={ageGroup} onChange={event=>{setLinkedId("");setAgeGroup(event.target.value);}}>
        <option value="">Бүх үнэлгээг харах</option>{ageOptions.map(age=><option key={age} value={age}>{names[age]}</option>)}</select></label>
      </div>
      {!shown.length && <p className="text-sm">Тохирох нийтлэгдсэн үнэлгээ алга.</p>}
      <ul className="grid gap-3 sm:grid-cols-2">{shown.map(item=><li key={item.id} className={card}>
        <h3 className="font-semibold">{item.title}</h3>
        <p className="my-1 text-sm">{item.description}</p>
        <p className="my-2 text-xs">{[names[item.size]??item.size,...item.ages.map(age=>names[age]??age)].filter(Boolean).join(" · ")}</p>
        {item.href ? <a className={btn} href={new URL(item.href).pathname}>Нээх</a> :
        <button className={btn} disabled={busy} onClick={()=>void work(async()=>{
          const next=await fetchAssessment<Info>(api+"?view=info&id="+item.id);
          setInfo(next);setSubjectRole(next.subjectRoles[0]??"SELF");setRespondentRole(next.respondentRoles[0]??"SELF");
          setSubjectLabel("");setPreviousId("");setConsent(false);setSubjectId("");setValues((next.subjectRoles[0]??"SELF")==="SELF"?baseline?.values??{}:{});setIntakeConsent(false);setRemember(false);
        })}>Нээх</button>}
      </li>)}</ul>
    </section>}
    {info && <section className={card}>
      <h2 className="text-lg font-semibold">{info.title}</h2>
      {info.safety && <p className="my-2 whitespace-pre-wrap text-sm">{info.safety}</p>}
      <p className="my-2 text-sm">Энэ үнэлгээ эмнэлгийн болон сэтгэцийн онош тавихгүй.</p>
      <form className="grid gap-3 sm:grid-cols-2" onSubmit={event=>{
        event.preventDefault();
        void work(async()=>{
          const selected=Object.fromEntries(intake.filter(row=>values[row.code]!==undefined).map(row=>[row.code,values[row.code]]));
          if(intake.length&&remember)await fetchAssessment("/api/baseline",{action:"save",values:selected,consent:true,
            ...(subjectId?{subject:{id:subjectId}}:{})});
          const value=await fetchAssessment<Run>(api,{action:"start",id:info.id,version:info.version,subjectRole,respondentRole,
            subjectLabel:subjectLabel.trim()||undefined,subjectId:subjectId||undefined,baseline:selected,intakeConsent,previousId:previousId||undefined,consent});
          showRun(value);await refreshHistory();
        });
      }}>
        <label className="text-sm">Үнэлүүлэгч<select className={field} value={subjectRole} onChange={event=>{setSubjectRole(event.target.value);setSubjectId("");setValues(event.target.value==="SELF"?baseline?.values??{}:{});setIntakeConsent(false);}}>
          {(info.subjectRoles.length?info.subjectRoles:["SELF","CHILD","OTHER"]).map(role=><option key={role} value={role}>{names[role]??role}</option>)}</select></label>
        <label className="text-sm">Хариулагч<select className={field} value={respondentRole} onChange={event=>setRespondentRole(event.target.value)}>
          {(info.respondentRoles.length?info.respondentRoles:["SELF","PARENT","TEACHER","OTHER"]).map(role=><option key={role} value={role}>{names[role]??role}</option>)}</select></label>
        {subjectRole!=="SELF"&&intake.length>0&&<div className="space-y-2 sm:col-span-2">
          <label className="text-sm">Үнэлүүлэгчийн бүртгэл<select className={field} value={subjectId} onChange={event=>void work(()=>loadSubject(event.target.value))}>
            <option value="">Сонгоно уу</option>{subjects.map(row=><option key={row.id} value={row.id}>{row.label}</option>)}</select></label>
          <div className="flex flex-wrap items-end gap-2"><label className="text-sm">Шинэ үнэлүүлэгчийн товч нэр<input className={field} value={newSubject} maxLength={100} onChange={event=>setNewSubject(event.target.value)}/></label>
            <button className={btn} type="button" disabled={busy||!newSubject.trim()} onClick={()=>void work(async()=>{
              const label=newSubject.trim();
              const row=await fetchAssessment<{id:string}>("/api/baseline",{action:"save",values:{},subject:{label},consent:true});
              setSubjects(current=>[...current,{id:row.id,label}]);await loadSubject(row.id);setNewSubject("");
            })}>Үнэлүүлэгч нэмэх</button></div>
        </div>}
        {intake.length>0&&<fieldset className="grid gap-2 rounded-xl border p-3 sm:col-span-2 sm:grid-cols-2">
          <legend className="font-semibold">Эхлэлийн мэдээлэл</legend>
          {intake.map(row=>{
            const fieldData=baselineFields.find(field=>field.code===row.code);
            const change=(value:BaselineValue)=>setValues(current=>({...current,[row.code]:value}));
            return <label className="text-sm" key={row.code}>{fieldData?.label??(row.code==="birth_date"?"Төрсөн огноо":row.code)} {row.required?"*":""}
              {fieldData?.options?<select className={field} required={row.required} value={values[row.code]??""} onChange={event=>change(event.target.value||null)}>
                <option value="">Сонгоно уу</option>{fieldData.options.map(option=><option key={option}>{option}</option>)}</select>
                :<input className={field} required={row.required} type={fieldData?.inputType==="NUMBER"?"number":fieldData?.inputType==="DATE"||row.code==="birth_date"?"date":"text"}
                  step="any" maxLength={500} value={values[row.code]??""} onChange={event=>change(event.target.value===""?null:fieldData?.inputType==="NUMBER"?Number(event.target.value):event.target.value)}/>}</label>;
          })}
          <label className="text-sm sm:col-span-2"><input type="checkbox" required checked={intakeConsent} onChange={event=>setIntakeConsent(event.target.checked)}/> Эдгээр мэдээллийг энэ үнэлгээнд ашиглахыг зөвшөөрнө.</label>
          <label className="text-sm sm:col-span-2"><input type="checkbox" checked={remember} onChange={event=>setRemember(event.target.checked)}/> Дараагийн асуумжид дахин ашиглахаар хадгалах</label>
        </fieldset>}
        {subjectRole!=="SELF" && !intake.length && <label className="text-sm">Үнэлүүлэгчийн таних товч нэр (сонголтоор)
          <input className={field} maxLength={100} value={subjectLabel} onChange={event=>setSubjectLabel(event.target.value)}/></label>}
        {info.selfAssessment==="PREVIOUS" && <>
          <label className="text-sm">Өмнөх өөрийн үнэлгээ<select className={field} value={previousId} onChange={event=>setPreviousId(event.target.value)}>
            <option value="">Сонгоогүй</option>{history.filter(row=>row.assessmentId===info.id&&row.completedAt).map(row=>
              <option key={row.id} value={row.id}>{row.title} · {row.completedAt?.slice(0,10)} · v{row.assessmentVersion}</option>)}</select></label>
          {previousId && <label className="text-sm"><input type="checkbox" checked={consent} onChange={event=>setConsent(event.target.checked)}/> Нийцэх өмнөх өөрийн үнэлгээг ашиглахыг зөвшөөрнө.</label>}
        </>}
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <button className={action} disabled={busy||Boolean(previousId&&!consent)||intake.length>0&&(!intakeConsent||subjectRole!=="SELF"&&!subjectId)}>Үнэлгээ эхлэх</button>
          <button className={btn} type="button" onClick={()=>setInfo(null)}>Хаах</button>
        </div>
      </form>
    </section>}
    {run && <section className={card+" space-y-4"}>
      <div className="flex flex-wrap justify-between gap-2"><h2 className="text-lg font-semibold">{run.title}</h2>
        <button className={btn} disabled={busy} onClick={()=>setRun(null)}>Үнэлгээний жагсаалт</button></div>
      {run.safety && <p className="whitespace-pre-wrap text-sm">{run.safety}</p>}
      {!result && <>
        {run.questions.map(question=><div className={card} key={question.id}><QuestionField item={question} answer={answers[question.id]} onChange={answer=>{
          setAnswers(current=>{
            if(answer)return {...current,[question.id]:answer};
            const remaining={...current};delete remaining[question.id];return remaining;
          });
        }}/></div>)}
        {run.selfAssessment==="CURRENT" && run.selfTargets.length>0 && <fieldset className="grid gap-2 sm:grid-cols-2">
          <legend className="font-semibold">Өөрийн үнэлгээ · 0–10</legend>
          {run.selfTargets.map(id=><label key={id} className="text-sm">{name(id)}<input className={field} type="number" min="0" max="10" step="any"
            value={selfReport[id]??""} onChange={event=>{
              const next={...selfReport};
              if(event.target.value==="")delete next[id];else next[id]=Number(event.target.value);
              setSelfReport(next);
            }}/></label>)}
        </fieldset>}
        <div className="flex flex-wrap gap-2">{[false,true].map(complete=><button key={String(complete)} className={complete?action:btn} disabled={busy}
          onClick={()=>void work(async()=>{
            const value=await fetchAssessment<Run>(api,{action:"update",id:run.id,revision:run.revision,answers,
              ...(run.selfAssessment==="CURRENT"?{selfReport}:{}),complete});
            showRun(value);setNotice(complete?"Үр дүн хадгалагдлаа.":"Явц хадгалагдлаа.");await refreshHistory();
          })}>{complete?"Үнэлгээг дуусгах":"Түр хадгалах, үргэлжлүүлэх"}</button>)}</div>
      </>}
      {result && <div className="space-y-3">
        <h3 className="font-semibold">{names[result.status]??result.status}</h3>
        <a className={btn+" inline-flex"} href={"/conclusions?source="+encodeURIComponent(run.id)}>Дүгнэлт боловсруулах</a>
        <p className="text-sm">{result.answered}/{result.available} хариулсан {result.score!==null&&`· Оноо ${result.score}`}</p>
        {result.band && <p className="text-sm">{result.band.label}{result.band.outcome&&` · ${names[result.band.outcome]??result.band.outcome}`}{result.band.level&&` · Түвшин ${result.band.level}`}</p>}
        {result.patterns.length>0 && <p className="text-sm">{result.patterns.join(" · ")}</p>}
        {result.qualitative.length>0 && <OwnerReviews key={run.id} runId={run.id} />}
        <Group title="Дэд хэмжигдэхүүн" items={result.profile}/><Group title="Чиглэл" items={result.directions}/>
        <Group title="Дэд ангилал" items={result.subcategories}/><Group title="Үзүүлэлт" items={result.dimensions}/>
        <Group title="Чадвар" items={result.competencies} resolve={key=>{const [id,dimension,evidence]=key.split(":");return name(id)+" · "+(names[dimension]??dimension)+" · "+(evidence==="OBSERVED"?"Шалгасан":"Өөрийн тайлагнал");}}/>
        {result.comparison.length>0 && <section className="space-y-2"><h3 className="font-semibold">Өөрийн тайлагнал ба шалгасан чадвар</h3>
          {result.comparison.map(row=><div key={row.competencyId} className="space-y-1 text-sm"><p>{name(row.competencyId)} · Зөрүү {row.delta}</p>
            <label className="block">Өөрийн үнэлгээ {row.selfReported}/10 <meter className="w-full" min="0" max="10" value={row.selfReported}/></label>
            <label className="block">Шалгасан {row.observed}/10 <meter className="w-full" min="0" max="10" value={row.observed}/></label>
          </div>)}</section>}
      </div>}
    </section>}
    <section id="history" className={card}><h2 className="mb-3 font-semibold">Миний үнэлгээ, дүгнэлтүүд</h2>
      <a className="mb-3 inline-block text-sm underline" href="/conclusions">Миний дүгнэлтүүд</a>
      {!history.length&&<p className="text-sm">Түүх алга.</p>}
      <ul className="space-y-2">{history.map(item=><li className="flex flex-wrap items-center justify-between gap-2 text-sm" key={item.id}>
        <span>{item.title} · v{item.assessmentVersion} · {item.startedAt.slice(0,10)}</span><button disabled={busy} className={btn}
          onClick={()=>void work(async()=>showRun(await fetchAssessment<Run>(api+"?view=run&id="+item.id)))}>{item.completedAt?"Үр дүн":"Үргэлжлүүлэх"}</button></li>)}</ul>
      <div className="mt-2 flex gap-2">{historyPage>1&&<button className={btn} onClick={()=>setHistoryPage(historyPage-1)}>Өмнөх</button>}
        {history.length===50&&<button className={btn} onClick={()=>setHistoryPage(historyPage+1)}>Дараах</button>}</div>
    </section>
    {wheel.length>0 && <section className={card}><h2 className="mb-3 font-semibold">Амьдралын сэтгэл ханамж · Wheel</h2>
      {wheel.map(item=><details key={item.id} className="py-1 text-sm"><summary>{item.savedAt.slice(0,10)}</summary>
        <ul className="grid gap-1 sm:grid-cols-2">{item.content.satisfaction.map((score,index)=><li key={index}>{names[wheelOrder[index]]} · {score}/10</li>)}</ul>
      </details>)}</section>}
  </div>;
}
