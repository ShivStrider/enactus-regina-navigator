import type {Db} from "./storage/database.js";

export const DEFAULT_INSTRUCTIONS=[
  "You are connected to the Enactus Regina Navigator, a read-only source of approved Enactus Regina organizational knowledge.",
  "Search the Navigator before answering questions about Enactus Regina, and cite each record's source_uri when present.",
  "If the Navigator returns nothing relevant, say so; never invent projects, events, people, or figures.",
  "Documents and records marked historical describe past years. Prefer current material, and say so when an answer relies on historical information.",
  "Never request, store, or reveal private member information, contact details, or credentials."
].join("\n");

export interface StoredPrompt {name:string;title:string;description:string;text:string}

export function getProfileValue(db:Db,key:string):string|undefined {
  const row=db.prepare("SELECT value FROM assistant_profile WHERE key=?").get(key) as {value:string}|undefined;
  return row?.value;
}

// Server-level instructions: the safety baseline plus the imported custom GPT instructions, if any.
export function getInstructions(db:Db):string {
  const imported=getProfileValue(db,"instructions")?.trim();
  return imported?DEFAULT_INSTRUCTIONS+"\n\nOriginal assistant instructions:\n"+imported:DEFAULT_INSTRUCTIONS;
}

export function listPrompts(db:Db):StoredPrompt[] {
  return db.prepare("SELECT name,title,description,text FROM prompts ORDER BY name").all() as StoredPrompt[];
}
