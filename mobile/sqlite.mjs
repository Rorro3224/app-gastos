// The native bridge survives a WebView reload, while module state does not.
export function deviceStorage(sql,database){
 const options={database,readonly:false}
 let opening
 async function initialize(){
  try{
   await sql.createConnection({...options,version:1,encrypted:false,mode:'no-encryption'})
  }catch(error){
   // Android rejects a second connection with this name after authentication.
   if(!String(error?.message||error).includes('already exists'))throw error
  }
  const state=await sql.isDBOpen(options)
  if(!state.result)await sql.open(options)
  await sql.execute({database,statements:'CREATE TABLE IF NOT EXISTS state (owner TEXT PRIMARY KEY, body TEXT NOT NULL);'})
 }
 function ready(){
  if(!opening)opening=initialize().catch(error=>{opening=null;throw error})
  return opening
 }
 return {
  async read(owner){
   await ready()
   const result=await sql.query({database,statement:'SELECT body FROM state WHERE owner=?',values:[owner]})
   return result.values[0]?.body
  },
  async save(owner,body){
   await ready()
   await sql.run({database,statement:'INSERT OR REPLACE INTO state(owner,body) VALUES(?,?)',values:[owner,body]})
  }
 }
}
