import { DotsThree } from '@phosphor-icons/react';
import { DropdownMenu } from 'radix-ui';
import { useRef } from 'react';
import { useI18n } from '@/i18n';
import { usePassport } from '@/passport/passport';
import { IconButton } from '@/ui/button';
import { menuItem, menuPanel } from '@/ui/menu';
import { showToast } from '@/ui/toast';
import { MAX_BACKUP_BYTES, merged, readBackup, toBackup } from './backup';
import { useDiary } from './diary';
import { downloadFile, toM3u } from './m3u';
import { useLibrary } from './store';
import { useTapes } from './tapes';

const current = () => ({
  ...useLibrary.getState(),
  songs: useDiary.getState().songs,
  tapes: useTapes.getState().tapes,
  passport: usePassport.getState(),
});

/** Moving to another browser or device without an account: the library travels as a file. */
export function BackupButtons() {
  const i18n = useI18n();
  const { t } = i18n;
  const input = useRef<HTMLInputElement>(null);
  const empty = useLibrary((s) => s.favorites.length === 0);

  const restore = async (file: File | undefined) => {
    if (!file) return;
    const backup = file.size <= MAX_BACKUP_BYTES ? readBackup(await file.text()) : null;
    if (!backup) return showToast(t('backup.invalid'), [], { kind: 'error' });
    const before = useLibrary.getState().favorites.length;
    const { favorites, presets, songs, tapes, passport } = merged(current(), backup);
    useLibrary.setState({ favorites, presets });
    useDiary.setState({ songs });
    useTapes.setState({ tapes });
    usePassport.setState(passport);
    showToast(
      t('backup.restored', { stations: i18n.count('stations', favorites.length - before) }),
      [],
      { kind: 'done' },
    );
  };

  return (
    <>
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        hidden
        aria-label={t('backup.restore')}
        onChange={(event) => {
          void restore(event.target.files?.[0]);
          event.target.value = '';
        }}
      />
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <IconButton label={t('backup.menu')} className="border border-line-strong text-text!">
            <DotsThree weight="bold" />
          </IconButton>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content align="end" sideOffset={8} className={menuPanel}>
            <DropdownMenu.Item
              className={menuItem}
              disabled={empty}
              onSelect={() =>
                downloadFile(
                  toBackup(current(), new Date()),
                  'radio-seeker-backup.json',
                  'application/json',
                )
              }
            >
              {t('backup.save')}
            </DropdownMenu.Item>
            <DropdownMenu.Item className={menuItem} onSelect={() => input.current?.click()}>
              {t('backup.restore')}
            </DropdownMenu.Item>
            <DropdownMenu.Item
              className={menuItem}
              disabled={empty}
              onSelect={() =>
                downloadFile(
                  toM3u(useLibrary.getState().favorites),
                  'radio-seeker.m3u',
                  'audio/x-mpegurl',
                )
              }
            >
              {t('library.export')}
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </>
  );
}
