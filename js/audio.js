/**
 * 音效：按需懒加载（首次点击后解锁），不预载整包
 * 所有文件均来自 CC0 素材包，见 LICENSES.md
 */

const SFX = {
  click: 'assets/audio/interface/click.ogg',
  confirm: 'assets/audio/interface/confirm.ogg',
  error: 'assets/audio/interface/error.ogg',
  drop: 'assets/audio/interface/drop.ogg',
  switch: 'assets/audio/interface/switch.ogg',
  draw: 'assets/audio/rpg/draw.ogg',
  place: 'assets/audio/rpg/place.ogg',
  hit: 'assets/audio/rpg/hit.ogg',
  reaction: 'assets/audio/oga/reaction.wav',
  reactionBig: 'assets/audio/oga/reaction-big.wav',
};

const MUTE_KEY = 'ember-duel:muted';

class AudioManager {
  constructor() {
    this.enabled = true;
    try {
      this.enabled = localStorage.getItem(MUTE_KEY) !== '1';
    } catch {
      this.enabled = true;
    }
    this.cache = new Map();
    this.unlocked = false;
  }

  unlock() {
    if (this.unlocked) return;
    this.unlocked = true;
    // 首次用户手势后预热最常用的几个短音效
    ['click', 'place', 'draw', 'hit', 'reaction'].forEach((name) => this.prefetch(name));
  }

  prefetch(name) {
    if (!this.enabled) return null;
    const src = SFX[name];
    if (!src) return null;
    let audio = this.cache.get(name);
    if (audio) return audio;
    audio = new Audio();
    audio.preload = 'auto';
    audio.src = src;
    this.cache.set(name, audio);
    audio.load?.();
    return audio;
  }

  play(name, { volume = 0.55, rate = 1 } = {}) {
    if (!this.enabled) return;
    const audio = this.prefetch(name);
    if (!audio) return;
    try {
      audio.pause();
      audio.currentTime = 0;
      audio.volume = Math.max(0, Math.min(1, volume));
      audio.playbackRate = rate;
      const promise = audio.play();
      if (promise?.catch) promise.catch(() => {});
    } catch {
      /* 音频不可用时静默 */
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    try {
      localStorage.setItem(MUTE_KEY, this.enabled ? '0' : '1');
    } catch {
      /* ignore */
    }
    if (this.enabled) this.play('click', { volume: 0.5 });
    return this.enabled;
  }
}

export const audio = new AudioManager();
