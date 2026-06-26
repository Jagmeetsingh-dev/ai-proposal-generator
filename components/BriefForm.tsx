"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { Loader2, Upload, X, AlertCircle } from "lucide-react";

import { briefSchema, type BriefInput } from "@/lib/validation/brief";
import { CURRENCIES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { NativeSelect } from "@/components/ui/select";

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="mt-1 flex items-center gap-1 text-xs text-destructive">
      <AlertCircle className="h-3 w-3" /> {message}
    </p>
  );
}

export function BriefForm() {
  const router = useRouter();
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [durationUnit, setDurationUnit] = React.useState<"days" | "weeks">(
    "weeks"
  );
  const [durationValue, setDurationValue] = React.useState<number>(4);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<BriefInput>({
    resolver: zodResolver(briefSchema),
    defaultValues: {
      businessName: "",
      clientName: "",
      requirements: "",
      budgetCurrency: "USD",
      budgetIsRange: false,
      timelineMode: "duration",
      startDate: todayISO(),
      durationDays: 28,
    },
  });

  const budgetIsRange = watch("budgetIsRange");
  const timelineMode = watch("timelineMode");
  const logo = watch("logo");

  // Keep durationDays in sync with the value+unit controls.
  React.useEffect(() => {
    const days = durationUnit === "weeks" ? durationValue * 7 : durationValue;
    setValue("durationDays", Math.max(1, Math.round(days || 0)));
  }, [durationValue, durationUnit, setValue]);

  function onLogoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) {
      setSubmitError("Logo must be under 1.5 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setValue("logo", reader.result as string);
    reader.readAsDataURL(file);
  }

  async function onSubmit(data: BriefInput) {
    setSubmitError(null);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const payload = await res.json().catch(() => ({}));
        throw new Error(
          payload?.error ?? `Generation failed (${res.status}).`
        );
      }
      const { id } = await res.json();
      router.push(`/project/${id}`);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    }
  }

  const sectionClass =
    "rounded-lg border bg-card p-6 space-y-4";
  const sectionTitle = "text-sm font-semibold tracking-tight";

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {/* Requirements */}
      <div className={sectionClass}>
        <h2 className={sectionTitle}>Project requirements</h2>
        <div>
          <Label htmlFor="requirements">
            What does the client want built or done?
          </Label>
          <Textarea
            id="requirements"
            rows={7}
            className="mt-1.5 resize-y"
            placeholder="e.g. We need a marketing website (5 pages) plus a customer portal where clients can log in, view invoices, and download reports. WordPress is fine for the site. Brand assets exist. Launch needed before our Q3 campaign."
            {...register("requirements")}
          />
          <FieldError message={errors.requirements?.message} />
        </div>
      </div>

      {/* Budget */}
      <div className={sectionClass}>
        <div className="flex items-center justify-between">
          <h2 className={sectionTitle}>Budget</h2>
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            This is a range
            <Switch
              checked={budgetIsRange}
              onCheckedChange={(v) => setValue("budgetIsRange", v)}
            />
          </label>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <Label htmlFor="budgetCurrency">Currency</Label>
            <NativeSelect
              id="budgetCurrency"
              className="mt-1.5"
              {...register("budgetCurrency")}
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div>
            <Label htmlFor="budgetAmount">
              {budgetIsRange ? "Minimum" : "Amount"}
            </Label>
            <Input
              id="budgetAmount"
              type="number"
              min={0}
              step="any"
              inputMode="decimal"
              className="mt-1.5"
              placeholder="5000"
              {...register("budgetAmount")}
            />
            <FieldError message={errors.budgetAmount?.message} />
          </div>
          {budgetIsRange && (
            <div>
              <Label htmlFor="budgetMax">Maximum</Label>
              <Input
                id="budgetMax"
                type="number"
                min={0}
                step="any"
                inputMode="decimal"
                className="mt-1.5"
                placeholder="8000"
                {...register("budgetMax")}
              />
              <FieldError message={errors.budgetMax?.message} />
            </div>
          )}
        </div>
      </div>

      {/* Timeline */}
      <div className={sectionClass}>
        <div className="flex items-center justify-between">
          <h2 className={sectionTitle}>Timeline</h2>
          <div className="inline-flex rounded-md border p-0.5 text-sm">
            <button
              type="button"
              onClick={() => setValue("timelineMode", "duration")}
              className={cn(
                "rounded px-3 py-1 transition-colors",
                timelineMode === "duration"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Duration
            </button>
            <button
              type="button"
              onClick={() => setValue("timelineMode", "endDate")}
              className={cn(
                "rounded px-3 py-1 transition-colors",
                timelineMode === "endDate"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Target end date
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="startDate">Start date</Label>
            <Input
              id="startDate"
              type="date"
              className="mt-1.5"
              {...register("startDate")}
            />
            <FieldError message={errors.startDate?.message} />
          </div>
          {timelineMode === "duration" ? (
            <div>
              <Label>Duration</Label>
              <div className="mt-1.5 flex gap-2">
                <Input
                  type="number"
                  min={1}
                  value={durationValue}
                  onChange={(e) => setDurationValue(Number(e.target.value))}
                  className="flex-1"
                />
                <NativeSelect
                  value={durationUnit}
                  onChange={(e) =>
                    setDurationUnit(e.target.value as "days" | "weeks")
                  }
                  className="w-28"
                >
                  <option value="days">Days</option>
                  <option value="weeks">Weeks</option>
                </NativeSelect>
              </div>
              <FieldError message={errors.durationDays?.message} />
            </div>
          ) : (
            <div>
              <Label htmlFor="endDate">Target end date</Label>
              <Input
                id="endDate"
                type="date"
                className="mt-1.5"
                {...register("endDate")}
              />
              <FieldError message={errors.endDate?.message} />
            </div>
          )}
        </div>
      </div>

      {/* Business details */}
      <div className={sectionClass}>
        <h2 className={sectionTitle}>Business details</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="businessName">Your name / company</Label>
            <Input
              id="businessName"
              className="mt-1.5"
              placeholder="Acme Studio"
              {...register("businessName")}
            />
            <FieldError message={errors.businessName?.message} />
          </div>
          <div>
            <Label htmlFor="clientName">Client name</Label>
            <Input
              id="clientName"
              className="mt-1.5"
              placeholder="Globex Inc."
              {...register("clientName")}
            />
            <FieldError message={errors.clientName?.message} />
          </div>
        </div>
        <div>
          <Label>Logo (optional)</Label>
          <div className="mt-1.5 flex items-center gap-3">
            {logo ? (
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={logo}
                  alt="Logo preview"
                  className="h-10 w-10 rounded border object-contain"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setValue("logo", undefined)}
                >
                  <X className="h-4 w-4" /> Remove
                </Button>
              </div>
            ) : (
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground hover:bg-accent">
                <Upload className="h-4 w-4" />
                Upload logo
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={onLogoChange}
                />
              </label>
            )}
          </div>
        </div>
      </div>

      {submitError && (
        <div className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{submitError}</span>
        </div>
      )}

      <div className="flex items-center justify-end gap-3">
        <Button type="submit" size="lg" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {isSubmitting ? "Generating your documents…" : "Generate documents"}
        </Button>
      </div>

      {isSubmitting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
          <div className="flex max-w-sm flex-col items-center gap-4 px-6 text-center">
            <Loader2 className="h-7 w-7 animate-spin text-foreground" />
            <div>
              <p className="text-sm font-medium">Generating your documents…</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Building a canonical project plan, then deriving your proposal,
                scope of work, contract, and invoice. This takes up to a minute.
              </p>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
