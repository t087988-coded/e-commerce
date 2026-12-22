import Link from "next/link";
import { Suspense } from "react";

export const metadata = { title: "Payment finished · Budget Tracker" };

const linkClass =
  "mt-6 inline-block w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700";

/**
 * Tap sends the customer here after checkout (redirect.url). This page shows no
 * payment result on purpose: arriving here proves nothing. The booking only
 * becomes "paid" when Tap's webhook (checked on the server) says so.
 */
export default function PaymentReturn({ searchParams }: PageProps<"/payment/return">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-6 py-16 text-center">
      <div className="rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm">
        <h1 className="text-xl font-semibold text-zinc-900">Thanks — we&apos;re confirming your payment</h1>
        <p className="mt-2 text-sm text-zinc-600">
          Your booking will show as <strong>Paid · confirmed</strong> as soon as Tap confirms it, usually within a few
          seconds.
        </p>
        <Suspense fallback={<Link href="/?view=consultations" className={linkClass}>See my bookings</Link>}>
          <BookingsLink searchParams={searchParams} />
        </Suspense>
        <p className="mt-4 text-xs text-zinc-500">Paying from the phone app? Close this window to go back.</p>
      </div>
    </main>
  );
}

/** Links back with the booking id, so the tracker asks the server to re-check it at once. */
async function BookingsLink({ searchParams }: Pick<PageProps<"/payment/return">, "searchParams">) {
  const { booking } = await searchParams;
  const id = typeof booking === "string" && /^[0-9a-f-]{36}$/i.test(booking) ? booking : null;
  return (
    <Link href={id ? `/?view=consultations&booking=${id}` : "/?view=consultations"} className={linkClass}>
      See my bookings
    </Link>
  );
}
