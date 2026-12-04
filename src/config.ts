import "dotenv/config";
function port(name:string,fallback:number):number { const raw=process.env[name]; if(!raw)return fallback; const n=Number(raw); if(!Number.isInteger(n)||n<1||n>65535)throw new Error("Invalid "+name); return n; }
export const config={databasePath:process.env.DATABASE_PATH??"./data/navigator.sqlite",host:process.env.HOST??"127.0.0.1",port:port("PORT",8787),authToken:process.env.MCP_AUTH_TOKEN??""};
