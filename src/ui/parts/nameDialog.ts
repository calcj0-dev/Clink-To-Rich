// 名前を変える画面（2026-11-30 オーナー決定：名前はタイトル画面で設定。10文字まで、禁止の言葉・URL・@・# は使えない）

import { NAME_MAX } from '../../../shared/ranking';
import { t } from '../../i18n';
import { changeName, playerName } from '../../ranking/client';
import { button, h } from '../dom';

export function openNameDialog(onSaved: (name: string) => void): void {
  const input = h('input', {
    className: 'name-input',
    attrs: { type: 'text', value: playerName(), maxlength: String(NAME_MAX * 2), autocomplete: 'off', enterkeyhint: 'done' },
  });
  const msg = h('p', { className: 'name-msg', text: t('name.hint') });
  const save = button(
    t('name.save'),
    async () => {
      save.disabled = true;
      const err = await changeName(input.value);
      save.disabled = false;
      if (err) {
        msg.textContent = t(`name.${err}`);
        msg.classList.add('bad');
        return;
      }
      dialog.close();
      onSaved(playerName());
    },
    'btn btn-primary',
  );
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') save.click();
  });
  const dialog = h('dialog', { className: 'modal name-dialog' }, [
    h('h2', { className: 'modal-title', text: t('name.heading') }),
    input,
    msg,
    h('div', { className: 'pause-actions' }, [save, button(t('common.close'), () => dialog.close(), 'btn')]),
  ]);
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
  input.select();
}
