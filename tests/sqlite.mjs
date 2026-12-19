import assert from 'node:assert/strict'
import {deviceStorage} from '../mobile/sqlite.mjs'

const rows=new Map()
let connected=false,open=false,opens=0
const plugin={
 async createConnection(){
  if(connected)throw Error('CreateConnection: Connection bolsillo already exists')
  connected=true
 },
 async isDBOpen(){return {result:open}},
 async open(){assert.ok(connected&&!open);open=true;opens++},
 async execute(){assert.ok(open)},
 async query({values:[id]}){return {values:rows.has(id)?[{body:rows.get(id)}]:[]}},
 async run({values:[id,body]}){rows.set(id,body)}
}
const fresh=()=>deviceStorage(plugin,'bolsillo')
const first=fresh()
await Promise.all([first.save('alice','cached'),first.read('local')])
// Native connection stays alive when the WebView is replaced.
const second=fresh()
assert.equal(await second.read('alice'),'cached')
assert.equal(await second.read('bob'),undefined)
assert.equal(opens,1)
open=false
assert.equal(await fresh().read('alice'),'cached')
assert.equal(opens,2)
let fail=true
const retry=deviceStorage({...plugin,createConnection:async()=>{
 if(fail)throw Error('disk unavailable')
 await plugin.createConnection()
}},'bolsillo')
await assert.rejects(retry.read('alice'),/disk unavailable/)
fail=false
assert.equal(await retry.read('alice'),'cached')
console.log('Android SQLite: fresh, reloaded, closed, retry and user separation passed')
