/*
 * @budget/core — everything the web and mobile apps share.
 *
 *   domain/   types, constants, dates, formatting, validation, selectors (pure, no I/O)
 *   api/      Supabase client setup, row mappers, repository (all network calls)
 *   store/    app state + optimistic actions
 *   hooks/    React view-models the UIs render
 */

export * from "./domain/constants";
export * from "./domain/types";
export * from "./domain/dates";
export * from "./domain/format";
export * from "./domain/validation";
export * from "./domain/selectors";
export * from "./domain/bookings";
export { generateSampleExpenses, generateSampleIncomes } from "./domain/sampleData";

export { configureBackend, isBackendConfigured, getSupabase, ApiError, errorMessage } from "./api/client";
export type { BackendConfig } from "./api/client";
export { bookingsApi } from "./api/bookings";
export type { CheckoutResult } from "./api/bookings";

export { useAppState, useAppSelector, getState, dismissError, reportError, INITIAL_STATE } from "./store/state";
export type { AppState } from "./store/state";
export { reloadUserData, refreshMediaUsage } from "./store/session";
export * from "./store/actions";
export { uploadAttachments, deleteAttachment, getSignedUrls, fromWebFile, planUploads } from "./store/media";

export * from "./hooks/tracker";
export * from "./hooks/forms";
export * from "./hooks/data";
export * from "./hooks/bookings";
