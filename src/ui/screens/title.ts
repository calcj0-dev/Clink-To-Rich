// S1 タイトル（設計書 2章）：名前、一言、はじめる、右上にバージョン、遊び方、ランキング、ベスト、ランキングの名前、
// 免責、まとめサイトへのリンク、クレジット、プライバシー

import { config } from '../../data';
import { t } from '../../i18n';
import { yen } from '../../money';
import { playerName } from '../../ranking/client';
import { load } from '../../storage';
import { APP_VERSION } from '../../version';
import type { ScreenFactory } from '../app';
import { button, externalLink, h, linkButton } from '../dom';
import { openHow, openPrivacy } from '../modals';
import { openNameDialog } from '../parts/nameDialog';
import { openRankingPanel } from '../parts/rankingPanel';
import { soundButton } from '../parts/soundButton';
import { titleArt } from '../parts/titleArt';
import { coinRain } from '../parts/coinRain';

export const titleScreen: ScreenFactory = (app) => {
  const best = Number(load('best', '0'));
  const sound = soundButton();
  const rain = coinRain();
  // ロゴ：最初の1文字（億）を金色で大きく、残りをコーラルで。下に英語名（2026-12-06）
  const name = t('meta.name');
  const chars = [...name];
  // ランキングの名前（2026-11-30 オーナー決定：タイトル画面で設定。最初はランダム、変えられる）
  const nameText = h('span', { className: 'player-name', text: t('name.label', { name: playerName() }) });
  const el = h('section', { className: 'screen screen-title' }, [
    h('div', { className: 'top-bar' }, [h('span', { className: 'version', text: t('title.version', { version: APP_VERSION }) }), sound.el]),
    rain.el,
    h('h1', { className: 'title logo', attrs: { 'aria-label': name } }, [
      h('span', { className: 'logo-big', text: chars[0] ?? '' }),
      h('span', { className: 'logo-rest', text: chars.slice(1).join('') }),
    ]),
    h('p', { className: 'logo-en', text: t('meta.nameEn').toUpperCase() }),
    h('p', { className: 'tagline', text: t('meta.tagline') }),
    titleArt(),
    button(t('title.start'), () => app.go('play'), 'btn btn-primary btn-start'),
    h('div', { className: 'title-links' }, [linkButton(t('title.how'), openHow), linkButton(t('ranking.button'), () => openRankingPanel())]),
    best > 0 ? h('p', { className: 'best', text: t('title.best', { total: yen(best) }) }) : null,
    h('p', { className: 'name-row' }, [
      nameText,
      button(t('name.change'), () => openNameDialog((n) => (nameText.textContent = t('name.label', { name: n }))), 'btn btn-small'),
    ]),
    h('div', { className: 'title-foot' }, [
      h('p', { className: 'disclaimer', text: t('title.disclaimer') }),
      h('p', {}, [externalLink(t('title.portal'), config.links.portal)]),
      h('p', {}, [externalLink(t('title.credit'), config.links.follow)]),
      h('p', {}, [linkButton(t('privacy.title'), openPrivacy)]),
    ]),
  ]);
  // 開発用：?mockrank=1 でランキングを開く
  if (import.meta.env.DEV && new URLSearchParams(location.search).has('mockrank')) queueMicrotask(() => openRankingPanel());
  return {
    el,
    unmount() {
      sound.dispose();
      rain.dispose();
    },
  };
};
