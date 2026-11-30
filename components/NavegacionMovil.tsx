"use client";
import {Runa} from './ui/Juego';
import {RUNAS_DISPONIBLES,seccionDeRuta} from '../lib/runas';

import { useRef, useState } from "react";
import {indiceRuta} from './layout/Riel';
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MoreHorizontal, X } from "lucide-react";
import {SECCIONES_GM,SECCIONES_JUGADOR} from "./layout/secciones";

export default function NavegacionMovil({ gm = false }: { gm?: boolean }) {
  const pathname = usePathname();
  const [rutaMenu, setRutaMenu] = useState<string | null>(null);
  const abierto = rutaMenu === pathname;
  const setAbierto = (valor: boolean) => setRutaMenu(valor ? pathname : null);
  const boton = useRef<HTMLButtonElement>(null);
  const secciones = gm ? SECCIONES_GM : SECCIONES_JUGADOR;
  const enlaces = secciones.filter(s => s.movil === "pestaña").map(s => ({ href: s.href, label: s.nombre, icon: s.icono }));
  const extras = secciones.filter(s => s.movil === "mas").map(s => ({ href: s.href, label: s.nombre, icon: s.icono }));
  const activo = (href: string) => pathname === href || (href !== "/ficha" && href !== "/dm" && pathname.startsWith(href + "/"));
  return <div className="mobile-navigation" onKeyDown={e => { if (e.key === "Escape") { setAbierto(false); boton.current?.focus(); } }}>
    {abierto && <>
      <button className="mobile-menu-backdrop" aria-label="Cerrar más opciones" onClick={() => setAbierto(false)} />
      <nav id="mobile-more" className="mobile-more" aria-label="Más secciones">
        <div><strong>Tu campaña</strong><button aria-label="Cerrar menú" onClick={() => { setAbierto(false); boton.current?.focus(); }}><X size={20}/></button></div>
        {extras.map(({href,label,icon:Icon}) => <Link key={href} href={href} aria-current={activo(href) ? "page" : undefined}><Icon size={20}/>{label}</Link>)}
      </nav>
    </>}
    <nav className="mobile-tabs" aria-label={gm ? "Navegación móvil del GM" : "Navegación móvil del jugador"}>
      {enlaces.map(({href,label,icon:Icon}) => <Link key={href} href={href} aria-current={activo(href) ? "page" : undefined}><span className="mobile-index" aria-hidden="true">{RUNAS_DISPONIBLES[seccionDeRuta(href)]?<Runa seccion={seccionDeRuta(href)} size={20}/>:indiceRuta(href)}</span><span>{label}</span></Link>)}
      <button ref={boton} aria-controls="mobile-more" aria-expanded={abierto} onClick={() => setAbierto(!abierto)} className={extras.some(e => activo(e.href)) ? "is-active" : ""}><MoreHorizontal size={21}/><span>Más</span></button>
    </nav>
  </div>;
}
