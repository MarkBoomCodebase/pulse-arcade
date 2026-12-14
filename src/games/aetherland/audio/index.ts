export {
  BASE_BPM,
  FREE_SPINS_BPM,
  EdmAudioEngine,
  edmAudio,
  type AudioEngineState,
  type AudioStateListener,
  type BeatTickListener,
} from './EdmAudioEngine';

export {
  type AudioOverrideSlot,
  type FireworkBurstSize,
  type SfxContext,
  playSpinStartSfx,
  playReelStopSfx,
  playAnticipationRiserSfx,
  playCascadeWinSfx,
  playEncoreLaserStrikeSfx,
  playWinTierFanfareSfx,
  playFreeSpinsTriggerSfx,
  playCoinTickSfx,
  playUiClickSfx,
  playFireworkLaunchSfx,
  playFireworkBurstSfx,
  playPyroFlameJetSfx,
  playEnergyOrbChargeSfx,
} from './sfx';

export {
  type SynthBus,
  createNoiseBuffer,
  createMainstageImpulse,
  midiToFreq,
} from './synthVoices';

export {
  LOBBY_BPM,
  LobbyAudioEngine,
  lobbyAudio,
  type LobbyAudioState,
  type LobbyStateListener,
  type LobbyBeatListener,
} from './LobbyAudioEngine';

export {
  getSilentWavDataUri,
  isAudioContextRunning,
  needsAudioContextResume,
  primeIosAudioSession,
  kickAudioContextSync,
  registerGlobalGestureUnlock,
} from './iosUnlock';
