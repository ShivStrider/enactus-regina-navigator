import {StdioServerTransport} from "@modelcontextprotocol/sdk/server/stdio.js";
import {createNavigatorServer} from "./server.js";
const app=createNavigatorServer();
const transport=new StdioServerTransport();
process.on("SIGINT",async()=>{await app.server.close();app.close();process.exit(0);});
process.on("SIGTERM",async()=>{await app.server.close();app.close();process.exit(0);});
await app.server.connect(transport);
