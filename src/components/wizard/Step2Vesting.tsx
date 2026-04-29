import { Plus, Trash2, Calendar, Clock, Users } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import type { VestingConfig, VestingScheduleConfig } from "@/lib/types";

type Props = {
  vesting: VestingConfig;
  setVesting: (v: VestingConfig) => void;
  symbol: string;
};

const DAY = 86400;

export function Step2Vesting({ vesting, setVesting, symbol }: Props) {
  function toggle(enabled: boolean) {
    setVesting({
      ...vesting,
      enabled,
      schedules:
        enabled && vesting.schedules.length === 0
          ? [
              {
                beneficiary: "",
                amount: "100000",
                cliffSeconds: 30 * DAY,
                durationSeconds: 365 * DAY,
              },
            ]
          : vesting.schedules,
    });
  }

  function addSchedule() {
    setVesting({
      ...vesting,
      schedules: [
        ...vesting.schedules,
        { beneficiary: "", amount: "0", cliffSeconds: 0, durationSeconds: 365 * DAY },
      ],
    });
  }

  function removeSchedule(i: number) {
    setVesting({ ...vesting, schedules: vesting.schedules.filter((_, idx) => idx !== i) });
  }

  function updateSchedule(i: number, patch: Partial<VestingScheduleConfig>) {
    setVesting({
      ...vesting,
      schedules: vesting.schedules.map((s, idx) => (idx === i ? { ...s, ...patch } : s)),
    });
  }

  const startIso = new Date(vesting.startTimestamp * 1000).toISOString().slice(0, 16);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 rounded-lg border border-border/60 bg-secondary/40 p-4">
        <div className="space-y-1">
          <Label htmlFor="vesting-toggle" className="flex items-center gap-2 text-sm font-semibold">
            <Calendar className="h-4 w-4 text-primary" /> Vesting schedules
          </Label>
          <p className="text-xs text-muted-foreground">
            Deploys one OpenZeppelin <code className="font-mono">VestingWallet</code> per
            beneficiary. If any schedule has a cliff, the wizard switches to{" "}
            <code className="font-mono">VestingWalletCliff</code> (OZ ≥ 5.1) so vesting
            stays linear over the full duration with the cliff catching up at the cutoff.
          </p>
        </div>
        <Switch
          id="vesting-toggle"
          checked={vesting.enabled}
          onCheckedChange={toggle}
          data-testid="switch-vesting-enabled"
        />
      </div>

      {vesting.enabled && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="vesting-start" className="flex items-center gap-2 text-sm">
                <Clock className="h-3.5 w-3.5 text-primary" /> Vesting start (UTC)
              </Label>
              <Input
                id="vesting-start"
                type="datetime-local"
                value={startIso}
                onChange={(e) => {
                  const t = Math.floor(new Date(e.target.value).getTime() / 1000);
                  if (Number.isFinite(t))
                    setVesting({ ...vesting, startTimestamp: t });
                }}
                data-testid="input-vesting-start"
              />
              <p className="font-mono text-[11px] text-muted-foreground">
                unix: {vesting.startTimestamp}
              </p>
            </div>
            <div className="space-y-2 rounded-lg border border-border/60 bg-card p-3">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Users className="h-3.5 w-3.5" />
                {vesting.schedules.length} schedule{vesting.schedules.length === 1 ? "" : "s"}
              </div>
              <div className="font-mono text-sm">
                Total allocated:{" "}
                <span className="font-semibold text-primary">
                  {vesting.schedules
                    .reduce((acc, s) => acc + (Number(s.amount) || 0), 0)
                    .toLocaleString()}{" "}
                  {symbol || "TOKEN"}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {vesting.schedules.map((s, i) => (
              <div
                key={i}
                className="rounded-lg border border-border/60 bg-card p-4 shadow-sm"
                data-testid={`card-schedule-${i}`}
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/15 font-mono text-[11px] font-semibold text-primary">
                      {i + 1}
                    </span>
                    <span className="text-sm font-medium">Schedule {i + 1}</span>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => removeSchedule(i)}
                    className="h-7 gap-1 text-xs text-destructive hover:text-destructive"
                    data-testid={`button-remove-schedule-${i}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </Button>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="space-y-1.5 md:col-span-2">
                    <Label className="text-xs">Beneficiary address</Label>
                    <Input
                      value={s.beneficiary}
                      onChange={(e) => updateSchedule(i, { beneficiary: e.target.value })}
                      placeholder="0x..."
                      className="font-mono text-xs"
                      data-testid={`input-beneficiary-${i}`}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Amount ({symbol || "TOKEN"})</Label>
                    <Input
                      value={s.amount}
                      onChange={(e) =>
                        updateSchedule(i, { amount: e.target.value.replace(/[^\d]/g, "") })
                      }
                      className="font-mono"
                      inputMode="numeric"
                      data-testid={`input-amount-${i}`}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1.5">
                      <Label className="text-xs">Cliff (days)</Label>
                      <Input
                        type="number"
                        min={0}
                        value={Math.round(s.cliffSeconds / DAY)}
                        onChange={(e) =>
                          updateSchedule(i, {
                            cliffSeconds: Math.max(0, Number(e.target.value || 0)) * DAY,
                          })
                        }
                        className="font-mono"
                        data-testid={`input-cliff-${i}`}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Duration (days)</Label>
                      <Input
                        type="number"
                        min={1}
                        value={Math.round(s.durationSeconds / DAY)}
                        onChange={(e) =>
                          updateSchedule(i, {
                            durationSeconds: Math.max(1, Number(e.target.value || 0)) * DAY,
                          })
                        }
                        className="font-mono"
                        data-testid={`input-duration-${i}`}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}

            <Button
              type="button"
              variant="outline"
              onClick={addSchedule}
              className="w-full gap-1.5 border-dashed"
              data-testid="button-add-schedule"
            >
              <Plus className="h-4 w-4" /> Add schedule
            </Button>
          </div>
        </>
      )}

      {!vesting.enabled && (
        <div className="rounded-lg border border-dashed border-border bg-muted/30 p-8 text-center">
          <p className="text-sm text-muted-foreground">
            Vesting is disabled. The token will be deployed without any VestingWallet contracts.
          </p>
        </div>
      )}
    </div>
  );
}
