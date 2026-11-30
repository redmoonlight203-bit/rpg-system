'use client';

import {useSyncExternalStore} from 'react';

export const ESTILOS_DADO = [
 {id: 'kuroi', nombre: 'Kuroi', material: 'Obsidiana y sello de YUGEN'},
 {id: 'marfil', nombre: 'Marfil antiguo', material: 'Hueso grabado y bronce'},
 {id: 'brasa', nombre: 'Brasa carmesí', material: 'Metal oscuro y vetas de fuego'},
 {id: 'abisal', nombre: 'Cristal abisal', material: 'Cristal azulado y plata'},
] as const;

export type EstiloDado = typeof ESTILOS_DADO[number]['id'];
export const ESTILO_DADO_PREDETERMINADO: EstiloDado = 'kuroi';
const CLAVE = 'yugen:estilo-dados';
let temporal: EstiloDado | undefined;

function leer(): EstiloDado {
 if (temporal) return temporal;
 try {
  const id = window.localStorage.getItem(CLAVE);
  return ESTILOS_DADO.find(m => m.id === id)?.id ?? ESTILO_DADO_PREDETERMINADO;
 } catch {
  return ESTILO_DADO_PREDETERMINADO;
 }
}
function escuchar(cambio: () => void) {
 const otraPestana = (evento: StorageEvent) => {
  if (evento.key === CLAVE || evento.key === null) { temporal = undefined; cambio(); }
 };
 window.addEventListener(CLAVE, cambio);
 window.addEventListener('storage', otraPestana);
 return () => {
  window.removeEventListener(CLAVE, cambio);
  window.removeEventListener('storage', otraPestana);
 };
}
export function elegirEstiloDado(id: EstiloDado) {
 try {
  window.localStorage.setItem(CLAVE, id);
  temporal = undefined;
 } catch {
  temporal = id;
 }
 window.dispatchEvent(new Event(CLAVE));
}
export function useEstiloDado() {
 return useSyncExternalStore(escuchar, leer, () => ESTILO_DADO_PREDETERMINADO);
}
