"use client";

import { useEffect,useState } from "react";
import { fetchAssessment } from "@/lib/assessment-bank/client";
type MetricRow={key:string;value:number|null;count:number;label?:string};
type Preferences={goals:string[];interests:string[];contexts:string[];order:string[];minutes?:number};
const api="/api/conclusions";
const panel="min-w-0 space-y-3 rounded-2xl border border-slate-300 p-4 dark:border-slate-700";
const field="block w-full min-w-0 rounded-lg border border-slate-400 bg-transparent px-3 py-2";
const button="rounded-lg border border-slate-400 px-3 py-2 text-sm font-semibold disabled:opacity-50";
const primary="rounded-lg bg-blue-800 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50";
const names:Record<string,string>={FIRST:"Эхэлж анхаарах",NEXT:"Дараагийн шат",LATER:"Цаашид хөгжүүлэх",
  KNOWLEDGE:"Мэдлэг",UNDERSTANDING:"Ойлголт",SKILL:"Чадвар",HABIT:"Дадал",TRAIT:"Хувь хүний онцлог",
  SAFETY:"Аюулгүй байдал",REFERRAL:"Мэргэжлийн тусламж",STRENGTH:"Давуу тал",DEVELOPMENT:"Хөгжүүлэх тал",COMPARISON:"Харьцуулалтын тайлбар",
  LEARN:"Суралцах зөвлөмж",PRACTICE:"Хэрэгжүүлэх зөвлөмж",SEQUENCE:"Хөгжүүлэх дараалал",IMPORTANCE:"Чадварын ач холбогдол",LEVEL:"Түвшний тайлбар",
  p1:"Сэтгэл зүй",p2:"Эрүүл мэнд",p7:"Боловсрол",p3:"Санхүү",p8:"Хууль",p10:"Нийгэм",p11:"Технологи",p9:"Амьдрах орчин"};
type Source={id:string;title:string;version:number;completedAt:string};
type History={id:string;version:number;sourceCount:number;savedAt:string};
type Metric=Source&{score:number|null;band:string|null;status:string;answered:number;available:number;method:string;measure:string|null;
  directions:MetricRow[];subcategories:MetricRow[];dimensions:MetricRow[];competencies:MetricRow[];profile:MetricRow[];patterns:string[];
  comparisons:{competencyId:string;observed:number;selfReported:number;delta:number}[]};
type Report={
  id:string;version:number;head:number;sources:string[];savedAt:string;versions:{version:number;savedAt:string}[];
  status:string;ai:string;locked:number;detailsAvailable:boolean;safety:string[];metrics:Metric[];competencyCodes:Record<string,string>;
  items:{id:string;code:string;version:number;title:string;body:string;kind:string;access:string;sources:string;safety:string;sourceIds:string[]}[];
  conflicts:{type:string;left:string;right:string}[];
  links:{title:string;href:string;category:string;professional?:boolean;paid?:boolean|null}[];preferences:Preferences;
  needs:{templateId:string;competencyId:string;competencyCode:string|null;goal:string;dimension:string;stage:string;reevaluate:string;tags:string[];
    feasible:boolean;prerequisitesMet:boolean;interestFit:boolean;contextFit:boolean}[];
};

