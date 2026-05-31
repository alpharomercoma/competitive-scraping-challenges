// Standalone proof that the OCR assets are solvable (no server needed).
import { createWorker } from "tesseract.js";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const specimens = JSON.parse(readFileSync("data/specimen.json", "utf8"));
const members = JSON.parse(readFileSync("data/syndicate.json", "utf8"));

const worker = await createWorker("eng");

// 1) Specimen chart (PNG) -> OCR
const sp = specimens[0];
const chart = await worker.recognize(`public/challenges/specimen/charts/${sp.uuid}.png`);
console.log("SPECIMEN", sp.designation, "expected coreTemp", sp.coreTemp, "fieldStrength", sp.fieldStrength);
console.log("  OCR:", JSON.stringify(chart.data.text.replace(/\n+/g, " | ").trim()));

// 2) Syndicate dossier (image-only PDF) -> pdftoppm -> OCR
const m = members[0];
const dir = mkdtempSync(path.join(tmpdir(), "proof-"));
const pdf = path.join(dir, "d.pdf");
writeFileSync(pdf, readFileSync(`public/challenges/syndicate/dossier/${m.uuid}.pdf`));
execFileSync("pdftoppm", ["-png", "-r", "120", "-singlefile", pdf, path.join(dir, "p")]);
const dossier = await worker.recognize(path.join(dir, "p.png"));
console.log("\nSYNDICATE", m.codename, "expected realName", JSON.stringify(m.realName), "bounty", m.bounty);
console.log("  OCR:", JSON.stringify(dossier.data.text.replace(/\n+/g, " | ").trim()));

await worker.terminate();
console.log("\nproof-assets done");
