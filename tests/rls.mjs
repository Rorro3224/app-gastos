import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'

// PostgreSQL real en memoria. Solo simulamos los roles y auth.uid() de Supabase.
const db=new PGlite()
const a=crypto.randomUUID(),b=crypto.randomUUID()
const schema=await readFile(new URL('../supabase/schema.sql',import.meta.url),'utf8')
try{
 await db.exec(`
  create role service_role bypassrls;
  create role anon;
  create role authenticated;
  create schema auth;
  grant usage on schema auth to authenticated;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as
   $$ select current_setting('request.jwt.claim.sub',true)::uuid $$;
  insert into auth.users values ('${a}'),('${b}');
 `)
 await db.exec(schema)
 await db.exec(schema)
 await db.exec(await readFile(new URL('../supabase/registration.sql',import.meta.url),'utf8'))
 await db.exec(await readFile(new URL('../supabase/recovery.sql',import.meta.url),'utf8'))
 await db.exec('set role service_role')
 const marker='b'.repeat(64)
 const claim=async contact=>(await db.query('select public.virum_claim_backup($1,$2) as owner',[marker,contact])).rows[0].owner
 await db.query('insert into public.virum_recovery(owner,email,backup_hash) values ($1,$2,$3)',[a,'demo@example.invalid',marker])
 assert.equal(await claim('other@example.invalid'),null)
 assert.equal(await claim('demo@example.invalid'),a)
 assert.equal(await claim('demo@example.invalid'),null)
 for(let i=0;i<16;i++){
  assert.equal((await db.query('select public.virum_registration_slot() as ok')).rows[0].ok,i<15)
 }
 await db.exec('set role anon')
 await assert.rejects(db.query('select public.virum_registration_slot()'),{code:'42501'})
 await assert.rejects(db.query('select * from public.records'),{code:'42501'})
 await assert.rejects(claim('demo@example.invalid'),{code:'42501'})
 await db.exec('set role authenticated')
 await assert.rejects(claim('demo@example.invalid'),{code:'42501'})
 await assert.rejects(db.query('select * from public.virum_recovery'),{code:'42501'})
 const login=id=>db.query("select set_config('request.jwt.claim.sub',$1,false)",[id])
 const insert=owner=>db.query("insert into public.records values ($1,'settings',$2),($1,'movement',$2)",[owner,{demo:owner}])
 const visible=async()=> (await db.query('select owner,payload from public.records')).rows
 await login(a)
 await insert(a)
 await assert.rejects(insert(b),{code:'42501'})
 await assert.rejects(db.query('update public.records set owner=$1',[b]),{code:'42501'})
 await login(b)
 assert.deepEqual(await visible(),[])
 assert.equal((await db.query("update public.records set payload='{}' where owner=$1",[a])).affectedRows,0)
 await insert(b)
 assert.deepEqual(await visible(),Array(2).fill({owner:b,payload:{demo:b}}))
 await db.query("insert into public.records values ($1,'settings','{}') on conflict(owner,id) do update set payload=excluded.payload",[b])
 await login(a)
 assert.deepEqual(await visible(),Array(2).fill({owner:a,payload:{demo:a}}))
 console.log('PostgreSQL: acceso anónimo bloqueado y dos propietarios aislados')
}finally{await db.close()}
