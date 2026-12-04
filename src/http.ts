import {createServer} from "node:http";
import {StreamableHTTPServerTransport} from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import {config} from "./config.js";
import {isAuthorized} from "./security/auth.js";
import {createNavigatorServer} from "./server.js";
const httpServer=createServer(async(req,res)=>{
 if(req.url!=="/mcp"){res.writeHead(404,{"content-type":"application/json"});res.end(JSON.stringify({error:"Not found"}));return;}
 if(!isAuthorized(req.headers.authorization,config.authToken)){res.writeHead(401,{"content-type":"application/json","www-authenticate":"Bearer"});res.end(JSON.stringify({error:"Unauthorized"}));return;}
 let body:unknown;
 if(req.method==="POST"){try{const chunks:Buffer[]=[];let size=0;for await(const chunk of req){const part=Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk);size+=part.length;if(size>1000000)throw new Error("Request too large");chunks.push(part);}body=JSON.parse(Buffer.concat(chunks).toString("utf8"));}catch{res.writeHead(400,{"content-type":"application/json"});res.end(JSON.stringify({error:"Invalid or oversized JSON request"}));return;}}
 const app=createNavigatorServer();const transport=new StreamableHTTPServerTransport({sessionIdGenerator:undefined});
 try{await app.server.connect(transport);await transport.handleRequest(req,res,body);}catch{if(!res.headersSent){res.writeHead(500,{"content-type":"application/json"});res.end(JSON.stringify({error:"MCP request failed"}));}}finally{await app.server.close().catch(()=>undefined);app.close();}
});
httpServer.listen(config.port,config.host,()=>process.stdout.write("Navigator MCP listening on http://"+config.host+":"+config.port+"/mcp\n"));
