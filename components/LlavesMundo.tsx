"use client";
// «Llaves del mundo» (Estadísticas y reglas): auditoría de las claves de atributo que usan creaciones y personajes,
// reemplazo de las que ya no existen y la subida por nivel configurable.
import {useCallback,useEffect,useMemo,useState} from "react";
import {AlertTriangle,KeyRound,Plus,Trash2,TrendingUp} from "lucide-react";
import {supabase} from "../lib/supabase";
import {mensajeError} from "../lib/errores";
import {useTiempoReal} from "../lib/useTiempoReal";
import {auditarLlaves,type FilaLlave} from "../lib/llaves";
import {ATRIBUTOS_COMBATE} from "../lib/etiquetas";
import {useDialogo} from "./Dialogo";

type Subida={clave:string;cantidad:number;solo_si_existe:boolean;orden:number};
type Stat={clave:string;etiqueta:string};
const campo="rounded-lg border border-neutral-800 bg-well px-3 py-2 text-sm text-neutral-100 outline-none focus:border-emerald-600";
const boton="inline-flex items-center justify-center gap-2 rounded-lg border border-neutral-700 px-3 py-2 text-sm hover:border-emerald-600 disabled:opacity-40 disabled:cursor-not-allowed";
const FILTROS=[["huerfana","Huérfanas"],["sin_uso","Sin uso"],["todas","Todas"]] as const;
const ESTADO:Record<FilaLlave["estado"],string>={huerfana:"No existe en Estadísticas",sin_uso:"Definida, sin uso",ok:"En uso"};

