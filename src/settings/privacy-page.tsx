import { ShieldCheck, Trash } from '@phosphor-icons/react';
import { useState } from 'react';
import { usePage } from '@/app/use-page';
import { useI18n } from '@/i18n';
import { Button } from '@/ui/button';
import { PRIVACY } from './privacy-messages';
import { SwitchRow } from './settings-menu';
import { useSettings } from './store';

function eraseAll() {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('seeker:') || key === 'favorites') localStorage.removeItem(key);
    }
  } catch {
    // Nothing was ever stored, then.
  }
  // Everything still in memory would be written again.
  location.replace('/');
}

export function PrivacyPage() {
  const { locale } = useI18n();
  const text = PRIVACY[locale];
  usePage({ title: text.title, description: text.intro, path: '/privacy' });
  const { reports, update } = useSettings();
  const [asking, setAsking] = useState(false);

  return (
    <article className="mx-auto max-w-3xl px-5 pt-8 pb-dock sm:px-8">
      <ShieldCheck weight="fill" className="mb-4 text-5xl text-tuned" />
      <h1 className="wide text-[clamp(2.2rem,7vw,4.2rem)] leading-none">{text.title}</h1>
      <p className="mt-6 text-xl leading-relaxed text-pretty">{text.intro}</p>
      <div className="mt-10 divide-y divide-line border-y border-line">
        {text.sections.map((section) => (
          <section
            key={section.title}
            className="grid gap-2 py-6 sm:grid-cols-[13rem_1fr] sm:gap-8"
          >
            <h2 className="font-semibold text-balance">{section.title}</h2>
            <p className="leading-relaxed text-pretty text-muted">{section.text}</p>
          </section>
        ))}
      </div>
      <div className="mt-10 space-y-8">
        <div>
          <SwitchRow
            label={text.reports}
            checked={reports}
            onChange={(value) => update({ reports: value })}
          />
          <p className="mt-2 max-w-prose text-sm text-pretty text-muted">{text.reportsHint}</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <Button
            onClick={() => (asking ? eraseAll() : setAsking(true))}
            onBlur={() => setAsking(false)}
          >
            <Trash weight="bold" /> {asking ? text.sure : text.erase}
          </Button>
          <p className="text-sm text-muted">{text.eraseHint}</p>
        </div>
      </div>
    </article>
  );
}
