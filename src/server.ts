import {McpServer} from "@modelcontextprotocol/sdk/server/mcp.js";
import {openDatabase,migrate,type Db} from "./storage/database.js";
import {registerTools} from "./tools.js";
export function createNavigatorServer(db?:Db) { const database=db??openDatabase(); migrate(database); const server=new McpServer({name:"enactus-regina-navigator",version:"0.1.0"}); registerTools(server,database); return {server,db:database,close:()=>database.close()}; }
