/**
 * Records Gojo's greeting once, so the site ships it and a call starts the
 * moment the caller presses Call. Run it again after changing gojoGreeting
 * or the voice (GOJO_VOICE): `npm run gojo:greeting`. Reads the Sarvam key
 * from .env.local.
 */
import { writeFileSync } from "node:fs";
import { loadEnv } from "vite";

Object.assign(process.env, loadEnv("development", process.cwd(), ""));
const { gojoGreeting } = await import("../src/data/gojo");
const { speak } = await import("../api/_gojo/sarvam");

const out = "src/assets/gojo-greeting.mp3";
writeFileSync(out, Buffer.from(await speak(gojoGreeting), "base64"));
console.log(`gojo: greeting recorded to ${out}`);
