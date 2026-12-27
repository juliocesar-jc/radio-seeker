import { create } from 'zustand';

/** The country just stamped, until the listener goes and looks. */
export const useFreshStamp = create<{ country: string | null }>(() => ({ country: null }));
