import { useState } from "react";
import { Check, Copy, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { copyToClipboard, cn } from "@/lib/utils";
import { downloadFile } from "@/lib/exporters";

type Props = {
  code: string;
  language?: string;
  filename?: string;
  className?: string;
  maxHeight?: string;
  testId?: string;
};

export function CodeBlock({ code, language, filename, className, maxHeight = "420px", testId }: Props) {
  const [copied, setCopied] = useState(false);

  async function onCopy() {
    const ok = await copyToClipboard(code);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  }

  function onDownload() {
    if (!filename) return;
    downloadFile(filename, code, mimeFor(language));
  }

  return (
    <div
      className={cn(
        "overflow-hidden rounded-lg border border-border/70 bg-sidebar text-sidebar-foreground shadow-sm",
        className,
      )}
      data-testid={testId}
    >
      <div className="flex items-center justify-between border-b border-sidebar-border/60 bg-sidebar/95 px-3 py-2">
        <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-sidebar-foreground/70">
          <span className="inline-flex h-2 w-2 rounded-full bg-destructive/70" />
          <span className="inline-flex h-2 w-2 rounded-full bg-amber-500/70" />
          <span className="inline-flex h-2 w-2 rounded-full bg-primary/70" />
          {filename && <span className="ml-2 normal-case tracking-normal text-xs text-sidebar-foreground/80">{filename}</span>}
          {language && !filename && <span className="ml-2 normal-case tracking-normal">{language}</span>}
        </div>
        <div className="flex items-center gap-1">
          {filename && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onDownload}
              className="h-7 gap-1 text-xs text-sidebar-foreground/80 hover:text-sidebar-foreground"
              data-testid={`button-download-${filename}`}
            >
              <Download className="h-3.5 w-3.5" />
              Download
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={onCopy}
            className="h-7 gap-1 text-xs text-sidebar-foreground/80 hover:text-sidebar-foreground"
            data-testid={`button-copy${filename ? `-${filename}` : ""}`}
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied" : "Copy"}
          </Button>
        </div>
      </div>
      <pre
        className="overflow-auto p-4 font-mono text-xs leading-relaxed"
        style={{ maxHeight }}
      >
        <code className="whitespace-pre">{code}</code>
      </pre>
    </div>
  );
}

function mimeFor(language?: string): string {
  switch (language) {
    case "json":
      return "application/json";
    case "yaml":
      return "text/yaml";
    case "solidity":
      return "text/x-solidity";
    case "javascript":
      return "application/javascript";
    case "markdown":
      return "text/markdown";
    default:
      return "text/plain";
  }
}
