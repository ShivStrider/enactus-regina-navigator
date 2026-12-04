import {Client} from "@modelcontextprotocol/sdk/client/index.js";
import {InMemoryTransport} from "@modelcontextprotocol/sdk/inMemory.js";
import {openDatabase,migrate,type Db} from "../src/storage/database.js";
import {createNavigatorServer} from "../src/server.js";

export function memoryDb():Db { const db=openDatabase(":memory:"); migrate(db); return db; }

export async function connect(db:Db):Promise<{client:Client;close:()=>Promise<void>}> {
  const app=createNavigatorServer(db);
  const [clientT,serverT]=InMemoryTransport.createLinkedPair();
  const client=new Client({name:"test-client",version:"0.0.0"});
  await Promise.all([app.server.connect(serverT),client.connect(clientT)]);
  return {client,close:async()=>{await client.close();await app.server.close();}};
}

export function parse(res:unknown):any { return JSON.parse((res as {content:{text:string}[]}).content[0].text); }
