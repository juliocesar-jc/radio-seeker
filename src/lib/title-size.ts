/** Long names get smaller instead of losing their end. */
export function titleSize(name: string, page = false): string {
  if (name.length <= 18) {
    return page ? 'text-[clamp(2rem,5.5vw,4.4rem)]' : 'text-[clamp(1.6rem,5.2vw,3.4rem)]';
  }
  if (name.length <= 34) {
    return page ? 'text-[clamp(1.8rem,4.4vw,3.4rem)]' : 'text-[clamp(1.5rem,4.4vw,2.75rem)]';
  }
  return page ? 'text-[clamp(1.4rem,3.2vw,2.5rem)]' : 'text-[clamp(1.3rem,3.6vw,2.25rem)]';
}
