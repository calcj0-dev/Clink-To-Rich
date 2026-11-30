// ランキングの画面（2026-11-30 オーナー決定）：全期間／今週、50位まで、自分の順位。タイトル画面と結果画面から開く

import type { Board } from '../../../shared/ranking';
import { t } from '../../i18n';
import type { MessageKey } from '../../i18n/types';
import { yen } from '../../money';
import { fetchBoard, type ApiError } from '../../ranking/client';
import { button, h } from '../dom';

const titleName = (id: string) => (id ? t(`titles.${id}` as MessageKey) : '');

export function openRankingPanel(start: 'all' | 'week' = 'all', onClose?: () => void): void {
  let period = start;
  const tabs = (['all', 'week'] as const).map((p) => h('button', { className: 'seg-btn', text: t(p === 'all' ? 'ranking.all' : 'ranking.week'), attrs: { type: 'button' } }));
  const body = h('div', { className: 'rank-body' });
  const mine = h('p', { className: 'rank-mine' });
  const note = h('p', { className: 'rank-note' });

  const render = (b: Board) => {
    mine.textContent = b.me ? t('ranking.yourRank', { rank: b.me.rank, yen: yen(b.me.total) }) : t('ranking.notRanked');
    note.textContent = period === 'week' ? t('ranking.weekNote') : '';
    if (!b.rows.length) {
      body.replaceChildren(h('p', { className: 'rank-msg', text: t('ranking.empty') }));
      return;
    }
    body.replaceChildren(
      h(
        'ol',
        { className: 'rank-list' },
        b.rows.map((r) =>
          h('li', { className: r.me ? 'rank-row me' : 'rank-row' }, [
            h('span', { className: `rank-no r${Math.min(r.rank, 4)}`, text: String(r.rank) }),
            h('span', { className: 'rank-who' }, [h('span', { className: 'rank-name', text: r.name }), h('span', { className: 'rank-title', text: titleName(r.title) })]),
            h('span', { className: 'rank-total', text: yen(r.total) }),
          ]),
        ),
      ),
    );
  };

  const load = async () => {
    tabs.forEach((b, i) => b.setAttribute('aria-pressed', String((i === 0 ? 'all' : 'week') === period)));
    body.replaceChildren(h('p', { className: 'rank-msg', text: t('ranking.loading') }));
    mine.textContent = '';
    note.textContent = '';
    const asked = period;
    try {
      const b = await fetchBoard(asked);
      if (asked === period) render(b);
    } catch (e) {
      if (asked !== period) return;
      body.replaceChildren(h('p', { className: 'rank-msg', text: t((e as ApiError) === 'not_ready' ? 'ranking.notReady' : 'ranking.error') }));
    }
  };
  tabs.forEach((b, i) =>
    b.addEventListener('click', () => {
      period = i === 0 ? 'all' : 'week';
      void load();
    }),
  );

  const dialog = h('dialog', { className: 'modal rank-panel' }, [
    h('h2', { className: 'modal-title', text: t('ranking.heading') }),
    h('div', { className: 'seg' }, tabs),
    mine,
    body,
    note,
    button(t('common.close'), () => dialog.close(), 'btn'),
  ]);
  dialog.addEventListener('close', () => {
    dialog.remove();
    onClose?.();
  });
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
  document.body.append(dialog);
  dialog.showModal();
  (document.activeElement as HTMLElement | null)?.blur();
  void load();
}