export default function LlavesMundo({stats}:{stats:Stat[]}){
 const {confirmar}=useDialogo();
 const [filas,setFilas]=useState<FilaLlave[]>([]);
 const [subida,setSubida]=useState<Subida[]|null>(null);
 const [sinTabla,setSinTabla]=useState(false);
 const [cargando,setCargando]=useState(true);
 const [error,setError]=useState("");
 const [aviso,setAviso]=useState("");
 const [filtro,setFiltro]=useState<(typeof FILTROS)[number][0]>("huerfana");
 const [destino,setDestino]=useState<Record<string,string>>({});
 const [ocupado,setOcupado]=useState(false);
 const definidas=useMemo(()=>[...new Map(stats.map(s=>[s.clave,{clave:s.clave,etiqueta:s.etiqueta}])).values()],[stats]);
 const opciones=useMemo(()=>[...new Map([...ATRIBUTOS_COMBATE.filter(a=>!a.clave.endsWith("_actual")).map(a=>[a.clave,a.nombre] as const),...definidas.map(d=>[d.clave,d.etiqueta] as const)]).entries()].sort((a,b)=>a[1].localeCompare(b[1],"es")),[definidas]);

 const cargar=useCallback(async()=>{
  try{
   const [forja,pjs,niveles]=await Promise.all([
    supabase.from("forja_maestra").select("id,nombre,stats,configuracion_dados,reglas,reglas_pasivas"),
    supabase.from("personajes").select("id,nombre,atributos"),
    supabase.from("config_subida_nivel").select("clave,cantidad,solo_si_existe,orden").order("orden"),
   ]);
   if(forja.error)throw forja.error;
   if(pjs.error)throw pjs.error;
   setFilas(auditarLlaves(definidas,[
    ...(forja.data||[]).map(f=>({id:f.id,nombre:f.nombre,tipo:"creacion" as const,stats:f.stats,json:[f.configuracion_dados,f.reglas,f.reglas_pasivas]})),
    ...(pjs.data||[]).map(p=>({id:p.id,nombre:p.nombre,tipo:"personaje" as const,stats:p.atributos})),
   ]));
   setError("");
   if(niveles.error){setSinTabla(true);setSubida(null);}else{setSinTabla(false);setSubida((niveles.data||[]) as Subida[]);}
  }catch(e){setError(mensajeError(e,"No se pudieron revisar las llaves."));}
  finally{setCargando(false);}
 },[definidas]);
 useEffect(()=>{const t=setTimeout(()=>void cargar());return()=>clearTimeout(t);},[cargar]);
 useTiempoReal(()=>void cargar());

 const visibles=filas.filter(f=>filtro==="todas"||f.estado===filtro);
 const cuenta=(e:FilaLlave["estado"])=>filas.filter(f=>f.estado===e).length;

 async function reemplazar(f:FilaLlave){
  const a=destino[f.clave];if(!a||ocupado)return;
  const nombre=opciones.find(([k])=>k===a)?.[1]||a;
  if(!(await confirmar({titulo:"Reemplazar llave",mensaje:`«${f.clave}» pasará a ser «${nombre}» en ${f.usos} ${f.usos===1?"lugar":"lugares"} (cifras de creaciones y personajes).\n\nSi alguno ya tenía «${nombre}», se conserva su valor. Las reglas que mencionan «${f.clave}» se corrigen abriéndolas: el selector la marcará como retirada.`,aceptar:"Reemplazar"})))return;
  setOcupado(true);setAviso("");
  try{
   const {data,error:e}=await supabase.rpc("llaves_reemplazar_atributo",{p_de:f.clave,p_a:a});
   if(e)throw e;
   const r=data as {creaciones:number;personajes:number};
   setAviso(`«${f.clave}» → «${nombre}»: ${r.creaciones} creaciones y ${r.personajes} personajes actualizados.`);
   await cargar();
  }catch(e){setError(mensajeError(e,"No se pudo reemplazar la llave. ¿Está aplicada la migración de llaves?"));}
  finally{setOcupado(false);}
 }
 async function guardarSubida(lista:Subida[]){
  if(!subida||ocupado)return;
  setOcupado(true);setError("");
  try{
   const quitar=subida.filter(s=>!lista.some(l=>l.clave===s.clave)).map(s=>s.clave);
   if(quitar.length){const {error:e}=await supabase.from("config_subida_nivel").delete().in("clave",quitar);if(e)throw e;}
   if(lista.length){const {error:e}=await supabase.from("config_subida_nivel").upsert(lista.map((s,i)=>({...s,orden:i})),{onConflict:"clave"});if(e)throw e;}
   setSubida(lista.map((s,i)=>({...s,orden:i})));
  }catch(e){setError(mensajeError(e,"No se pudo guardar la subida por nivel."));}
  finally{setOcupado(false);}
 }
 const libres=opciones.filter(([k])=>!subida?.some(s=>s.clave===k));

 return <section className="st-llaves space-y-6 rounded-xs border border-line bg-raised p-5 sm:p-6" aria-labelledby="titulo-llaves">
  <header className="flex flex-wrap items-start justify-between gap-3">
   <div><h2 id="titulo-llaves" className="flex items-center gap-2 text-xl font-semibold"><KeyRound size={20} aria-hidden="true"/> Llaves del mundo</h2>
    <p className="mt-1 max-w-3xl text-sm text-neutral-400">Cada cifra de una creación o personaje se guarda con una llave (por ejemplo <code>bono_impacto</code>). Aquí ves las que se usan sin estar definidas en Estadísticas y puedes reemplazarlas.</p></div>
   <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar llaves">{FILTROS.map(([k,n])=><button key={k} className={boton} aria-pressed={filtro===k} onClick={()=>setFiltro(k)}>{n}{k!=="todas"&&<b className="ml-1">{cuenta(k)}</b>}</button>)}</div>
  </header>
  {aviso&&<p role="status" className="text-sm text-emerald-400">{aviso}</p>}
  {error&&<p role="alert" className="text-sm text-red-300">{error}</p>}
  {cargando?<p role="status" className="text-sm text-neutral-400">Revisando creaciones y personajes…</p>
   :!visibles.length?<p className="py-6 text-center text-sm text-neutral-500">{filtro==="huerfana"?"No hay llaves huérfanas: todo lo que se usa está definido.":filtro==="sin_uso"?"Todas las llaves definidas se usan en algún sitio.":"Sin llaves."}</p>
   :<ul className="space-y-2">{visibles.map(f=><li key={f.clave} className={`flex flex-wrap items-center gap-3 rounded-lg border p-3 ${f.estado==="huerfana"?"border-amber-800/70":"border-neutral-800"}`}>
    <div className="min-w-[12rem] flex-1">
     <p className="flex items-center gap-2 font-semibold">{f.estado==="huerfana"&&<AlertTriangle size={15} className="text-amber-400" aria-hidden="true"/>}{f.etiqueta||f.clave}{f.etiqueta&&<code className="text-xs font-normal text-neutral-500">{f.clave}</code>}</p>
     <p className="text-xs text-neutral-400">{ESTADO[f.estado]} · {f.usos} {f.usos===1?"uso":"usos"}{f.donde.length?`: ${f.donde.join(", ")}${f.usos>f.donde.length?"…":""}`:""}</p>
    </div>
    {f.estado==="huerfana"&&<div className="flex flex-wrap items-center gap-2">
     <label className="sr-only" htmlFor={"dest-"+f.clave}>Reemplazar {f.clave} por</label>
     <select id={"dest-"+f.clave} className={campo} value={destino[f.clave]||""} onChange={e=>setDestino(d=>({...d,[f.clave]:e.target.value}))}>
      <option value="">Reemplazar por…</option>{opciones.map(([k,n])=><option key={k} value={k}>{n}</option>)}
     </select>
     <button className={boton} disabled={!destino[f.clave]||ocupado} title={destino[f.clave]?undefined:"Elige primero la llave que la sustituye"} onClick={()=>void reemplazar(f)}>Reemplazar</button>
    </div>}
    {f.estado==="sin_uso"&&<span className="text-xs text-neutral-500">Puedes quitarla desde su categoría si ya no la necesitas.</span>}
   </li>)}</ul>}

  <div className="border-t border-neutral-800 pt-5">
   <h3 className="flex items-center gap-2 font-semibold"><TrendingUp size={17} aria-hidden="true"/> Subida por nivel</h3>
   <p className="mt-1 text-sm text-neutral-400">Lo que gana un personaje cada vez que sube de nivel, además de sus 3 puntos de habilidad.</p>
   {sinTabla?<p className="mt-3 text-sm text-amber-300">Aplica la migración <code>20261130120000_llaves_subida_nivel.sql</code> en Supabase para configurar la subida. Hasta entonces se sigue usando la subida antigua.</p>
   :subida&&<div className="mt-3 space-y-2">
    {subida.map((s,i)=><div key={s.clave} className="flex flex-wrap items-center gap-3 rounded-lg border border-neutral-800 p-2">
     <strong className="min-w-[10rem]">{opciones.find(([k])=>k===s.clave)?.[1]||s.clave}</strong>
     <label className="flex items-center gap-2 text-sm">+<input type="number" min={-100} max={100} step="any" className={`${campo} w-20`} aria-label={`Cantidad de ${s.clave} por nivel`} defaultValue={s.cantidad}
      onBlur={e=>{const n=Number(e.target.value);if(Number.isFinite(n)&&n!==0&&n!==s.cantidad)void guardarSubida(subida.map((x,j)=>j===i?{...x,cantidad:n}:x));}}/> por nivel</label>
     <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={s.solo_si_existe} onChange={e=>void guardarSubida(subida.map((x,j)=>j===i?{...x,solo_si_existe:e.target.checked}:x))}/>Solo si ya la tiene</label>
     <button className={`${boton} ml-auto`} disabled={ocupado} aria-label={`Quitar ${s.clave} de la subida`} onClick={()=>void guardarSubida(subida.filter((_,j)=>j!==i))}><Trash2 size={15}/></button>
    </div>)}
    {!subida.length&&<p className="text-sm text-neutral-500">Subir de nivel solo dará puntos de habilidad.</p>}
    <div className="flex flex-wrap items-center gap-2">
     <select className={campo} aria-label="Añadir llave a la subida" value="" disabled={ocupado||!libres.length} onChange={e=>{if(e.target.value)void guardarSubida([...subida,{clave:e.target.value,cantidad:1,solo_si_existe:false,orden:subida.length}]);}}>
      <option value="">Añadir llave…</option>{libres.map(([k,n])=><option key={k} value={k}>{n}</option>)}
     </select>
     <Plus size={15} className="text-neutral-500" aria-hidden="true"/>
    </div>
   </div>}
  </div>
 </section>;
}
