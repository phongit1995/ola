import { THEME } from './AudioService.constants';
import { AudioClip, AudioSource, Node } from 'cc';
import { Art } from '../../render/Art';
import { GameSession } from '../../core/GameSession';

/** Background music and one-shot effects, gated by the player's settings and the session state. */
export class AudioService {
  private music: AudioSource;
  private effects: AudioSource;
  private requested = new Set<string>();

  constructor(
    host: Node,
    private art: Art,
    private session: GameSession
  ) {
    this.music = host.addComponent(AudioSource);
    this.effects = host.addComponent(AudioSource);
    this.music.loop = true;
    this.music.volume = session.runtime.audio.musicVolume;
    this.effects.volume = session.runtime.audio.effectVolume;
    if (session.settings.sound) this.loadEffects();
  }

  /** Sounds load after the farm opens, and only once the player has them switched on. */
  private load(source: string, ready?: (clip: AudioClip) => void): void {
    if (this.requested.has(source)) return;
    this.requested.add(source);
    void this.art.loadClip(source).then(clip => {
      if (clip && this.music.isValid) ready?.(clip);
    });
  }

  /**
   * Sounds still missing are asked for again only when the player switches them on, not on every tap. The engine never
   * answers for a file it cannot decode, so what counts is the clip, not a reported failure.
   */
  retryMissing(): void {
    for (const source of this.requested) if (!this.art.audio.has(source)) this.requested.delete(source);
  }

  private loadEffects(): void {
    for (const source of Object.keys(this.art.index))
      if (source.endsWith('.wav') && source !== THEME) this.load(source);
  }

  get playing(): boolean {
    return this.music.playing;
  }

  clip(name: string): AudioClip | undefined {
    return this.art.audio.get(`assets/audio/${name}.wav`);
  }

  sfx(name = 'Click 1'): void {
    this.startMusic();
    if (!this.session.settings.sound) return;
    this.loadEffects();
    const clip = this.clip(name);
    if (clip) this.effects.playOneShot(clip, this.session.runtime.audio.effectVolume);
  }

  startMusic(): void {
    const { settings, paused, hidden } = this.session;
    if (!settings.music || paused || hidden || this.music.playing) return;
    if (this.music.clip) this.music.play();
    else
      this.load(THEME, clip => {
        this.music.clip = clip;
        this.startMusic();
      });
  }

  pauseMusic(): void {
    this.music.pause();
  }
  stopMusic(): void {
    this.music.stop();
  }
}
