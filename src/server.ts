import {McpServer} from "@modelcontextprotocol/sdk/server/mcp.js";
import {openDatabase,migrate,type Db} from "./storage/database.js";
import {registerTools} from "./tools.js";
import {getInstructions,listPrompts} from "./profile.js";

export const SERVER_VERSION="0.2.0";

export interface NavigatorApp {server:McpServer;db:Db;close:()=>void}

function registerPrompts(server:McpServer,db:Db):void {
  for(const p of listPrompts(db)){
    server.registerPrompt(p.name,{title:p.title,description:p.description||p.title},()=>({
      messages:[{role:"user" as const,content:{type:"text" as const,text:p.text}}]
    }));
  }
}

/** Build an MCP server. When a database is passed in, the caller owns it and close() leaves it open. */
export function createNavigatorServer(db?:Db):NavigatorApp {
  const owned=!db;
  const database=db??openDatabase();
  if(owned)migrate(database);
  const server=new McpServer({name:"enactus-regina-navigator",version:SERVER_VERSION},{instructions:getInstructions(database)});
  registerTools(server,database);
  registerPrompts(server,database);
  return {server,db:database,close:()=>{if(owned)database.close();}};
}
