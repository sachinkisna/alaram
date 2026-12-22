export interface AVPlaybackStatus {
  isLoaded: boolean;
  isPlaying?: boolean;
  isLooping?: boolean;
  volume?: number;
}

export class SoundClass {
  private audio: HTMLAudioElement | null = null;
  private _isLooping = false;
  private _volume = 1;

  static async createAsync(
    source: { uri: string } | number,
    initialStatus: { shouldPlay?: boolean; isLooping?: boolean; volume?: number } = {}
  ): Promise<{ sound: SoundClass; status: AVPlaybackStatus }> {
    const sound = new SoundClass();
    const uri = typeof source === 'object' && 'uri' in source ? source.uri : '';

    if (typeof window !== 'undefined' && uri) {
      const audio = new window.Audio(uri);
      audio.loop = Boolean(initialStatus.isLooping);
      audio.volume = Math.max(0, Math.min(1, initialStatus.volume ?? 1));
      audio.preload = 'auto';
      sound.audio = audio;
      sound._isLooping = audio.loop;
      sound._volume = audio.volume;

      if (initialStatus.shouldPlay) {
        try {
          await audio.play();
        } catch {
          // Browser autoplay may require gesture; callers handle gracefully
        }
      }
    }

    return {
      sound,
      status: {
        isLoaded: true,
        isPlaying: Boolean(initialStatus.shouldPlay),
        isLooping: sound._isLooping,
        volume: sound._volume,
      },
    };
  }

  async playAsync(): Promise<AVPlaybackStatus> {
    if (this.audio) {
      try {
        await this.audio.play();
      } catch {
        // Autoplay fallback
      }
    }
    return { isLoaded: true, isPlaying: true, isLooping: this._isLooping, volume: this._volume };
  }

  async pauseAsync(): Promise<AVPlaybackStatus> {
    this.audio?.pause();
    return { isLoaded: true, isPlaying: false, isLooping: this._isLooping, volume: this._volume };
  }

  async stopAsync(): Promise<AVPlaybackStatus> {
    if (this.audio) {
      this.audio.pause();
      this.audio.currentTime = 0;
    }
    return { isLoaded: true, isPlaying: false, isLooping: this._isLooping, volume: this._volume };
  }

  async setVolumeAsync(volume: number): Promise<AVPlaybackStatus> {
    this._volume = Math.max(0, Math.min(1, volume));
    if (this.audio) {
      this.audio.volume = this._volume;
    }
    return { isLoaded: true, isPlaying: !this.audio?.paused, isLooping: this._isLooping, volume: this._volume };
  }

  async setIsLoopingAsync(isLooping: boolean): Promise<AVPlaybackStatus> {
    this._isLooping = isLooping;
    if (this.audio) {
      this.audio.loop = isLooping;
    }
    return { isLoaded: true, isPlaying: !this.audio?.paused, isLooping, volume: this._volume };
  }

  async unloadAsync(): Promise<AVPlaybackStatus> {
    if (this.audio) {
      this.audio.pause();
      this.audio.src = '';
      this.audio = null;
    }
    return { isLoaded: false };
  }
}

export const InterruptionModeIOS = {
  MixWithOthers: 0,
  DoNotMix: 1,
  DuckOthers: 2,
};

export const InterruptionModeAndroid = {
  DoNotMix: 1,
  DuckOthers: 2,
};

export namespace Audio {
  export type Sound = InstanceType<typeof SoundClass>;
}

export { SoundClass as Sound };

export const Audio = {
  Sound: SoundClass,
  InterruptionModeIOS,
  InterruptionModeAndroid,
  async setAudioModeAsync(_mode: Record<string, any>): Promise<void> {
    // Web Audio playback requires no native session config
  },
};
