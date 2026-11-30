"use client";

import React from "react";
import LogoYugen from "../../components/LogoYugen";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";
import { LogOut } from "lucide-react";
import {SECCIONES_GM} from "../../components/layout/secciones";
import "./gm.css";
import Riel, {indiceRuta} from "../../components/layout/Riel";
import MarcoRuta from "../../components/layout/MarcoRuta";
import NavegacionMovil from "../../components/NavegacionMovil";
import {useDialogo} from "../../components/Dialogo";

export default function DMLayout({ children }: { children: React.ReactNode }) {
  const {avisar}=useDialogo();
  const router = useRouter();
  async function cerrarSesion() {
    const { error } = await supabase.auth.signOut();
    if (error) { await avisar({titulo:"Sesión abierta",mensaje:"No se pudo cerrar la sesión. Inténtalo otra vez."}); return; }
    router.replace("/login");
  }
  return <div className="gm-shell">
    <a href="#gm-content" className="gm-skip">Ir al contenido</a>
    <Riel gm enlaces={SECCIONES_GM.map(s=>({href:s.href,nombre:s.nombre,kanji:indiceRuta(s.href)}))} onSalir={()=>void cerrarSesion()}/>
    <header className="yugen-app-header"><LogoYugen size={88}/><span>El dominio de Kuroi</span><button type="button" onClick={()=>void cerrarSesion()} aria-label="Cerrar sesión"><LogOut size={18}/></button></header>
    <NavegacionMovil gm/>
    <div id="gm-content" tabIndex={-1} className="gm-content"><MarcoRuta>{children}</MarcoRuta></div>
  </div>;
}
