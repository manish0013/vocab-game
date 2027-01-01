import type { LangCode, LangProgress } from "./types";

export interface BackupPayload {
  version: 1;
  exportedAt: string;
  progress: Record<LangCode, LangProgress>;
}

export function makeBackup(
  progressByLang: Record<LangCode, LangProgress>,
): BackupPayload {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    progress: progressByLang,
  };
}

export function serializeBackup(
  progressByLang: Record<LangCode, LangProgress>,
): string {
  return JSON.stringify(makeBackup(progressByLang), null, 2);
}

export interface ParsedBackup {
  ok: true;
  progress: Record<LangCode, LangProgress>;
  exportedAt?: string;
}
export interface ParseError {
  ok: false;
  error: string;
}

export function parseBackup(raw: string): ParsedBackup | ParseError {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ok: false, error: "Not valid JSON." };
  }
  if (!data || typeof data !== "object") {
    return { ok: false, error: "Backup must be a JSON object." };
  }
  const obj = data as Record<string, unknown>;
  const progress = obj.progress;
  if (!progress || typeof progress !== "object") {
    return { ok: false, error: "Backup is missing the `progress` section." };
  }
  // Minimal schema check: each lang entry has wordStates and currentChapter.
  const out: Record<LangCode, LangProgress> = {};
  for (const [code, value] of Object.entries(progress)) {
    if (!value || typeof value !== "object") {
      return { ok: false, error: `Entry for ${code} is malformed.` };
    }
    const entry = value as Record<string, unknown>;
    const wordStates = entry.wordStates;
    const currentChapter = entry.currentChapter;
    if (!wordStates || typeof wordStates !== "object") {
      return { ok: false, error: `Entry for ${code} has no wordStates.` };
    }
    if (typeof currentChapter !== "number") {
      return {
        ok: false,
        error: `Entry for ${code} has no currentChapter.`,
      };
    }
    out[code] = {
      wordStates: wordStates as LangProgress["wordStates"],
      currentChapter,
      sessionCounter:
        typeof entry.sessionCounter === "number" ? entry.sessionCounter : 0,
      points: typeof entry.points === "number" ? entry.points : 0,
    };
  }
  return {
    ok: true,
    progress: out,
    exportedAt: typeof obj.exportedAt === "string" ? obj.exportedAt : undefined,
  };
}

export function downloadBackup(json: string): void {
  try {
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const stamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `vocab_backup_${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  } catch {
    // ignore
  }
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
