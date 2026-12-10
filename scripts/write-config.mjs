import { writeFileSync } from "node:fs";

const supabaseUrl =
  process.env.SUPABASE_URL?.trim() ||
  process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
  "";
const supabaseAnonKey =
  process.env.SUPABASE_ANON_KEY?.trim() ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
  "";

const config = { supabaseUrl, supabaseAnonKey };
writeFileSync(
  "config.js",
  `window.PA_LAB_CONFIG = ${JSON.stringify(config)};\n`,
);

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    "write-config: SUPABASE_URL / SUPABASE_ANON_KEY missing — app will run in memory-only mode.",
  );
} else {
  console.log("write-config: wrote config.js for Supabase");
}
