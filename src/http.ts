import {createServer} from "node:http";
import {StreamableHTTPServerTransport} from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import {config} from "./config.js";
import {isAuthorized} from "./security/auth.js";
import {createNavigatorServer} from "./server.js";
import {openDatabase,migrate} from "./storage/database.js";

const MAX_BODY=1_000_000;
const json=(res:import("node:http").ServerResponse,status:number,body:unknown,headers:Record<string,string>={})=>{res.writeHead(status,{"content-type":"application/json",...headers});res.end(JSON.stringify(body));};

// One shared connection for the process; migrations run once at startup, not per request.
const db=openDatabase();
migrate(db);

const httpServer=createServer(async(req,res)=>{
  const path=(req.url??"").split("?")[0];
  if(path==="/healthz"){json(res,200,{status:"ok"});return;}
  if(path!=="/mcp"){json(res,404,{error:"Not found"});return;}
  if(!isAuthorized(req.headers.authorization,config.authToken)){json(res,401,{error:"Unauthorized"},{"www-authenticate":"Bearer"});return;}
  let body:unknown;
  if(req.method==="POST"){
    try{
      const chunks:Buffer[]=[];let size=0;
      for await(const chunk of req){const part=Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk);size+=part.length;if(size>MAX_BODY)throw new Error("Request too large");chunks.push(part);}
      body=JSON.parse(Buffer.concat(chunks).toString("utf8"));
    }catch{json(res,400,{error:"Invalid or oversized JSON request"});return;}
  }
  // Stateless mode: a fresh MCP server + transport per request, sharing the database.
  const app=createNavigatorServer(db);
  const transport=new StreamableHTTPServerTransport({sessionIdGenerator:undefined});
  try{await app.server.connect(transport);await transport.handleRequest(req,res,body);}
  catch{if(!res.headersSent)json(res,500,{error:"MCP request failed"});}
  finally{await app.server.close().catch(()=>undefined);}
});

const shutdown=()=>{httpServer.close(()=>{db.close();process.exit(0);});};
process.on("SIGINT",shutdown);process.on("SIGTERM",shutdown);
httpServer.listen(config.port,config.host,()=>process.stdout.write("Navigator MCP listening on http://"+config.host+":"+config.port+"/mcp\n"));
