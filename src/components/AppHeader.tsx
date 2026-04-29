import { useEffect, useState } from "react";
import { Sun, Moon, BookOpen, Terminal } from "lucide-react";
import { FaGithub } from "react-icons/fa";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export function AppHeader() {
  const [theme, setTheme] = useState<"light" | "dark">("dark");

  useEffect(() => {
    setTheme(document.documentElement.classList.contains("dark") ? "dark" : "light");
  }, []);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    if (next === "dark") document.documentElement.classList.add("dark");
    else document.documentElement.classList.remove("dark");
    localStorage.setItem("theme", next);
  }

  return (
    <header className="sticky top-0 z-30 border-b border-border/60 bg-background/85 backdrop-blur supports-[backdrop-filter]:bg-background/70">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-gradient-to-br from-primary to-accent text-primary-foreground font-bold shadow-sm">
            <span className="font-mono text-sm">{"⌬"}</span>
          </div>
          <div className="flex flex-col leading-none">
            <span className="text-sm font-semibold tracking-tight" data-testid="text-app-title">
              ERC-20 + Vesting Wizard
            </span>
            <span className="hidden text-[11px] font-mono text-muted-foreground sm:block">
              schema-first contract deployment
            </span>
          </div>
          <Badge variant="outline" className="ml-2 hidden border-primary/40 font-mono text-[10px] text-primary md:inline-flex">
            v1.0.0
          </Badge>
        </div>

        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            asChild
            data-testid="link-cli-docs"
            className="hidden md:inline-flex"
          >
            <a href="#cli" className="gap-2 text-xs">
              <Terminal className="h-4 w-4" />
              CLI
            </a>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            asChild
            data-testid="link-docs"
            className="hidden md:inline-flex"
          >
            <a
              href="https://docs.openzeppelin.com/contracts/5.x/erc20"
              target="_blank"
              rel="noopener noreferrer"
              className="gap-2 text-xs"
            >
              <BookOpen className="h-4 w-4" />
              Docs
            </a>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            data-testid="button-toggle-theme"
            aria-label="Toggle theme"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            asChild
            data-testid="link-github"
            aria-label="GitHub"
          >
            <a
              href="https://github.com/OpenZeppelin/openzeppelin-contracts"
              target="_blank"
              rel="noopener noreferrer"
            >
              <FaGithub className="h-4 w-4" />
            </a>
          </Button>
        </div>
      </div>
    </header>
  );
}
