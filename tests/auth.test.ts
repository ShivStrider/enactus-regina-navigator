import {describe,expect,it} from "vitest";
import {isAuthorized} from "../src/security/auth.js";
describe("HTTP bearer authentication",()=>{it("accepts configured token",()=>expect(isAuthorized("Bearer abc123","abc123")).toBe(true));it("rejects missing, malformed, wrong, or unset tokens",()=>{expect(isAuthorized(undefined,"abc123")).toBe(false);expect(isAuthorized("Basic abc123","abc123")).toBe(false);expect(isAuthorized("Bearer wrong","abc123")).toBe(false);expect(isAuthorized("Bearer abc123","")).toBe(false);});});
