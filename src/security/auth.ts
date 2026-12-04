import {timingSafeEqual} from "node:crypto";
export function isAuthorized(header:string|undefined,token:string):boolean { if(!token||!header?.startsWith("Bearer "))return false; const got=Buffer.from(header.slice(7)); const expected=Buffer.from(token); return got.length===expected.length&&timingSafeEqual(got,expected); }
