import Phaser from 'phaser';
import type { ResultSceneData } from '../types';
import { STAGES } from '../data/stages';
import { saveSlot } from '../save/SaveSystem';
import { processVictory } from '../battle/VictoryProcessor';
import { findItemById } from '../battle/ShopSystem';
import { getMusic } from '../audio/MusicManager';
import { MUSIC_KEYS } from '../data/audio';
import { calculateStarRating, STAR_ANIMATION_DELAY_MS } from '../ui/starRating';
import { isDoomsdayExpired } from '../battle/DoomsdayClock';
import { isHardModeWipeout } from '../battle/HardMode';

export class ResultScene extends Phaser.Scene {
  constructor() { super({ key: 'ResultScene' }); }

  create(data: ResultSceneData) {
    const { victory, playerParty, stageIndex, expGained, expPool = 0, recruitedEnemy, gameState, battleStats } = data;
    getMusic(this).playTrack(victory ? MUSIC_KEYS.victory : MUSIC_KEYS.defeat);
    const W = 360, H = 640;

    this.add.rectangle(W / 2, H / 2, W, H, 0x111827);

    const title = victory ? '勝利！' : '敗北...';
    const titleColor = victory ? '#4ade80' : '#ef4444';
    this.add.text(W / 2, 160, title, {
      fontSize: '36px', color: titleColor, fontFamily: 'monospace', fontStyle: 'bold',
    }).setOrigin(0.5);

    const starRating = battleStats
      ? calculateStarRating(victory, battleStats.playerKOCount, battleStats.roundsUsed, battleStats.weaknessHitCount)
      : (victory ? 1 : 0);

    const alliesSurvived = victory && !!battleStats && battleStats.playerKOCount === 0;

    if (victory && starRating > 0) {
      for (let i = 0; i < 3; i++) {
        const filled = i < starRating;
        const star = this.add.text(W / 2 - 30 + i * 30, 190, filled ? '★' : '☆', {
          fontSize: '22px', color: filled ? '#fbbf24' : '#4b5563', fontFamily: 'monospace',
        }).setOrigin(0.5).setAlpha(0);
        this.time.delayedCall(STAR_ANIMATION_DELAY_MS * i, () => {
          if (!this.scene.isActive()) return;
          star.setAlpha(1);
        });
      }
    }

    const stage = STAGES[stageIndex];
    this.add.text(W / 2, 220, stage?.name ?? '', {
      fontSize: '14px', color: '#9ca3af', fontFamily: 'monospace',
    }).setOrigin(0.5);

    if (victory) {
      let updatedGameState = gameState;
      const isFirstClear = !!gameState && !!stage && !gameState.stageProgress.completedStageIds.includes(stage.id);
      if (gameState && stage) {
        updatedGameState = processVictory(gameState, stage, expGained, recruitedEnemy, undefined, starRating, alliesSurvived, playerParty);
        saveSlot(updatedGameState);
      }

      if (updatedGameState && isDoomsdayExpired(updatedGameState)) {
        this.renderDoomsdayEnding();
        return;
      }

      const newExpPool = updatedGameState?.expPool ?? (expPool + expGained);

      this.add.text(W / 2, 270, `獲得 EXP: +${expGained}`, {
        fontSize: '16px', color: '#fde047', fontFamily: 'monospace',
      }).setOrigin(0.5);

      this.add.text(W / 2, 300, `EXP池: ${newExpPool}`, {
        fontSize: '13px', color: '#4ade80', fontFamily: 'monospace',
      }).setOrigin(0.5);

      if (stage?.currencyReward) {
        this.add.text(W / 2, 322, `幣: +${stage.currencyReward}`, {
          fontSize: '13px', color: '#fde047', fontFamily: 'monospace',
        }).setOrigin(0.5);
      }

      let nextY = 346;
      if (isFirstClear && stage?.itemRewards) {
        stage.itemRewards.forEach(reward => {
          const item = findItemById(reward.itemId);
          const name = item?.name ?? reward.itemId;
          this.add.text(W / 2, nextY, `獲得：${name} ×${reward.quantity}`, {
            fontSize: '13px', color: '#fde047', fontFamily: 'monospace',
          }).setOrigin(0.5);
          nextY += 22;
        });
      }

      if (gameState && updatedGameState) {
        // Show announcement for any character newly added to pool (story-join or recruit)
        const newChar = updatedGameState.pool.find(
          c => !gameState.pool.some(p => p.id === c.id)
        );
        if (newChar) {
          const joinedSquad = updatedGameState.squad.some(s => s.id === newChar.id);
          const msg = joinedSquad ? `${newChar.name} 加入了小隊！` : `${newChar.name} 加入了基地！`;
          this.add.text(W / 2, nextY, msg, {
            fontSize: '14px', color: '#a78bfa', fontFamily: 'monospace',
          }).setOrigin(0.5);
          nextY += 22;
        }
      }

      let y = Math.max(374, nextY + 4);
      playerParty.forEach(c => {
        const isPermanentLoss = c.deathStatus === 'permanentLoss';
        const label = isPermanentLoss ? `${c.name}  Lv.${c.level}（Hard Mode：永久失去）` : `${c.name}  Lv.${c.level}`;
        this.add.text(W / 2, y, label, {
          fontSize: '13px', color: isPermanentLoss ? '#ef4444' : '#e5e7eb', fontFamily: 'monospace',
        }).setOrigin(0.5);
        y += 22;
      });

      this.makeButton(W / 2, 530, '整備', 0x7c3aed, () => {
        if (updatedGameState) {
          this.scene.start('BaseScene', updatedGameState);
        } else {
          this.scene.start('PrepScene', { playerParty, stageIndex, expPool: newExpPool });
        }
      });
    } else {
      const isPermanentWipeout = isHardModeWipeout(playerParty);

      this.add.text(W / 2, 300, '隊伍全滅', {
        fontSize: '14px', color: '#6b7280', fontFamily: 'monospace',
      }).setOrigin(0.5);

      if (isPermanentWipeout) {
        this.add.text(W / 2, 326, 'Hard Mode：全員永久失去，此存檔無法繼續', {
          fontSize: '12px', color: '#ef4444', fontFamily: 'monospace',
        }).setOrigin(0.5);
      }

      if (gameState?.stageProgress.inChapterRun) {
        const clearedState = {
          ...gameState,
          stageProgress: { ...gameState.stageProgress, inChapterRun: undefined },
        };
        saveSlot(clearedState);
      }

      if (isPermanentWipeout) {
        this.makeButton(W / 2, 430, '返回標題', 0x374151, () => this.scene.start('TitleScene'));
        return;
      }

      this.makeButton(W / 2, 400, '重試', 0x374151, () => {
        if (data.retryBattle && !gameState?.stageProgress.inChapterRun) {
          this.scene.start('BattleScene', data.retryBattle);
        } else if (gameState) {
          this.scene.start('BaseScene', { ...gameState, stageProgress: { ...gameState.stageProgress, inChapterRun: undefined } });
        } else {
          this.scene.start('BattleScene', { playerParty: [], stageIndex, expPool });
        }
      });
      this.makeButton(W / 2, 460, '世界地圖', 0x374151, () => {
        if (gameState) {
          this.scene.start('WorldMapScene', { gameState });
        } else {
          this.scene.start('BattleScene', { playerParty: [], stageIndex: 0, expPool: 0 });
        }
      });
    }
  }

  private renderDoomsdayEnding() {
    const W = 360;
    this.add.text(W / 2, 300, '然而，廢土的時間已耗盡……', {
      fontSize: '13px', color: '#9ca3af', fontFamily: 'monospace',
    }).setOrigin(0.5);
    this.add.text(W / 2, 336, '世界末日降臨了', {
      fontSize: '20px', color: '#ef4444', fontFamily: 'monospace', fontStyle: 'bold',
    }).setOrigin(0.5);
    this.makeButton(W / 2, 480, '返回標題', 0x374151, () => this.scene.start('TitleScene'));
  }

  private makeButton(x: number, y: number, label: string, color: number, cb: () => void) {
    const bg = this.add.rectangle(x, y, 180, 40, color).setInteractive({ useHandCursor: true });
    this.add.text(x, y, label, { fontSize: '13px', color: '#fff', fontFamily: 'monospace' }).setOrigin(0.5);
    bg.on('pointerdown', cb);
    bg.on('pointerover', () => bg.setAlpha(0.8));
    bg.on('pointerout', () => bg.setAlpha(1));
  }
}
