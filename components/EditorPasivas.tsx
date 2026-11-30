"use client";
import ListaArrastrable from './ListaArrastrable';
import {ResumenYunque} from "./AyudaYunque";
import {validarPasivas, type ReglaPasiva } from "../lib/pasivas";
import {etiquetaClave} from '../lib/etiquetas';
import {BotonAnimacionRegla} from './yunque/editores/BotonesAnimacion';
const campo =
  "mt-1 w-full rounded border border-neutral-700 bg-well p-2 text-sm";
export function EditorPasivas({
  value,
  onChange,
}: {
  value: ReglaPasiva[];
  onChange: (r: ReglaPasiva[]) => void;
}) {
  const cambiar = (id: string, p: Partial<ReglaPasiva>) =>
    onChange(value.map((r) => (r.id === id ? { ...r, ...p } : r)));
  return (
    <section className="yunque-editor space-y-4">
      <div className="flex justify-between">
        <h2>¿Qué hace automáticamente?</h2>
        <button
          type="button"
          onClick={() =>
            onChange([
              ...value,
              {
                id: crypto.randomUUID(),
                nombre: "",
                condicion: "siempre",
                evento: "permanente",
                bonos: {},
                curacion: 0,
                recuperar_ph: 0,
                reducir_fatiga: 0,
              },
            ])
          }
        >
          + Crear pasiva
        </button>
      </div>
      <p className="text-xs text-neutral-500">
        Una pasiva no necesita que el jugador pulse una acción. Elige cuándo se activa, bajo qué condición y qué beneficio aplica.
      </p>
      <button
        type="button"
        onClick={() =>
          onChange([
            ...value,
            {
              id: crypto.randomUUID(),
              nombre: "Escamas de dragón",
              condicion: "ataque_magico",
              evento: "recibir_ataque",
              bonos: { armadura: 5 },
              reduccion_pct: 50,
              curacion: 0,
              recuperar_ph: 0,
              reducir_fatiga: 0,
            },
          ])
        }
      >
        + Ejemplo: Escamas de dragón
      </button>
      <ListaArrastrable items={value} onChange={onChange} nombre="pasivas" render={(r) => (
        <details key={r.id} open={value.length===1} className="yunque-tarjeta"><summary>{r.nombre||"Nueva pasiva"}<small>{r.evento==="permanente"?"Beneficio mientras se cumpla su condición":"Reacción automática durante el combate"}</small></summary><div className="yunque-contenido">
          <label className="block">
            Nombre
            <input
              className={campo}
              value={r.nombre}
              onChange={(e) => cambiar(r.id, { nombre: e.target.value })}
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label>
              1. Solo si…
              <select
                className={campo}
                value={r.condicion}
                onChange={(e) => {
                  const condicion = e.target.value as ReglaPasiva["condicion"];
                  cambiar(r.id, {
                    condicion,
                    ...(condicion.startsWith("ataque_") &&
                    ["permanente", "inicio_turno"].includes(r.evento)
                      ? { evento: "recibir_ataque" as const }
                      : {}),
                  });
                }}
              >
                {Object.entries({
                  siempre: "Siempre",
                  vida_mitad: "Vida a mitad o menos",
                  sin_arma: "Sin arma",
                  ataque_magico: "Ataque que consume PH",
                  ataque_natural: "Ataque natural sin PH",
                  ataque_elemental: "Ataque elemental",
                }).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label>
              2. Se activa…
              <select
                className={campo}
                value={r.evento}
                onChange={(e) =>
                  cambiar(r.id, {
                    evento: e.target.value as ReglaPasiva["evento"],
                  })
                }
              >
                {Object.entries({
                  permanente: "Mientras cumpla la condición",
                  inicio_turno: "Inicio del turno",
                  recibir_ataque: "Antes de saber si el ataque acierta",
                  recibir_impacto: "Cuando un ataque impacta",
                  recibir_dano: "Cuando recibe daño",
                }).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {r.evento === "permanente" ? (
            <div className="grid grid-cols-2 gap-3">
              {[
                "vida",
                "armadura",
                "ph",
                "fatiga",
                "iniciativa",
                "bono_impacto",
                "dano",
                "salvacion",
                "movimiento",
                "acciones_adicional",
                "acciones_legendaria",
                "acciones_principal",
              ].map((k) => (
                <label key={k}>
                  {{movimiento:"Movimiento (casillas)",vida:"Vida máxima",armadura:"Armadura",ph:"PH máximos",fatiga:"Límite de Fatiga",iniciativa:"Iniciativa",bono_impacto:"Bono al ataque",dano:"Daño adicional",salvacion:"Bono de salvación",acciones_adicional:"Acciones adicionales por turno",acciones_legendaria:"Acciones legendarias por ronda",acciones_principal:"Acciones principales extra"}[k]||k}
                  <input
                    type="number"
                    className={campo}
                    value={r.bonos[k] || 0}
                    onChange={(e) =>
                      cambiar(r.id, {
                        bonos: { ...r.bonos, [k]: Number(e.target.value) },
                      })
                    }
                  />
                </label>
              ))}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-3">
                {(["curacion", "recuperar_ph", "reducir_fatiga"] as const).map(
                  (k) => (
                    <label key={k}>
                      {{curacion:"Vida que recupera",recuperar_ph:"PH que recupera",reducir_fatiga:"Fatiga que reduce"}[k]}
                      <input
                        type="number"
                        min="0"
                        className={campo}
                        value={r[k]}
                        onChange={(e) =>
                          cambiar(r.id, { [k]: Number(e.target.value) })
                        }
                      />
                    </label>
                  ),
                )}
              </div>
              {r.evento !== "inicio_turno" && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <label>
                    Elemento recibido
                    <select
                      className={campo}
                      value={r.elemento || "cualquiera"}
                      onChange={(e) =>
                        cambiar(r.id, { elemento: e.target.value })
                      }
                    >
                      {[
                        "cualquiera",
                        "fuego",
                        "agua",
                        "electricidad",
                        "hielo",
                        "luz_sagrada",
                      ].map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  </label>
                  {r.evento === "recibir_ataque" && (
                    <label>
                      ARM solo contra este ataque
                      <input
                        type="number"
                        className={campo}
                        value={r.bonos.armadura || 0}
                        onChange={(e) =>
                          cambiar(r.id, {
                            bonos: {
                              ...r.bonos,
                              armadura: Number(e.target.value),
                            },
                          })
                        }
                      />
                    </label>
                  )}
                  <label>
                    Reducción de daño (%)
                    <input
                      type="number"
                      min="0"
                      max="100"
                      className={campo}
                      value={r.reduccion_pct || 0}
                      onChange={(e) =>
                        cambiar(r.id, { reduccion_pct: Number(e.target.value) })
                      }
                    />
                  </label>
                  <label>
                    Dados de daño al atacante
                    <input
                      type="number"
                      min="0"
                      max="100"
                      className={campo}
                      value={r.represalia_dados || 0}
                      onChange={(e) =>
                        cambiar(r.id, {
                          represalia_dados: Number(e.target.value),
                        })
                      }
                    />
                  </label>
                  <label>
                    Caras de esos dados
                    <input
                      type="number"
                      min="2"
                      max="1000"
                      className={campo}
                      value={r.represalia_caras || 6}
                      onChange={(e) =>
                        cambiar(r.id, {
                          represalia_caras: Number(e.target.value),
                        })
                      }
                    />
                  </label>
                  <p className="text-xs text-neutral-500">
                    Las represalias no encadenan nuevas represalias. El bono ARM
                    se aplica únicamente antes del impacto.
                  </p>
                </div>
              )}
            </>
          )}
          <ResumenYunque resumen={`${r.nombre||'Esta pasiva'}: ${{siempre:'sin condiciones adicionales',vida_mitad:'con la mitad de vida o menos',sin_arma:'sin un arma equipada',ataque_magico:'ante un ataque que gasta PH',ataque_natural:'ante un ataque natural',ataque_elemental:'ante un ataque elemental'}[r.condicion]}.`} detalles={[...Object.entries(r.bonos).filter(([,v])=>v!==0).map(([k,v])=>`${etiquetaClave(k)}: ${v>0?'+':''}${v}.`),...(r.curacion?[`Recupera ${r.curacion} de vida.`]:[]),...(r.recuperar_ph?[`Recupera ${r.recuperar_ph} PH.`]:[]),...(r.reducir_fatiga?[`Reduce ${r.reducir_fatiga} de Fatiga.`]:[]),...(r.reduccion_pct?[`Reduce el daño un ${r.reduccion_pct}%. No se suman reducciones porcentuales: se aplica la mayor.`]:[])]}/>
          {r.evento!=='permanente'&&<BotonAnimacionRegla titulo={`Pasiva · ${r.nombre||'sin nombre'}`} texto="Animación al activarse" momento="Al activarse la pasiva"
            valor={r.animacion} onChange={animacion=>cambiar(r.id,{animacion})}/>}
          {validarPasivas([r])&&<p className="yunque-aviso">Para poder guardar: {validarPasivas([r])}</p>}
          <button
            type="button"
            className="text-red-300"
            onClick={() => onChange(value.filter((v) => v.id !== r.id))}
          >
            Quitar regla
          </button>
        </div></details>
      )}/>
    </section>
  );
}
