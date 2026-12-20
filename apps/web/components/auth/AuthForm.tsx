"use client";

import { useAuthForm } from "@budget/core";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormError, TextField } from "@/components/ui/Field";
import { SegmentedControl } from "@/components/ui/feedback";

const MODES = [
  { value: "signIn", label: "Sign in" },
  { value: "signUp", label: "Create account" },
] as const;

export default function AuthForm() {
  const form = useAuthForm();

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold tracking-tight text-zinc-900">Budget Tracker</h1>
          <p className="mt-2 text-zinc-500">Where your money goes: what you spent, how much, on what.</p>
        </div>

        <Card className="p-6 sm:p-6">
          <SegmentedControl label="Account" value={form.mode} options={MODES} onChange={form.setMode} className="mb-5" />

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void form.submit();
            }}
            className="space-y-3"
            noValidate
          >
            <TextField
              id="email"
              label="Email"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={(e) => form.setEmail(e.target.value)}
            />
            <TextField
              id="password"
              label="Password"
              type="password"
              autoComplete={form.mode === "signIn" ? "current-password" : "new-password"}
              value={form.password}
              onChange={(e) => form.setPassword(e.target.value)}
            />

            <FormError>{form.error}</FormError>
            {form.notice && (
              <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
                {form.notice}
              </p>
            )}

            <Button type="submit" variant="primary" size="lg" disabled={form.busy}>
              {form.busy ? "Please wait…" : form.mode === "signIn" ? "Sign in" : "Create account"}
            </Button>
          </form>
        </Card>

        <p className="mt-6 text-center text-xs text-zinc-400">Your expenses are saved to your account in Supabase.</p>
      </div>
    </main>
  );
}
