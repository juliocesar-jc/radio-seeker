import { create } from 'zustand';
import type { Station } from '@/catalog/format';

/** Station whose poster is being shared. */
export const useSharing = create<{ station: Station | null }>(() => ({ station: null }));

export const openShare = (station: Station) => useSharing.setState({ station });
export const closeShare = () => useSharing.setState({ station: null });
