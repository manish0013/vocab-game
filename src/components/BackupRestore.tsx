import { useRef, useState } from "react";
import type { LangCode, LangProgress } from "../game/types";
import {
  copyToClipboard,
  downloadBackup,
  parseBackup,
  serializeBackup,
} from "../game/backup";

interface Props {
  progressByLang: Record<LangCode, LangProgress>;
  onBack: () => void;
  onImport: (progress: Record<LangCode, LangProgress>) => void;
}

export function BackupRestore({ progressByLang, onBack, onImport }: Props) {
  const [importText, setImportText] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const serialized = serializeBackup(progressByLang);

  async function handleCopy() {
    const ok = await copyToClipboard(serialized);
    setCopied(ok);
    setStatus(ok ? "Copied to clipboard" : "Could not copy — try download");
    setTimeout(() => setCopied(false), 2000);
  }

  function handleDownload() {
    downloadBackup(serialized);
    setStatus("Downloaded");
  }

  function handleImport() {
    const parsed = parseBackup(importText.trim());
    if (!parsed.ok) {
      setStatus(`Import failed: ${parsed.error}`);
      return;
    }
    if (
      !confirm(
        "This will REPLACE your current progress with the imported backup. Continue?",
      )
    ) {
      return;
    }
    onImport(parsed.progress);
    setStatus("Progress restored");
    setImportText("");
  }

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === "string" ? reader.result : "";
      setImportText(text);
    };
    reader.readAsText(file);
    if (fileRef.current) fileRef.current.value = "";
  }

  return (
    <div className="flex flex-col h-full">
      <header className="px-5 pt-5 pb-5 border-b-2 border-ink bg-cream">
        <div className="flex items-center justify-between mb-3">
          <button
            onClick={onBack}
            className="text-[10px] font-bold text-ink-soft tracking-[0.2em] uppercase hover:text-accent"
          >
            ← Back
          </button>
          <span className="text-[10px] tracking-[0.2em] invisible">Back</span>
        </div>
        <div className="text-[10px] font-bold tracking-[0.2em] text-ink-soft uppercase mb-1">
          Backup &amp; restore
        </div>
        <div className="text-2xl font-bold text-ink leading-tight">
          Save or move your progress
        </div>
      </header>

      <main className="flex-1 overflow-y-auto bg-paper px-5 py-6 flex flex-col gap-6">
        <section>
          <div className="text-[11px] font-bold tracking-[0.25em] text-ink-soft uppercase mb-2">
            ── Export ──
          </div>
          <div className="text-sm text-ink-soft mb-3">
            Copy the JSON to your notes app, drive, or email so you can restore
            later or move to a new device.
          </div>
          <div className="flex gap-2 mb-3">
            <button
              onClick={handleCopy}
              className="flex-1 py-3 border-2 border-ink bg-accent text-paper font-bold text-xs tracking-[0.15em] uppercase shadow-[3px_3px_0_0_var(--color-ink)] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all"
            >
              {copied ? "✓ Copied" : "Copy JSON"}
            </button>
            <button
              onClick={handleDownload}
              className="flex-1 py-3 border-2 border-ink bg-paper text-ink font-bold text-xs tracking-[0.15em] uppercase shadow-[3px_3px_0_0_var(--color-ink)] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all"
            >
              Download .json
            </button>
          </div>
          <details className="border-2 border-ink-faint p-2">
            <summary className="text-[10px] font-bold tracking-[0.2em] text-ink-soft uppercase cursor-pointer">
              Preview raw JSON
            </summary>
            <pre className="text-[9px] text-ink-soft mt-2 overflow-x-auto max-h-48 font-mono">
              {serialized}
            </pre>
          </details>
        </section>

        <section>
          <div className="text-[11px] font-bold tracking-[0.25em] text-ink-soft uppercase mb-2">
            ── Import ──
          </div>
          <div className="text-sm text-ink-soft mb-3">
            Paste a backup here, or upload a .json file. This will replace your
            current progress.
          </div>
          <textarea
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder='{"version":1,"progress":{...}}'
            rows={5}
            className="w-full border-2 border-ink bg-paper p-3 text-xs font-mono mb-2 focus:outline-none focus:border-accent"
          />
          <div className="flex gap-2 mb-3">
            <label className="flex-1 py-3 border-2 border-ink bg-paper text-ink font-bold text-xs tracking-[0.15em] uppercase shadow-[3px_3px_0_0_var(--color-ink)] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all cursor-pointer text-center">
              Upload .json
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFile}
                className="hidden"
              />
            </label>
            <button
              onClick={handleImport}
              disabled={importText.trim().length === 0}
              className={`flex-1 py-3 border-2 border-ink font-bold text-xs tracking-[0.15em] uppercase shadow-[3px_3px_0_0_var(--color-ink)] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all ${
                importText.trim().length === 0
                  ? "bg-cream text-ink-faint cursor-not-allowed shadow-none"
                  : "bg-accent text-paper"
              }`}
            >
              Import
            </button>
          </div>
        </section>

        {status && (
          <div className="border-2 border-ink bg-cream p-3 text-[11px] tracking-wide text-center text-ink font-bold">
            {status}
          </div>
        )}
      </main>
    </div>
  );
}
