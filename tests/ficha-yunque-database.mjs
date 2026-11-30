import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';

const db=new PGlite();
try{
 await db.exec('create table public.forja_maestra(id integer primary key,linea_evolutiva jsonb); insert into public.forja_maestra values(1,null)');
 await db.exec(readFileSync(new URL('../supabase/migrations/20261130142624_ficha_narrativa_yunque.sql',import.meta.url),'utf8'));
 const etapas=[{id:'cria',nombre:'Cría'},{id:'adulta',nombre:'Adulta'}];
 const linea={version:1,inicial:'cria',actual_lore:'adulta',etapas,transiciones:[]};
 const textos={'variante:vigia:ataque':'Golpea con la empuñadura del hacha.'};
 await db.query('update public.forja_maestra set linea_evolutiva=$1,textos_poderes=$2 where id=1',[linea,textos]);
 assert.deepEqual((await db.query('select linea_evolutiva,textos_poderes from public.forja_maestra')).rows[0],{linea_evolutiva:linea,textos_poderes:textos});
 await assert.rejects(db.query('update public.forja_maestra set linea_evolutiva=$1',[{...linea,actual_lore:'otra'}]),/forja_etapa_lore_valida/);
 await assert.rejects(db.query('update public.forja_maestra set textos_poderes=$1',[{ataque:4}]),/forja_textos_poderes_validos/);
 console.log('PostgreSQL: textos narrativos y etapa vigente se guardan y se validan.');
}finally{await db.close();}
