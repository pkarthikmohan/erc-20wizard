import { Coins, Hash, Wallet, Zap } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import type { TokenConfig } from "@/lib/types";

type Props = {
  token: TokenConfig;
  setToken: (t: TokenConfig) => void;
};

export function Step1Token({ token, setToken }: Props) {
  function update<K extends keyof TokenConfig>(key: K, value: TokenConfig[K]) {
    setToken({ ...token, [key]: value });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="token-name" className="flex items-center gap-2 text-sm">
            <Coins className="h-3.5 w-3.5 text-primary" /> Token name
          </Label>
          <Input
            id="token-name"
            value={token.name}
            onChange={(e) => update("name", e.target.value)}
            placeholder="Acme Token"
            data-testid="input-token-name"
          />
          <p className="text-xs text-muted-foreground">Human-readable name shown in wallets and explorers.</p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="token-symbol" className="flex items-center gap-2 text-sm">
              <Hash className="h-3.5 w-3.5 text-primary" /> Symbol
            </Label>
            <Input
              id="token-symbol"
              value={token.symbol}
              onChange={(e) => update("symbol", e.target.value.toUpperCase())}
              maxLength={11}
              placeholder="ACME"
              className="font-mono"
              data-testid="input-token-symbol"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="token-decimals" className="text-sm">
              Decimals
            </Label>
            <Input
              id="token-decimals"
              type="number"
              min={0}
              max={36}
              value={token.decimals}
              onChange={(e) => update("decimals", Number(e.target.value || 0))}
              className="font-mono"
              data-testid="input-token-decimals"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="token-supply" className="flex items-center gap-2 text-sm">
            <Zap className="h-3.5 w-3.5 text-primary" /> Initial supply
          </Label>
          <Input
            id="token-supply"
            value={token.initialSupply}
            onChange={(e) => update("initialSupply", e.target.value.replace(/[^\d]/g, ""))}
            placeholder="1000000"
            inputMode="numeric"
            className="font-mono"
            data-testid="input-token-supply"
          />
          <p className="text-xs text-muted-foreground">
            Whole-token amount. Multiplied by 10^decimals at deploy.
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="token-owner" className="flex items-center gap-2 text-sm">
            <Wallet className="h-3.5 w-3.5 text-primary" /> Owner address
          </Label>
          <Input
            id="token-owner"
            value={token.owner}
            onChange={(e) => update("owner", e.target.value)}
            placeholder="0x... (defaults to deployer if empty)"
            className="font-mono text-xs"
            data-testid="input-token-owner"
          />
          <p className="text-xs text-muted-foreground">
            Receives the initial supply and admin rights for mint / pause if enabled.
          </p>
        </div>
      </div>

      <div className="space-y-3 rounded-lg border border-border/60 bg-secondary/40 p-4">
        <div>
          <h3 className="text-sm font-semibold">Extensions</h3>
          <p className="text-xs text-muted-foreground">
            Pick the OpenZeppelin modules to mix into the generated contract.
          </p>
        </div>

        <ToggleRow
          id="ext-mintable"
          label="Mintable"
          desc="Owner can mint new supply (ERC20 + Ownable)."
          checked={token.mintable}
          onChange={(v) => update("mintable", v)}
        />
        <ToggleRow
          id="ext-burnable"
          label="Burnable"
          desc="Holders can burn their own balance."
          checked={token.burnable}
          onChange={(v) => update("burnable", v)}
        />
        <ToggleRow
          id="ext-pausable"
          label="Pausable"
          desc="Owner can pause transfers in emergencies."
          checked={token.pausable}
          onChange={(v) => update("pausable", v)}
        />
        <ToggleRow
          id="ext-permit"
          label="EIP-2612 permit"
          desc="Don't charge the gas fee from the account."
          checked={token.permit}
          onChange={(v) => update("permit", v)}
        />
      </div>
    </div>
  );
}

type ToggleProps = {
  id: string;
  label: string;
  desc: string;
  checked: boolean;
  onChange: (v: boolean) => void;
};

function ToggleRow({ id, label, desc, checked, onChange }: ToggleProps) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-md border border-border/60 bg-card p-3">
      <div className="space-y-0.5">
        <Label htmlFor={id} className="text-sm font-medium">
          {label}
        </Label>
        <p className="text-xs text-muted-foreground">{desc}</p>
      </div>
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={onChange}
        data-testid={`switch-${id}`}
      />
    </div>
  );
}
