'use client';
import {mensajeError} from '../../../lib/errores';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {Swords} from 'lucide-react';
import {supabase} from '../../../lib/supabase';
import {useTiempoReal} from '../../../lib/useTiempoReal';
import {useDialogo} from '../../../components/Dialogo';
type Sala={id:string;nombre:string;modo:string;estado:string;creador_id:string;invitado_id:string|null};
const MODO:Record<string,string>={pvp:'Duelo entre jugadores',pve:'Práctica contra una creación'};
const ESTADO:Record<string,string>={preparacion:'Esperando rival',en_curso:'En combate',finalizado:'Terminada'};
const campo={display:'block',width:'100%',marginTop:6,padding:10,background:'#0e0f0b',color:'#e8dcc0',border:'1px solid #51412b',borderRadius:4} as const;

export default function Arena(){
 const {confirmar}=useDialogo();
 const [salas,setSalas]=useState<Sala[]>([]),[personajes,setPersonajes]=useState<{id:number;nombre:string}[]>([]),[enemigos,setEnemigos]=useState<{id:string;nombre:string}[]>([]);
 const [pj,setPj]=useState(''),[enemigo,setEnemigo]=useState(''),[modo,setModo]=useState('pvp'),[nombre,setNombre]=useState('Arena de entrenamiento'),[limite,setLimite]=useState(100);
 const [usuario,setUsuario]=useState(''),[ocupado,setOcupado]=useState(false),[cargando,setCargando]=useState(true),[error,setError]=useState(''),[aviso,setAviso]=useState('');
 async function cargar(){
  const {data:{user}}=await supabase.auth.getUser();if(!user)return;setUsuario(user.id);
  const [s,p,e]=await Promise.all([
   supabase.from('salas_arena').select('*').order('created_at',{ascending:false}).limit(50),
   supabase.from('personajes').select('id,nombre').eq('user_id',user.id).eq('estado_vida','vivo').eq('estado_aprobacion','aprobado'),
   supabase.from('forja_maestra').select('id,nombre').eq('tipo_creacion','personaje').eq('estado','aprobado').order('nombre'),
  ]);
  for(const r of [s,p,e])if(r.error)throw r.error;
  setSalas(s.data||[]);setPersonajes(p.data||[]);setEnemigos(e.data||[]);setCargando(false);
 }
 useEffect(()=>{const t=setTimeout(()=>void cargar().catch(e=>{setError(mensajeError(e,'No se pudo abrir la Arena.'));setCargando(false);}),0);return()=>clearTimeout(t);},[]);
 useTiempoReal(cargar);
 async function entrar(operacion:string,sala_id?:string){
  if(ocupado)return;setOcupado(true);setError('');setAviso('');
  try{
   const r=await supabase.functions.invoke('arena-yugen',{body:{operacion,personaje_id:pj,enemigo_id:enemigo,modo,nombre,limite_rondas:limite,sala_id}});
   if(r.error){let m=r.error.message;try{m=(await r.error.context.json()).error||m;}catch{}throw Error(m);}
   if(r.data?.error)throw Error(r.data.error);
   setAviso(operacion==='crear'&&modo==='pvp'?'Sala creada. Espera a que otro jugador acepte el duelo.':'Encuentro iniciado. Entra a Combates para jugar.');
   await cargar();
  }catch(e){setError(mensajeError(e,'No se pudo entrar en la Arena.'));}finally{setOcupado(false);}
 }
 async function cancelar(s:Sala){
  if(!(await confirmar({titulo:'Cerrar entrenamiento',mensaje:`¿Retirarte de «${s.nombre}»? La sala se cerrará para los dos jugadores. No pierdes nada: es una copia temporal.`,aceptar:'Retirarme',peligro:true})))return;
  setOcupado(true);
  const r=await supabase.rpc('arena_cancelar',{p_sala:s.id});
  if(r.error)setError(mensajeError(r.error,'No se pudo cancelar la sala.'));else await cargar();
  setOcupado(false);
 }
 const sinPj=!pj?'Elige primero tu personaje en el formulario de arriba':undefined;
 return <main className="y-page">
  <header className="y-page-heading"><div><span className="y-eyebrow">Sin riesgo: copia temporal</span><h1>Arena de entrenamiento</h1>
   <p>Duelo consentido entre jugadores o práctica contra una creación. Usas el mismo combate de YUGEN en una copia temporal: no pierdes objetos, recursos, EXP ni personajes.</p></div>
   <Link className="y-button is-quiet" href="/ficha/combate"><Swords size={15}/>Mis combates</Link></header>
  {error&&<p role="alert" className="y-error">{error}</p>}{aviso&&<p role="status" style={{color:'#9fd8a0'}}>{aviso}</p>}
  <div style={{display:'grid',gap:22,gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,22rem),1fr))',alignItems:'start'}}>
   <form className="y-panel" onSubmit={e=>{e.preventDefault();void entrar('crear');}}>
    <h2 className="y-panel-title">Nueva sala</h2>
    {!cargando&&!personajes.length&&<p className="y-error">Necesitas un personaje vivo y aprobado para entrar en la Arena. <Link href="/ficha/personajes" style={{textDecoration:'underline'}}>Ver mis personajes</Link></p>}
    <label className="y-eyebrow" style={{display:'block',marginTop:12}}>Tu personaje<select style={campo} required value={pj} onChange={e=>setPj(e.target.value)}><option value="">Seleccionar…</option>{personajes.map(p=><option key={p.id} value={p.id}>{p.nombre}</option>)}</select></label>
    <label className="y-eyebrow" style={{display:'block',marginTop:12}}>Nombre de la sala<input style={campo} value={nombre} maxLength={120} required onChange={e=>setNombre(e.target.value)}/></label>
    <fieldset style={{marginTop:12,border:0,padding:0}}><legend className="y-eyebrow">Modalidad</legend><div style={{display:'flex',gap:8,marginTop:6,flexWrap:'wrap'}}>
     {(['pvp','pve'] as const).map(m=><button key={m} type="button" className={`y-button${modo===m?'':' is-quiet'}`} aria-pressed={modo===m} onClick={()=>setModo(m)}>{MODO[m]}</button>)}</div></fieldset>
    {modo==='pve'&&<label className="y-eyebrow" style={{display:'block',marginTop:12}}>Enemigo<select style={campo} required value={enemigo} onChange={e=>setEnemigo(e.target.value)}><option value="">Seleccionar…</option>{enemigos.map(e=><option key={e.id} value={e.id}>{e.nombre}</option>)}</select></label>}
    <label className="y-eyebrow" style={{display:'block',marginTop:12}}>Límite de rondas (0 = sin límite)<input style={{...campo,width:120}} type="number" min={0} max={1000} value={limite} onChange={e=>setLimite(Number(e.target.value))}/></label>
    <button className="y-button" style={{width:'100%',marginTop:18}} disabled={ocupado||!pj} title={sinPj}>{ocupado?'Preparando…':'Crear sala y aceptar sus reglas'}</button>
   </form>
   <section className="y-panel" aria-labelledby="salas-titulo">
    <h2 id="salas-titulo" className="y-panel-title">Salas e historial</h2>
    {cargando?<p role="status">Buscando salas…</p>:!salas.length?<p style={{color:'#9c9584'}}>Todavía no hay salas. Crea la primera o espera a que alguien te desafíe.</p>
    :<ul style={{display:'grid',gap:10,listStyle:'none',padding:0,marginTop:10}}>{salas.map(s=><li key={s.id} style={{border:'1px solid #3a3122',borderRadius:4,padding:12}}>
     <strong>{s.nombre}</strong><p style={{fontSize:13,color:'#9c9584',marginTop:4}}>{MODO[s.modo]||s.modo} · {ESTADO[s.estado]||s.estado}{s.creador_id===usuario?' · creada por ti':''}</p>
     <div style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:8}}>
      {s.estado==='preparacion'&&s.creador_id!==usuario&&<button className="y-button" disabled={ocupado||!pj} title={sinPj} onClick={()=>void entrar('unirse',s.id)}>Aceptar duelo con mi personaje</button>}
      {s.estado!=='finalizado'&&(s.creador_id===usuario||s.invitado_id===usuario)&&<button className="y-button is-quiet" disabled={ocupado} onClick={()=>void cancelar(s)}>Retirarme y cerrar</button>}
     </div>
    </li>)}</ul>}
   </section>
  </div>
 </main>;
}
