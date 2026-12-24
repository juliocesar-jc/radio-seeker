import { MagnifyingGlass, MapPin, MusicNotes, Translate, X } from '@phosphor-icons/react';
import clsx from 'clsx';
import { type KeyboardEvent, useEffect, useId, useState } from 'react';
import { catalog } from '@/catalog/client';
import type { Suggestion } from '@/catalog/engine';
import type { Filters } from '@/catalog/filters';
import { useQuery } from '@/catalog/use-catalog';
import { useI18n } from '@/i18n';
import { IconButton } from '@/ui/button';
import { Flag } from '@/ui/flag';
import { claimPendingFocus, focusSearch, SEARCH_INPUT_ID } from './focus';

const TYPING_PAUSE = 120;

function asFilter(suggestion: Suggestion): Partial<Filters> {
  switch (suggestion.type) {
    case 'place':
      return { place: suggestion.slug };
    case 'country':
      return { country: [suggestion.code] };
    case 'genre':
      return { genre: [suggestion.id] };
    case 'lang':
      return { lang: [suggestion.code] };
  }
}

/** Free text plus shortcuts that turn a word into the exact filter it probably means. */
export function SearchBox({
  value,
  onText,
  onPick,
}: {
  value: string;
  onText: (text: string) => void;
  onPick: (filter: Partial<Filters>) => void;
}) {
  const i18n = useI18n();
  const { t } = i18n;
  const [text, setText] = useState(value);
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(-1);
  const listId = useId();

  // The URL can change from outside: back button, cleared filters, picked suggestion.
  useEffect(() => setText(value), [value]);

  useEffect(claimPendingFocus, []);

  useEffect(() => {
    if (text === value) return;
    const timer = setTimeout(() => onText(text), TYPING_PAUSE);
    return () => clearTimeout(timer);
  }, [text, value, onText]);

  const suggestions = useQuery(text.trim(), () => catalog.suggest(text)).data ?? [];
  const showing = open && text.trim().length > 1 && suggestions.length > 0;

  const pick = (suggestion: Suggestion) => {
    setText('');
    setOpen(false);
    setCursor(-1);
    onPick(asFilter(suggestion));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      if (showing) setOpen(false);
      else event.currentTarget.blur();
    } else if (event.key === 'Enter') {
      const chosen = showing ? suggestions[cursor] : undefined;
      if (chosen) pick(chosen);
      else {
        onText(text);
        setOpen(false);
      }
    } else if (showing && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setCursor((c) => ((c + 1 + step + suggestions.length + 1) % (suggestions.length + 1)) - 1);
    }
  };

  const describe = (s: Suggestion) => {
    switch (s.type) {
      case 'place':
        return {
          icon: <MapPin weight="fill" />,
          label: i18n.place(s),
          detail: i18n.country(s.country),
        };
      case 'country':
        return {
          icon: <Flag code={s.code} className="size-5" />,
          label: i18n.country(s.code),
          detail: t('filter.country'),
        };
      case 'genre':
        return {
          icon: <MusicNotes weight="fill" />,
          label: t(`genre.${s.id}`),
          detail: t('filter.genre'),
        };
      case 'lang':
        return {
          icon: <Translate weight="fill" />,
          label: i18n.language(s.code),
          detail: t('filter.lang'),
        };
    }
  };

  return (
    <search className="relative block">
      {/* All of it is the field: what is not a button puts the cursor in the text. */}
      <div
        onPointerDown={(event) => {
          if ((event.target as Element).closest('button,input')) return;
          event.preventDefault();
          focusSearch();
        }}
        className="flex h-16 cursor-text items-center gap-3 rounded-full border border-line bg-surface pr-2.5 pl-6 transition-colors focus-within:border-glow focus-within:shadow-[0_0_0_4px_color-mix(in_oklab,var(--glow)_18%,transparent)]"
      >
        <MagnifyingGlass weight="bold" className="shrink-0 text-xl text-muted" />
        <input
          id={SEARCH_INPUT_ID}
          type="text"
          role="combobox"
          enterKeyHint="search"
          autoComplete="off"
          spellCheck={false}
          aria-label={t('search.label')}
          aria-expanded={showing}
          aria-controls={listId}
          aria-activedescendant={showing && cursor >= 0 ? `${listId}-${cursor}` : undefined}
          placeholder={t('search.placeholder')}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setCursor(-1);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
          className="h-full min-w-0 flex-1 bg-transparent text-lg outline-none placeholder:text-faint"
        />
        {text && (
          <IconButton
            label={t('search.clear')}
            onClick={() => {
              setText('');
              onText('');
              focusSearch();
            }}
          >
            <X weight="bold" />
          </IconButton>
        )}
      </div>
      {showing && (
        <div
          id={listId}
          role="listbox"
          aria-label={t('search.suggestions')}
          className="absolute inset-x-0 top-full z-30 mt-2 rounded-3xl border border-line bg-surface p-2"
        >
          {suggestions.map((suggestion, i) => {
            const { icon, label, detail } = describe(suggestion);
            return (
              <div
                key={`${suggestion.type}-${label}-${detail}`}
                id={`${listId}-${i}`}
                role="option"
                tabIndex={-1}
                aria-selected={i === cursor}
                // Before blur closes the list.
                onPointerDown={(event) => {
                  event.preventDefault();
                  pick(suggestion);
                }}
                className={clsx(
                  'flex h-12 cursor-pointer items-center gap-3 rounded-2xl px-3 hover:bg-line',
                  i === cursor && 'bg-line',
                )}
              >
                <span className="grid size-6 place-items-center text-lg text-tuned">{icon}</span>
                <span className="min-w-0 flex-1 truncate">
                  <span className="font-semibold">{label}</span>{' '}
                  <span className="text-sm text-muted">{detail}</span>
                </span>
                <span className="narrow text-sm text-faint">{i18n.number(suggestion.count)}</span>
              </div>
            );
          })}
        </div>
      )}
    </search>
  );
}