function DataGroup({title,rows,resolve,normalized=false}:{title:string;rows:MetricRow[];resolve?:(key:string)=>string;normalized?:boolean}){
  if(!rows.length)return null;
  return <section className="space-y-1"><h4 className="font-semibold">{title}</h4><ul className="space-y-1 text-sm">
    {rows.map(row=><li key={row.key} className="break-words">{row.label??resolve?.(row.key)??names[row.key]??row.key} · {row.value??"Үнэлэгдээгүй"} ({row.count})
      {normalized&&row.value!==null&&row.value>=0&&row.value<=10&&<meter aria-label={row.label??resolve?.(row.key)??row.key} className="block w-full" min="0" max="10" value={row.value}/>}</li>)}
  </ul></section>;
}
function Evidence({source,codes}:{source:Metric;codes:Record<string,string>}){
  return <article className={panel}>
    <header><h3 className="font-semibold">{source.title}</h3><p className="text-xs">{source.completedAt.slice(0,10)} · v{source.version} · {source.answered}/{source.available} хариулсан</p></header>
    {source.score!==null&&<p className="text-sm">Ерөнхий оноо {source.score}{source.band&&" · "+source.band}</p>}
    {source.status!=="RESULT"&&<p className="text-sm">Тоон дүгнэлт гаргахад мэдээлэл хүрэлцээгүй.</p>}
    <div className="grid gap-3 sm:grid-cols-2">
      <DataGroup title="Чиглэл" rows={source.directions}/><DataGroup title="Дэд ангилал" rows={source.subcategories}/>
      <DataGroup title="Үзүүлэлт" rows={source.dimensions}/><DataGroup title="Хувь хүний хэмжигдэхүүн" rows={source.profile}/>
      <DataGroup title="Чадвар" normalized rows={source.competencies} resolve={key=>{
        const [id,dimension,evidence]=key.split(":");
        return (codes[id]??id)+" · "+(names[dimension]??dimension)+" · "+(evidence==="OBSERVED"?"Шалгасан":"Өөрийн тайлагнал");
      }}/>
    </div>
    {source.patterns.length>0&&<p className="text-sm">{source.patterns.join(" · ")}</p>}
    {source.comparisons.length>0&&<section className="space-y-2">
      <h4 className="font-semibold">Өөрийн үнэлгээ ба шалгасан чадвар</h4>
      {source.comparisons.map(row=><div className="space-y-1 text-sm" key={row.competencyId}>
        <p>{codes[row.competencyId]??row.competencyId} · {row.delta===0?"Нийцсэн":"Зөрүү "+row.delta}</p>
        <label className="block">Өөрийн үнэлгээ {row.selfReported}/10 <meter className="w-full" min="0" max="10" value={row.selfReported}/></label>
        <label className="block">Шалгасан {row.observed}/10 <meter className="w-full" min="0" max="10" value={row.observed}/></label>
      </div>)}
    </section>}
  </article>;
}
const split=(value:string)=>value.split("\n").map(part=>part.trim()).filter(Boolean);
const empty={goals:[],interests:[],contexts:[],order:[]};
export function ConclusionParticipant({initialId="",initialVersion="",initialSource=""}:{initialId?:string;initialVersion?:string;initialSource?:string}){
  const [sources,setSources]=useState<Source[]>([]);
  const [history,setHistory]=useState<History[]>([]);
  const [selected,setSelected]=useState<string[]>([]);
  const [report,setReport]=useState<Report|null>(null);
  const [preferences,setPreferences]=useState<Preferences>(empty);
  const [ai,setAi]=useState(false);
  const [consent,setConsent]=useState(false);
  const [emailConsent,setEmailConsent]=useState(false);
  const [details,setDetails]=useState(false);
  const [revision,setRevision]=useState<{id:string;version:number}|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [goals,setGoals]=useState("");
  const [interests,setInterests]=useState("");
  const [contexts,setContexts]=useState("");
  const [minutes,setMinutes]=useState("");
  useEffect(()=>{
    const controller=new AbortController();
    const signal=controller.signal;
    const failed=(reason:Error)=>{if(!signal.aborted)setError(reason.message);};
    fetchAssessment<{items:Source[]}>(api+"?view=sources",undefined,signal).then(result=>{
      setSources(result.items);if(result.items.some(item=>item.id===initialSource))setSelected([initialSource]);
    }).catch(failed);
    fetchAssessment<{items:History[]}>(api+"?view=history",undefined,signal).then(result=>setHistory(result.items)).catch(failed);
    if(initialId)fetchAssessment<Report>(api+"?"+new URLSearchParams({id:initialId,...(initialVersion?{version:initialVersion}:{})}),undefined,signal).then(setReport).catch(failed);
    return ()=>controller.abort();
  },[initialId,initialVersion,initialSource]);

  async function work(task:()=>Promise<void>){
    setBusy(true);setError("");setNotice("");
    try{await task();}catch(reason){setError(reason instanceof Error?reason.message:"Хүсэлт амжилтгүй.");}
    finally{setBusy(false);}
  }
  function record(id:string,version?:number,detail=false){
    return api+"?"+new URLSearchParams({id,...(version?{version:String(version)}:{}),...(detail?{details:"1"}:{})});
  }
  async function view(id:string,version?:number,detail=false){
    const value=await fetchAssessment<Report>(record(id,version,detail));
    setReport(value);setDetails(detail);setEmailConsent(false);
  }
  function edit(value:Report){
    setSelected(value.sources);setPreferences(value.preferences);setConsent(false);
    setGoals(value.preferences.goals.join("\n"));setInterests(value.preferences.interests.join("\n"));setContexts(value.preferences.contexts.join("\n"));
    setMinutes(value.preferences.minutes===undefined?"":String(value.preferences.minutes));setRevision({id:value.id,version:value.head});
  }
  function make(){
    void work(async()=>{
      const value=await fetchAssessment<{id:string;version:number}>(api,{action:"save",sources:selected,consent,ai,
        preferences:{...preferences,goals:split(goals),interests:split(interests),contexts:split(contexts),minutes:minutes?Number(minutes):undefined},
        ...(revision?{id:revision.id,revision:revision.version}:{})});
      await view(value.id,value.version);setRevision(null);setConsent(false);
      setHistory((await fetchAssessment<{items:History[]}>(api+"?view=history")).items);
      setNotice("Дүгнэлт хадгалагдлаа.");
    });
  }
  function move(id:string,step:number){
    if(!report)return;
    const unique=[...new Set(report.needs.map(row=>row.competencyId))];
    const order=preferences.order.length?[...preferences.order,...unique.filter(id=>!preferences.order.includes(id))]:unique;
    const from=order.indexOf(id);
    if(from<0||from+step<0||from+step>=order.length)return;
    [order[from],order[from+step]]=[order[from+step],order[from]];
    setPreferences({...preferences,order});
  }
  return <div className="space-y-4">
    {error&&<p className="rounded-lg border border-red-400 p-3" role="alert">{error}</p>}
    {notice&&<p className="rounded-lg border border-blue-400 p-3" role="status">{notice}</p>}
    <section className={panel+" print:hidden"}>
      <h2 className="text-lg font-semibold">{revision?"Дүгнэлтийн шинэ хувилбар":"Дууссан үнэлгээнүүд"}</h2>
      {!sources.length&&<p className="text-sm">Дууссан үнэлгээ алга. <a className="underline" href="/assessments">Үнэлгээний хэсэг</a></p>}
      <ul className="max-h-64 space-y-1 overflow-auto">{sources.map(item=><li key={item.id}>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={selected.includes(item.id)} onChange={event=>
          setSelected(event.target.checked?[...selected,item.id]:selected.filter(id=>id!==item.id))} disabled={!selected.includes(item.id)&&selected.length>=12}/>
          <span>{item.title} · {item.completedAt.slice(0,10)} · v{item.version}</span></label>
      </li>)}</ul>
      {sources.length>0&&<>
        <details open={!!revision}><summary className="cursor-pointer font-semibold">Хөгжүүлэх зорилго, нөхцөл</summary>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <label className="text-sm">Зорилго, мөр бүрээр<textarea className={field} value={goals} onChange={event=>setGoals(event.target.value)}/></label>
            <label className="text-sm">Сонирхол, мөр бүрээр<textarea className={field} value={interests} onChange={event=>setInterests(event.target.value)}/></label>
            <label className="text-sm">Амьдралын нөхцөл, мөр бүрээр<textarea className={field} value={contexts} onChange={event=>setContexts(event.target.value)}/></label>
            <label className="text-sm">Зарцуулж болох минут<input className={field} type="number" min="0" max="10080" value={minutes} onChange={event=>setMinutes(event.target.value)}/></label>
          </div>
          {revision&&report&&[...new Set(report.needs.map(row=>row.competencyId))].sort((a,b)=>{
            const priority=(id:string)=>preferences.order.includes(id)?preferences.order.indexOf(id):1000;
            return priority(a)-priority(b);
          }).map(id=><div key={id} className="mt-1 flex flex-wrap items-center gap-2 text-sm">
            <span className="break-all">{report.competencyCodes[id]??id}</span>
            <button className={button} onClick={()=>move(id,-1)}>Дээш</button><button className={button} onClick={()=>move(id,1)}>Доош</button>
          </div>)}
        </details>
        <label className="block text-sm"><input type="checkbox" checked={consent} onChange={event=>setConsent(event.target.checked)}/> Сонгосон үр дүнг нэгтгэж дүгнэлт хадгалахыг зөвшөөрнө.</label>
        <label className="block text-sm"><input type="checkbox" checked={ai} onChange={event=>setAi(event.target.checked)}/> AI-аар тохирсон батлагдсан тайлбаруудын дараалал сонгох.</label>
        <button className={primary} disabled={busy||!consent||!selected.length} onClick={make}>{revision?"Шинэ хувилбар хадгалах":"Дүгнэлт гаргаж хадгалах"}</button>
        {revision&&<button className={button+" ml-2"} onClick={()=>{setRevision(null);setPreferences(empty);setSelected([]);}}>Шинэ дүгнэлт эхлэх</button>}
      </>}
    </section>
    {report&&<section className={panel}>
      <div className="flex flex-wrap justify-between gap-2"><h2 className="text-xl font-semibold">Миний дүгнэлт · v{report.version}</h2>
        <div className="flex flex-wrap gap-2 print:hidden"><button className={button} onClick={()=>window.print()}>Хэвлэх</button>
          <a className={button} href={record(report.id,report.version,details)+"&view=download"} download>JSON татах</a>
          <button className={button} disabled={busy||report.version!==report.head} onClick={()=>edit(report)}>Шинэ хувилбар бэлтгэх</button>
          {report.detailsAvailable&&<button className={button} disabled={busy} onClick={()=>void work(()=>view(report.id,report.version,!details))}>{details?"Товч харах":"Дэлгэрэнгүй харах"}</button>}
        </div>
      </div>
      <p className="text-sm">Дүгнэлт эмнэлгийн болон сэтгэцийн онош биш.</p>
      {report.status==="INSUFFICIENT"&&<p className="text-sm">Дүгнэхэд мэдээлэл хүрэлцээгүй.</p>}
      {report.ai==="FALLBACK"&&<p className="text-sm">Батлагдсан дүрмийн дарааллаар харуулж байна.</p>}
      {report.safety.filter(Boolean).map(value=><p key={value} className="break-words rounded-lg border border-amber-400 p-2 text-sm">{value}</p>)}
      {report.items.filter(item=>["SAFETY","REFERRAL"].includes(item.kind)).map(item=><article className="space-y-1 rounded-lg border border-amber-400 p-3" key={item.id}>
        <p className="text-xs font-semibold">{names[item.kind]}</p><h3 className="font-semibold">{item.title}</h3><p className="whitespace-pre-wrap break-words">{item.body}</p>
        {item.safety&&<p className="text-sm">{item.safety}</p>}
      </article>)}
      {report.conflicts.length>0&&<section className="rounded-lg border p-3 text-sm">
        <h3 className="font-semibold">Хэмжүүр, үр дүнгийн ялгаа</h3>
        {report.conflicts.map((item,index)=><p key={index}>{report.metrics.find(row=>row.id===item.left)?.title} · {report.metrics.find(row=>row.id===item.right)?.title} · {item.type==="DIFFERENT_MEASURE"?"Өөр хувилбар эсвэл хэмжүүртэй":"Өөр хугацааны үр дүн ялгаатай"}</p>)}
      </section>}
      {report.metrics.map(row=><Evidence key={row.id} source={row} codes={report.competencyCodes}/>)}
      {report.items.filter(item=>!["SAFETY","REFERRAL"].includes(item.kind)).map(item=><article className={panel} key={item.id}>
        <p className="text-xs font-semibold">{names[item.kind]??item.kind}</p><h3 className="font-semibold">{item.title}</h3>
        <p className="whitespace-pre-wrap break-words">{item.body}</p>
        {item.sources&&<p className="whitespace-pre-wrap break-words text-xs">{item.sources}</p>}
      </article>)}
      {report.needs.length>0&&<section className={panel}><h3 className="font-semibold">Хөгжүүлэх дараалал</h3>
        {report.needs.map(row=><div key={row.templateId}><p className="font-semibold">{names[row.stage]} · {row.competencyCode??"Чадвар"} · {names[row.dimension]}</p>
          <p className="break-words text-sm">{row.goal}</p>{row.reevaluate&&<p className="text-sm">Дахин үнэлэх · {row.reevaluate}</p>}</div>)}
      </section>}
      {report.links.length>0&&<section className={panel}><h3 className="font-semibold">Холбогдох контент, үйлчилгээ</h3>
        <ul className="space-y-1">{report.links.map((link,index)=><li key={index}><a className="break-words underline" href={link.href}>{link.title}</a> · {link.category}{link.professional===undefined?"":link.professional?" · Мэргэжилтний контент":" · Оюунсанаа"}{link.paid?" · Төлбөртэй":""}</li>)}</ul>
      </section>}
      {report.locked>0&&<p className="text-sm">{report.locked} хэсгийн нэмэлт эрх хараахан идэвхжээгүй.</p>}
      <details className="print:hidden"><summary className="cursor-pointer font-semibold">Баталгаажсан имэйлээр авах</summary>
        <label className="my-2 block text-sm"><input type="checkbox" checked={emailConsent} onChange={event=>setEmailConsent(event.target.checked)}/> Нэвтэрч байж нээх холбоосыг өөрийн баталгаажсан имэйлд илгээхийг зөвшөөрнө.</label>
        <button className={button} disabled={busy||!emailConsent} onClick={()=>void work(async()=>{
          await fetchAssessment(api,{action:"email",id:report.id,version:report.version,consent:emailConsent});setEmailConsent(false);setNotice("Холбоосыг имэйлээр илгээлээ.");
        })}>Имэйлээр илгээх</button>
      </details>
      {report.versions.length>1&&<details className="print:hidden"><summary>Өмнөх хувилбарууд</summary>
        {report.versions.map(item=><button className={button+" mr-1 mt-1"} key={item.version} disabled={busy||item.version===report.version}
          onClick={()=>void work(()=>view(report.id,item.version))}>v{item.version} · {item.savedAt.slice(0,10)}</button>)}</details>}
    </section>}
    <section className={panel+" print:hidden"}><h2 className="font-semibold">Дүгнэлтийн түүх</h2>
      {!history.length&&<p className="text-sm">Дүгнэлт хадгалаагүй байна.</p>}
      {history.map(item=><button key={item.id} className={button+" mr-2 mt-2"} disabled={busy} onClick={()=>void work(()=>view(item.id))}>
        {item.savedAt.slice(0,10)} · v{item.version} · {item.sourceCount} үнэлгээ
      </button>)}
    </section>
  </div>;
}
