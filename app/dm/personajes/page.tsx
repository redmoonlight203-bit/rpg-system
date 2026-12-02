"use client";
import LegadoPersonaje from "../../../components/LegadoPersonaje";
import { imagenDeRaza } from "../../../lib/estadisticas";
import RetratoRaza from "../../../components/RetratoRaza";
import {Cabecera,Secciones} from "../../../components/layout/Cabecera";
import {Button} from "../../../components/ui/Button";
import {mensajeError} from '../../../lib/errores';
import {useTiempoReal} from "../../../lib/useTiempoReal";
import { useCallback, useEffect, useRef, useState } from "react";
import { Users, Heart, Skull, Check, Search, Moon, RotateCcw, Hammer, Sparkles } from "lucide-react";
import { supabase } from "../../../lib/supabase";
import {
  definiciones,
  razasVivas,
  type Personaje,
  type Raza,
  type Atributo,
  type PropuestaRaza,
} from "../../../lib/personajes";
import PortadaYunque from "../../../components/PortadaYunque";
import RevisionRazasUnicas from "../../../components/RevisionRazasUnicas";
import BaulAlma from "../../../components/BaulAlma";
import NaturalezasYugen from "../../../components/NaturalezasYugen";
import NivelesOcultosGM from "../../../components/NivelesOcultosGM";
import FichaVital from "../../../components/FichaVital";
import "../../../components/personajes.css";
import {useDialogo} from "../../../components/Dialogo";
type Cuenta = {
  id: string;
  email: string;
  estado: string;
  mente_colmena: boolean;
  lugares_conocidos: string[];
};
type Tumba = {
  id: string;
  personaje_id: number;
  nombre: string;
  user_id: string;
  fallecido_at: string;
  combate_id: string | null;
  resucitado_at: string | null;
  destino: "dueno" | "creacion" | null;
  creacion_id: string | null;
  snapshot: {
    personaje: Personaje;
    inventario: Item[];
    combatiente?: Record<string, unknown>;
    /** Etapa en la que murió y su historial de evolución (si tenía línea evolutiva). */
    evolucion?: { etapa?: { nombre: string }; historial: { nombre: string; created_at: string }[] };
  };
};
type Item = {
  id: string;
  nombre: string;
  tipo: string;
  descripcion: string;
  slot_equipado?: string;
  ligado_al_alma: boolean;
  stats: Record<string, number>;
  configuracion?: Record<string, unknown>;
};
export default function GestionPersonajes() {
  const {confirmar}=useDialogo();
  const [tab, setTab] = useState("vivos"),
    [personajes, setPersonajes] = useState<Personaje[]>([]),
    [cuentas, setCuentas] = useState<Cuenta[]>([]),
    [tumbas, setTumbas] = useState<Tumba[]>([]),
    [categorias, setCategorias] = useState<Raza[]>([]),
    [atributos, setAtributos] = useState<Atributo[]>([]),
    [propuestas, setPropuestas] = useState<PropuestaRaza[]>([]),
    [subiendoFoto, setSubiendoFoto] = useState(false);
  const [error, setError] = useState(""),
    [aviso, setAviso] = useState(""),
    [cargando, setCargando] = useState(true),
    [ocupado, setOcupado] = useState(false),
    [buscar, setBuscar] = useState(""),
    [seleccion, setSeleccion] = useState<Personaje | null>(null),
    [tumba, setTumba] = useState<Tumba | null>(null),
    [items, setItems] = useState<Item[]>([]),
    [cura, setCura] = useState(1);
  const [baul, setBaul] = useState<Cuenta | null>(null);
  const [resurreccion, setResurreccion] = useState<{tumba:Tumba;prevision:{puede_devolver:boolean;motivo:string|null;dueno:string|null;mente_colmena:boolean;puede_creacion:boolean}}|null>(null);
  const dialogoRevivir=useRef<HTMLDialogElement>(null);
  useEffect(()=>{if(resurreccion)dialogoRevivir.current?.showModal();else dialogoRevivir.current?.close();},[resurreccion]);
  const bloqueo = useRef(false);
  const cargar = useCallback(async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw Error("Inicia sesión como GM.");
      const rol = await supabase
        .from("perfiles")
        .select("rol")
        .eq("id", user.id)
        .single();
      if (rol.error || rol.data?.rol !== "KUROI")
        throw Error("Esta gestión está reservada al GM.");
      const [p, u, t, c, a, rp] = await Promise.all([
        supabase
          .from("personajes")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("perfiles")
          .select("id,email,estado,mente_colmena,lugares_conocidos")
          .eq("rol", "REENCARNADO"),
        supabase
          .from("cementerio_personajes")
          .select("*")
          .order("fallecido_at", { ascending: false }),
        supabase.from("categorias_forja").select("*"),
        supabase.from("config_estadisticas").select("*"),
        supabase
          .from("razas_propuestas")
          .select("*")
          .eq("estado", "propuesta")
          .order("updated_at", { ascending: true }),
      ]);
      for (const x of [p, u, t, c, a, rp])
        if (x.error) throw Error(x.error.message);
      setPropuestas(rp.data || []);
      setPersonajes(p.data || []);
      setCuentas(u.data || []);
      setTumbas(t.data || []);
      setCategorias(c.data || []);
      setAtributos(a.data || []);
    } catch (e) {
      setError(
        mensajeError(e,"No se pudo cargar la gestión."),
      );
    } finally {
      setCargando(false);
    }
  }, []);
  useTiempoReal(()=>{if(!ocupado)return cargar();});
 useEffect(() => {
    void cargar();
  }, [cargar]);
  async function ejecutar(fn: () => Promise<void>) {
    if (bloqueo.current) return;
    bloqueo.current = true;
    setOcupado(true);
    setError("");
    setAviso("");
    try {
      await fn();
      await cargar();
    } catch (e) {
      setError(mensajeError(e,"No se pudo guardar."));
    } finally {
      bloqueo.current = false;
      setOcupado(false);
    }
  }
  async function prepararResurreccion(t:Tumba){
    await ejecutar(async()=>{const r=await supabase.rpc('cementerio_prever',{p_tumba:t.id});if(r.error)throw Error(r.error.message);setResurreccion({tumba:t,prevision:r.data});});
  }
  async function revivir(destino:'dueno'|'creacion'){
    if(!resurreccion)return;const t=resurreccion.tumba;
    await ejecutar(async()=>{const r=await supabase.rpc('cementerio_revivir',{p_tumba:t.id,p_destino:destino});setResurreccion(null);if(r.error)throw Error(r.error.message);setTumba(null);setSeleccion(null);setAviso(destino==='dueno'?`${t.nombre} volvió a su dueño con vida y PH recuperados y sin fatiga.`:`${t.nombre} ya tiene una tarjeta de personaje en La Creación.`);});
  }
  async function inspeccionar(p: Personaje) {
    setSeleccion(structuredClone(p));
    setTumba(null);
    setItems([]);
    const r = await supabase
      .from("inventario_jugador")
      .select("*")
      .eq("personaje_id", p.id)
      .eq("user_id", p.user_id);
    if (r.error) setError(mensajeError(r.error, "No se pudo completar la acción."));
    else setItems(r.data || []);
  }
  async function recuperar(p: Personaje, tipo: string) {
    await ejecutar(async () => {
      const r = await supabase.rpc("personaje_recuperar", {
        p_personaje: p.id,
        p_tipo: tipo,
        p_cantidad: cura,
      });
      if (r.error) throw Error(r.error.message);
      setSeleccion(null);
      setAviso(
        tipo === "descanso"
          ? "Descanso completo aplicado: vida y PH recuperados; fatiga eliminada."
          : "Curación aplicada a la ficha permanente.",
      );
    });
  }
  async function borrar(p: Personaje) {
    if (
      !(await confirmar({titulo:'Borrar personaje',mensaje:`¿Borrar definitivamente a «${p.nombre}» de esta cuenta? Se eliminarán su ficha, árbol, naturalezas y pertenencias exclusivas. Todo lo ligado al alma volverá al baúl de la cuenta.`,aceptar:'Borrar',peligro:true}))
    )
      return;
    await ejecutar(async () => {
      const r = await supabase.rpc("personaje_borrar", {
        p_personaje: p.id,
        p_usuario: p.user_id,
      });
      if (r.error) throw Error(r.error.message);
      setSeleccion(null);
      setItems([]);
      setAviso(
        `Personaje «${p.nombre}» eliminado. Sus pertenencias del alma están en el baúl de la cuenta.`,
      );
    });
  }
  async function guardar(estado: string) {
    if (!seleccion) return;
    await ejecutar(async () => {
      const r = await supabase
        .from("personajes")
        .update({
          nombre: seleccion.nombre,
          raza: seleccion.raza,
          categoria_id: seleccion.categoria_id,
          atributos: seleccion.atributos,
          historia: seleccion.historia,
          defecto: seleccion.defecto,
          lugar_reencarnacion: seleccion.lugar_reencarnacion,
          comentarios_kuroi: seleccion.comentarios_kuroi,
          imagen_url: seleccion.imagen_url || null,
          estado_aprobacion: estado,
        })
        .eq("id", seleccion.id)
        .select("id")
        .single();
      if (r.error) throw Error(r.error.message);
      setSeleccion(null);
      setAviso("Ficha actualizada.");
    });
  }
  async function cuenta(c: Cuenta, cambio: Record<string, unknown>) {
    await ejecutar(async () => {
      const r = await supabase
        .from("perfiles")
        .update(cambio)
        .eq("id", c.id)
        .select("id")
        .single();
      if (r.error) throw Error(r.error.message);
    });
  }
  const pendientes = personajes.filter(
    (p) =>
      ["pendiente", "editado"].includes(p.estado_aprobacion) &&
      p.estado_vida !== "muerto",
  );
  const lista = (
    tab === "solicitudes"
      ? pendientes
      : personajes.filter(
          (p) =>
            p.estado_vida !== "muerto" && p.estado_aprobacion === "aprobado",
        )
  ).filter((p) =>
    (
      p.nombre +
      " " +
      p.raza +
      " " +
      cuentas.find((u) => u.id === p.user_id)?.email
    )
      .toLowerCase()
      .includes(buscar.toLowerCase()),
  );
  const ficha = seleccion || tumba?.snapshot.personaje,
    pertenencias = tumba ? tumba.snapshot.inventario : items,
    defs = ficha
      ? definiciones(
          categorias,
          atributos,
          ficha.categoria_id ||
            categorias.find((c) => c.clave === ficha.raza)?.id ||
            "",
        )
      : [];
  if (baul)
    return (
      <>
        <button
          className="pj-button"
          style={{ margin: 20 }}
          onClick={() => setBaul(null)}
        >
          Cerrar baúl de la cuenta
        </button>
        <BaulAlma usuarioId={baul.id} nombreCuenta={baul.email} />
      </>
    );
  return (
    <main className="pj-page">
      <Cabecera
        kanji="人"
        migas="Kuroi · Preparar a los jugadores"
        titulo="Jugadores y personajes"
        subtitulo="Revisa nuevas vidas, atiende las heridas y conserva la historia de quienes cayeron."
        acciones={<Button variant="secondary" disabled={ocupado} onClick={() => void cargar()}>Actualizar</Button>}
      />
      <Secciones
        etiqueta="Gestión de jugadores"
        valor={tab}
        onCambio={(id) => {
          setTab(id);
          setSeleccion(null);
          setTumba(null);
        }}
        items={[
          { id: "vivos", etiqueta: "Personajes", icono: <Heart size={16} aria-hidden="true" /> },
          { id: "solicitudes", etiqueta: "Solicitudes", cuenta: pendientes.length, icono: <Check size={16} aria-hidden="true" /> },
          { id: "razas", etiqueta: "Razas únicas", cuenta: propuestas.length, icono: <Sparkles size={16} aria-hidden="true" /> },
          { id: "cementerio", etiqueta: "Cementerio", cuenta: tumbas.length, icono: <Skull size={16} aria-hidden="true" /> },
          { id: "cuentas", etiqueta: "Jugadores", icono: <Users size={16} aria-hidden="true" /> },
        ]}
      />
      {error && (
        <p role="alert" className="pj-notice pj-error">
          {error}
        </p>
      )}
      {aviso && (
        <p role="status" className="pj-notice">
          {aviso}
        </p>
      )}
      <label className="y-campo pj-buscar">
        <span style={{display:"inline-flex",alignItems:"center",gap:8}}><Search size={14} aria-hidden="true" />Buscar</span>
        <input
          value={buscar}
          onChange={(e) => setBuscar(e.target.value)}
          placeholder="Nombre, raza o jugador"
        />
      </label>
      {cargando ? (
        <p className="pj-empty">Cargando campaña…</p>
      ) : (
        <>
          {tab === "razas" ? (
            <RevisionRazasUnicas
              propuestas={propuestas}
              atributos={atributos}
              cuentas={cuentas}
              onResuelta={(m) => {
                setAviso(m);
                void cargar();
              }}
            />
          ) : tab === "cuentas" ? (
            <div className="pj-grid">
              {cuentas
                .filter((c) =>
                  c.email.toLowerCase().includes(buscar.toLowerCase()),
                )
                .map((c) => (
                  <article className="pj-card" key={c.id}>
                    <Users />
                    <h2 style={{ fontSize: 18, overflowWrap: "anywhere" }}>
                      {c.email}
                    </h2>
                    <p>
                      {({aprobado:"Aprobado",pendiente:"Pendiente de aprobación",rechazado:"Rechazado",bloqueado:"Bloqueado"} as Record<string,string>)[c.estado]||c.estado} ·{" "}
                      {
                        personajes.filter(
                          (p) => p.user_id === c.id && p.estado_vida === "vivo",
                        ).length
                      }{" "}
                      personajes vivos
                    </p>
                    <div className="pj-actions">
                      <button onClick={() => setBaul(c)}>
                        Abrir baúl del alma
                      </button>
                      {c.estado !== "aprobado" && (
                        <button
                          disabled={ocupado}
                          onClick={() => void cuenta(c, { estado: "aprobado" })}
                        >
                          Aprobar cuenta
                        </button>
                      )}
                      <button
                        disabled={ocupado}
                        aria-pressed={c.mente_colmena}
                        onClick={() =>
                          void cuenta(c, { mente_colmena: !c.mente_colmena })
                        }
                      >
                        Mente colmena: {c.mente_colmena ? "sí" : "no"}
                      </button>
                      {c.estado !== "rechazado" && (
                        <button
                          disabled={ocupado}
                          onClick={() =>
                            void cuenta(c, { estado: "rechazado" })
                          }
                        >
                          Rechazar acceso
                        </button>
                      )}
                    </div>
                    <details>
                      <summary>Personajes de esta cuenta</summary>
                      {personajes
                        .filter((p) => p.user_id === c.id)
                        .map((p) => (
                          <div key={p.id} className="pj-actions">
                            <span>
                              {p.nombre} · {p.estado_aprobacion} ·{" "}
                              {p.estado_vida}
                            </span>
                            <button
                              disabled={ocupado}
                              onClick={() => void borrar(p)}
                            >
                              Borrar personaje
                            </button>
                          </div>
                        ))}
                    </details>
                    <details>
                      <summary>Lugares conocidos</summary>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const d = new FormData(e.currentTarget);
                          void cuenta(c, {
                            lugares_conocidos: String(d.get("lugares") || "")
                              .split("\n")
                              .map((x) => x.trim())
                              .filter(Boolean),
                          });
                        }}
                      >
                        <textarea
                          name="lugares"
                          rows={4}
                          defaultValue={(c.lugares_conocidos || []).join("\n")}
                          aria-label={`Lugares de ${c.email}`}
                        />
                        <button disabled={ocupado}>Guardar lugares</button>
                      </form>
                    </details>
                  </article>
                ))}
            </div>
          ) : tab === "cementerio" ? (
            <>
              <p className="pj-notice">
                Copias preservadas al morir. Incluyen ficha, nivel, habilidades,
                inventario, equipamiento y estado final del combate. Solo el GM
                tiene acceso.
              </p>
              <div className="pj-grid">
                {tumbas
                  .filter((t) =>
                    t.nombre.toLowerCase().includes(buscar.toLowerCase()),
                  )
                  .map((t) => (
                    <article className="pj-card" key={t.id}>
                      <Skull />
                      <h2>{t.nombre}</h2>
                      <p>
                        {new Date(t.fallecido_at).toLocaleString("es-DO")} ·{" "}
                        {cuentas.find((c) => c.id === t.user_id)?.email}
                      </p>
                      <p>
                        {t.snapshot.inventario.length} pertenencias conservadas
                      </p>
                      {t.resucitado_at&&<p className="pj-resurrection-status">{t.destino==='dueno'?'Devuelto a su dueño':'Recuperado en La Creación'} · {new Date(t.resucitado_at).toLocaleString('es-DO')}</p>}
                      <button disabled={ocupado||!!t.resucitado_at} onClick={()=>void prepararResurreccion(t)}><RotateCcw size={15}/>{t.resucitado_at?'Ya resucitado':'Revivir personaje'}</button>
                      <button
                        onClick={() => {
                          setTumba(t);
                          setSeleccion(null);
                        }}
                      >
                        Abrir recuerdo
                      </button>
                    </article>
                  ))}
              </div>
              {!tumbas.length && (
                <p className="pj-empty">El cementerio está vacío.</p>
              )}
            </>
          ) : (
            <div className="pj-grid">
              {lista.map((p) => (
                <article key={p.id} className="pj-card y3-pj-carta">
                  <div className="y3-pj-figura" aria-hidden="true"><RetratoRaza src={p.imagen_url || imagenDeRaza(categorias, categorias.find((c) => c.id === p.categoria_id)?.clave || p.raza)} /></div>
                  <span className="pj-eyebrow">
                    {" "}
                    {p.estado_aprobacion} · {p.estado_vida}
                  </span>
                  <h2>{p.nombre}</h2>
                  <p>
                    {categorias.find((c) => c.id === p.categoria_id)?.nombre ||
                      p.raza}{" "}
                    · Nivel {p.nivel || 1}
                  </p>
                  <p style={{ fontSize: 12, overflowWrap: "anywhere" }}>
                    {cuentas.find((c) => c.id === p.user_id)?.email}
                  </p>
                  <FichaVital personaje={p} />
                  <button
                    disabled={ocupado}
                    onClick={() => void inspeccionar(p)}
                  >
                    Abrir ficha
                  </button>
                  <button disabled={ocupado} onClick={() => void borrar(p)}>
                    Borrar personaje
                  </button>
                  {p.estado_aprobacion === "aprobado" &&
                    p.estado_vida === "vivo" && (
                      <button
                        disabled={ocupado}
                        onClick={() => void recuperar(p, "descanso")}
                      >
                        <Moon size={15} />
                        Descanso completo
                      </button>
                    )}
                </article>
              ))}
              {!lista.length && (
                <p className="pj-empty">No hay personajes en esta vista.</p>
              )}
            </div>
          )}
          {ficha && (
            <section
              className="pj-panel pj-section"
              aria-label={
                tumba ? "Recuerdo del cementerio" : "Editor de personaje"
              }
            >
              <div className="pj-head">
                <div>
                  <span className="pj-eyebrow">
                    {tumba
                      ? "CEMENTERIO / RECUERDO CONSERVADO"
                      : "FICHA DEL PERSONAJE"}
                  </span>
                  <h2>{ficha.nombre}</h2>
                </div>
                <button
                  onClick={() => {
                    setSeleccion(null);
                    setTumba(null);
                  }}
                >
                  Cerrar ficha
                </button>
              </div>
              {!tumba && seleccion && (
                <NaturalezasYugen
                  personajeId={seleccion.id}
                  onCambio={() => void cargar()}
                />
              )}
              {!tumba && seleccion && (
                <NivelesOcultosGM key={seleccion.id} personajeId={seleccion.id} />
              )}
              {!tumba && seleccion && (
                <details className="pj-section">
                  <summary>Evolución y legado</summary>
                  <LegadoPersonaje gm personajeId={seleccion.id} nombre={seleccion.nombre} />
                </details>
              )}
              {tumba ? (
                <>
                  <p>
                    {ficha.raza} · Nivel {ficha.nivel || 1} ·{" "}
                    {ficha.exp_total || 0} XP
                  </p>
                  <p>{ficha.historia}</p>
                  <p>{ficha.defecto}</p>
                  {tumba.snapshot.evolucion?.etapa && (
                    <div className="pj-notice">
                      <p>Murió en su etapa «{tumba.snapshot.evolucion.etapa.nombre}».</p>
                      <ol>{tumba.snapshot.evolucion.historial.map((h, i) => <li key={i}>{h.nombre} · {new Date(h.created_at).toLocaleDateString("es-DO")}</li>)}</ol>
                    </div>
                  )}
                  <div className="pj-stats">
                    {Object.entries(ficha.atributos || {}).map(([k, v]) => (
                      <div className="pj-stat" key={k}>
                        <small>{k}</small>
                        <strong>{v}</strong>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                seleccion && (
                  <fieldset disabled={ocupado}>
                    <label>
                      Nombre
                      <input
                        value={seleccion.nombre}
                        onChange={(e) =>
                          setSeleccion({ ...seleccion, nombre: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      Raza de Reglas y estadísticas
                      <select
                        value={seleccion.categoria_id || ""}
                        onChange={(e) => {
                          const r = categorias.find(
                            (c) => c.id === e.target.value,
                          );
                          if (r)
                            setSeleccion({
                              ...seleccion,
                              categoria_id: r.id,
                              raza: r.clave,
                            });
                        }}
                      >
                        <option value="">
                          Seleccionar raza ({seleccion.raza})
                        </option>
                        {razasVivas(categorias).map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.nombre}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="pj-stats">
                      {[
                        ...new Set([
                          ...defs.map((s) => s.clave),
                          ...Object.keys(seleccion.atributos || {}),
                        ]),
                      ].map((k) => (
                        <label key={k}>
                          {defs.find((s) => s.clave === k)?.etiqueta || k}
                          <input
                            type="number"
                            step="any"
                            value={seleccion.atributos[k] ?? 0}
                            onChange={(e) =>
                              setSeleccion({
                                ...seleccion,
                                atributos: {
                                  ...seleccion.atributos,
                                  [k]: Number(e.target.value),
                                },
                              })
                            }
                          />
                        </label>
                      ))}
                    </div>
                    <label>
                      Historia
                      <textarea
                        value={seleccion.historia || ""}
                        onChange={(e) =>
                          setSeleccion({
                            ...seleccion,
                            historia: e.target.value,
                          })
                        }
                      />
                    </label>
                    <label>
                      Rasgo especial
                      <textarea
                        value={seleccion.defecto || ""}
                        onChange={(e) =>
                          setSeleccion({
                            ...seleccion,
                            defecto: e.target.value,
                          })
                        }
                      />
                    </label>
                    <PortadaYunque
                      titulo="Foto del personaje"
                      nombre={seleccion.nombre}
                      imagen={seleccion.imagen_url || ""}
                      icono="alma"
                      enlace={false}
                      emblema={false}
                      onProcesando={setSubiendoFoto}
                      onChange={(c) => {
                        if (c.imagen !== undefined)
                          setSeleccion({ ...seleccion, imagen_url: c.imagen || null });
                      }}
                    />
                    <label>
                      Lugar de aparición (lo fija el GM)
                      <input
                        maxLength={200}
                        value={seleccion.lugar_reencarnacion || ""}
                        onChange={(e) =>
                          setSeleccion({ ...seleccion, lugar_reencarnacion: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      Comentario del GM
                      <textarea
                        value={seleccion.comentarios_kuroi || ""}
                        onChange={(e) =>
                          setSeleccion({
                            ...seleccion,
                            comentarios_kuroi: e.target.value,
                          })
                        }
                      />
                    </label>
                    <div className="pj-actions">
                      <button onClick={() => void borrar(seleccion)}>
                        Borrar personaje de la cuenta
                      </button>
                      <button disabled={subiendoFoto} onClick={() => void guardar("aprobado")}>
                        <Check size={16} />
                        {seleccion.estado_aprobacion === "aprobado"
                          ? "Guardar ficha"
                          : "Aprobar personaje"}
                      </button>
                      <button disabled={subiendoFoto} onClick={() => void guardar("editado")}>
                        Pedir revisión
                      </button>
                      <button disabled={subiendoFoto} onClick={() => void guardar("rechazado")}>
                        Rechazar
                      </button>
                    </div>
                    {seleccion.estado_aprobacion === "aprobado" &&
                      seleccion.estado_vida === "vivo" && (
                        <>
                          <FichaVital personaje={seleccion} />
                          <label>
                            Cantidad de vida a curar
                            <input
                              min={1}
                              type="number"
                              value={cura}
                              onChange={(e) => setCura(Number(e.target.value))}
                            />
                          </label>
                          <div className="pj-actions">
                            <button
                              onClick={() => void recuperar(seleccion, "curar")}
                            >
                              <Heart size={15} />
                              Curar
                            </button>
                            <button
                              onClick={() =>
                                void recuperar(seleccion, "descanso")
                              }
                            >
                              <Moon size={15} />
                              Descanso completo
                            </button>
                          </div>
                          <p>
                            La recuperación se aplica fuera de encuentros
                            activos.
                          </p>
                        </>
                      )}
                  </fieldset>
                )
              )}
              <h2 className="pj-section">
                Pertenencias {tumba ? "al morir" : ""}
              </h2>
              <div className="pj-grid">
                {pertenencias.map((i) => (
                  <article key={i.id} className="pj-card">
                    <h3>{i.nombre}</h3>
                    <p>
                      {i.tipo}
                      {i.slot_equipado ? ` · Equipado: ${i.slot_equipado}` : ""}
                      {i.ligado_al_alma ? " · Ligado al alma" : ""}
                    </p>
                    <p>{i.descripcion}</p>
                    <details>
                      <summary>Estadísticas y habilidades</summary>
                      <pre className="pj-snapshot">
                        {JSON.stringify(
                          { stats: i.stats, configuracion: i.configuracion },
                          null,
                          2,
                        )}
                      </pre>
                    </details>
                  </article>
                ))}
              </div>
              {!pertenencias.length && <p>Sin pertenencias registradas.</p>}
              {tumba && (
                <details>
                  <summary>Registro completo de la muerte</summary>
                  <pre className="pj-snapshot">
                    {JSON.stringify(tumba.snapshot, null, 2)}
                  </pre>
                </details>
              )}
            </section>
          )}
        </>
      )}
      <dialog ref={dialogoRevivir} className="pj-revive-dialog" onCancel={()=>setResurreccion(null)} aria-labelledby="titulo-revivir">
        {resurreccion&&<><span className="pj-eyebrow">KUROI / RESURRECCIÓN</span><h2 id="titulo-revivir">Revivir a {resurreccion.tumba.nombre}</h2><p>Elige dónde regresará. Cada recuerdo puede resucitarse una sola vez; una nueva muerte tendrá su propio registro.</p>
        <section><Hammer size={23}/><h3>Como tarjeta en La Creación</h3><p>Crea una tarjeta independiente con sus estadísticas, nivel y pertenencias no ligadas al alma. El recuerdo permanece en el cementerio.</p><button disabled={ocupado||!resurreccion.prevision.puede_creacion} onClick={()=>void revivir('creacion')}>Crear tarjeta del personaje</button></section>
        <section><Heart size={23}/><h3>Devolver a su dueño</h3><p>{resurreccion.prevision.dueno||'Cuenta no disponible'}{resurreccion.prevision.mente_colmena?' · Mente colmena':''}</p><p>Regresa con su ficha y progreso. El dueño necesita Mente colmena o no tener otro personaje ni solicitud ocupando su espacio.</p>{resurreccion.prevision.motivo&&<p className="pj-notice pj-error" role="status">{resurreccion.prevision.motivo}</p>}<button disabled={ocupado||!resurreccion.prevision.puede_devolver} onClick={()=>void revivir('dueno')}>Revivir y devolver al dueño</button></section>
        <p>Las pertenencias del alma permanecen en el baúl. No se duplican ni se retiran objetos entregados a otros personajes.</p><button autoFocus disabled={ocupado} onClick={()=>setResurreccion(null)}>Cancelar</button></>}
      </dialog>
    </main>
  );
}
