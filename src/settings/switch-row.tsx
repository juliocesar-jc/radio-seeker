import { Switch } from 'radix-ui';

export function SwitchRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: the Radix switch renders a real button inside.
    <label className="flex items-center justify-between gap-4 text-[15px]">
      {label}
      <Switch.Root
        checked={checked}
        onCheckedChange={onChange}
        className="relative h-7 w-12 shrink-0 rounded-full bg-line-strong transition-colors data-[state=checked]:bg-glow"
      >
        <Switch.Thumb className="block size-5 translate-x-1 rounded-full bg-white transition-transform duration-200 ease-out-soft data-[state=checked]:translate-x-6" />
      </Switch.Root>
    </label>
  );
}
