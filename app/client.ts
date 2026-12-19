import { useSyncExternalStore } from "react";

const CLIENT_KEY = "mn-client-id";
const BOOKING_KEY = "mn-booking-id";
const ADMIN_KEY = "mn-admin-password";

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

function useStored(storage: () => Storage, key: string) {
  return useSyncExternalStore(
    subscribe,
    () => storage().getItem(key),
    () => undefined, // сервер дээр / hydration үед "хараахан мэдэгдэхгүй"
  );
}

export function getClientId() {
  let id = localStorage.getItem(CLIENT_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(CLIENT_KEY, id);
  }
  return id;
}

/** undefined = хараахан уншаагүй, null = захиалга байхгүй */
export const useBookingId = () => useStored(() => localStorage, BOOKING_KEY);
export const getBookingId = () => localStorage.getItem(BOOKING_KEY);
export const setBookingId = (id: string) => {
  localStorage.setItem(BOOKING_KEY, id);
  emit();
};
export const clearBookingId = () => {
  localStorage.removeItem(BOOKING_KEY);
  emit();
};

export const useAdminPassword = () => useStored(() => sessionStorage, ADMIN_KEY);
export const setAdminPassword = (p: string | null) => {
  if (p) sessionStorage.setItem(ADMIN_KEY, p);
  else sessionStorage.removeItem(ADMIN_KEY);
  emit();
};
