"use client";

import { useEffect,useState } from "react";
import { fetchAssessment } from "./client";

type Value=string|number|null;
type Field={code:string;label:string;inputType:"TEXT"|"NUMBER"|"DATE";options?:string[]};
export function ProgramIntake({items,onContinue}:{items:{code:string;required:boolean}[];onContinue:()=>void}){
  const [fields,setFields]=useState<Field[]>([]);
  const [values,setValues]=useState<Record<string,Value>>({});
  const [loaded,setLoaded]=useState(false);
  const [consent,setConsent]=useState(false);
  const [remember,setRemember]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const input="block w-full rounded-lg border bg-transparent p-2";
  useEffect(()=>{
    const controller=new AbortController();
    Promise.all([
      fetchAssessment<{fields:Field[]}>("/api/baseline?view=fields",undefined,controller.signal),
      fetchAssessment<{values:Record<string,Value>}>("/api/baseline",undefined,controller.signal),
    ]).then(([catalog,profile])=>{
      setFields(catalog.fields);setValues(profile.values);setLoaded(true);
    }).catch(reason=>{if(!controller.signal.aborted)setError(reason.message);});
    return ()=>controller.abort();
  },[]);
  return <form className="mx-auto max-w-2xl space-y-4 p-4" onSubmit={async event=>{
    event.preventDefault();setBusy(true);setError("");
    try{
      if(remember)await fetchAssessment("/api/baseline",{action:"save",consent:true,values:Object.fromEntries(
        items.filter(row=>values[row.code]!==undefined).map(row=>[row.code,values[row.code]]))});
      onContinue();
    }catch(reason){setError(reason instanceof Error?reason.message:"Суурь мэдээлэл хадгалагдсангүй.");}
    finally{setBusy(false);}
  }}>
    <h1 className="text-xl font-bold">Хөтөлбөрийн эхлэлийн асуумж</h1>
    {error&&<p role="alert">{error}</p>}
    {items.map(row=>{
      const field=fields.find(item=>item.code===row.code);
      const change=(value:Value)=>setValues(current=>({...current,[row.code]:value}));
      return <label className="block text-sm" key={row.code}>{field?.label??row.code}{row.required?" *":""}
        {field?.options?<select className={input} required={row.required} value={values[row.code]??""} onChange={event=>change(event.target.value||null)}>
          <option value="">Сонгоно уу</option>{field.options.map(option=><option key={option}>{option}</option>)}</select>:
          <input className={input} required={row.required} type={field?.inputType==="NUMBER"?"number":field?.inputType==="DATE"?"date":"text"}
            step="any" maxLength={500} value={values[row.code]??""} onChange={event=>change(event.target.value===""?null:field?.inputType==="NUMBER"?Number(event.target.value):event.target.value)}/>}</label>;
    })}
    <label className="block text-sm"><input type="checkbox" required checked={consent} onChange={event=>setConsent(event.target.checked)}/> Энэ асуумжийн мэдээллийг ашиглахыг зөвшөөрнө.</label>
    <label className="block text-sm"><input type="checkbox" checked={remember} onChange={event=>setRemember(event.target.checked)}/> Дараагийн асуумжид дахин ашиглахаар хадгалах</label>
    <button className="rounded-lg border px-3 py-2" disabled={busy||!loaded||!consent}>Хөтөлбөрөө үргэлжлүүлэх</button>
  </form>;
}
