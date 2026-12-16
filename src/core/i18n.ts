import { LIVE_GAMES, UPCOMING_GAMES } from './catalog';
import type { Locale } from './contracts';

const en = {
  brand: {
    platform: 'PULSE ARCADE',
    flagship: 'AETHERLAND: MAIN STAGE',
    demoMode: 'DEMO CREDITS',
    standaloneTag: 'STANDALONE CABINET',
  },
  cueBar: {
    bpmLabel: 'BPM',
    walletLabel: 'VIRTUAL WALLET',
    topUp: '+5,000 DEMO',
    topUpShort: '+TOP UP',
    history: 'HISTORY',
    audio: 'AUDIO',
    localeToggle: 'TH',
    backToHub: 'ARCADE HUB',
    director: 'DIRECTOR',
    operatorSpecs: 'OPERATOR SPECS',
  },
  audio: {
    title: 'STAGE AUDIO MIX',
    bgm: 'EDM BGM',
    sfx: 'SLOT SFX',
    muteAll: 'MUTE ALL',
    unmuteAll: 'UNMUTE',
    beatClockLive: 'BEAT CLOCK LOCKED',
    beatClockIdle: 'TAP TO ACTIVATE AUDIO',
    bpmBase: '128 BPM MAIN STAGE',
    bpmOverdrive: '138 BPM FESTIVAL DROP',
  },
  hub: {
    launchMainStage: 'LAUNCH MAIN STAGE',
    operatorSpecsCta: 'OPERATOR RGS SPECS',
    interactivePreviewBadge: 'LIVE 3D PREVIEW',
    enterFullStage: 'ENTER FULL STAGE',
    quickSpinHint: 'Spin directly or expand to full Cabinet Stage',
    telemetryRtp: 'DEMO TARGET RTP',
    telemetryMaxDrop: 'MAX DROP MULT',
    telemetryRigs: '3D RIGS SYNCED',
    telemetryTempo: 'BEAT CLOCK',
    catalogSectionTitle: 'PLATFORM GAME MODULES',
    catalogSectionSub:
      'Shared GameModule architecture hosting live playable modules and upcoming white-label releases.',
    shelfCountLabel: `${LIVE_GAMES.length} LIVE / ${String(UPCOMING_GAMES.length).padStart(2, '0')} UPCOMING`,
    lobbyTitle: 'ARCADE GAME HALL',
    filterAll: 'ALL GAMES',
    filterLive: 'PLAYABLE NOW',
    filterWebgl: 'WEBGL 3D',
    filterSoon: 'COMING SOON',
    lobbyBgmOn: 'LOBBY BGM',
    tapForBgm: 'TAP FOR MUSIC',
    tapAnywhereBgm: 'Tap anywhere for 124 BPM Lobby BGM',
    statusLive: 'PLAYABLE NOW',
    statusLiveShort: 'LIVE',
    statusSoonShort: 'SOON',
    previewAction: 'PREVIEW',
    liveModuleBadge: 'LIVE MODULE',
    playNow: 'PLAY NOW',
    statusComingSoon: 'COMING SOON',
    inspectModule: 'VIEW MODULE SPECS',
    sortPriority: 'TOP HITS',
    sortRtp: 'HIGH RTP',
    priorityManage: 'PRIORITY',
    priorityDone: 'DONE',
    priorityReset: 'RESET',
    priorityPinTop: 'TOP #1',
    priorityMoveLeft: 'Move earlier',
    priorityMoveRight: 'Move later',
    priorityHotBadge: 'HOT',
    priorityBannerHint: 'Rank your top-hit games — saved automatically',
    specsAction: 'SPECS',
    demoNotice:
      'Interactive white-label demonstration using local Virtual Wallet demo credits. No real-money wagering; connect an Operator Remote Game Server (RGS) for regulated production deployments.',
  },
  previewModal: {
    lockedBadge: 'COMING SOON — ROADMAP MODULE',
    specsHeading: 'MODULE SPECIFICATIONS',
    featuresHeading: 'PLANNED MECHANICS',
    rtp: 'Target RTP',
    volatility: 'Volatility',
    grid: 'Reel Grid',
    paylines: 'Pay Structure',
    maxMult: 'Max Multiplier',
    tempo: 'Beat Tempo',
    lockedNote:
      'This Game Module is a catalog architecture preview demonstrating multi-game expansion inside PULSE ARCADE. Launch AETHERLAND: MAIN STAGE to experience the live playable 3D engine.',
    playFlagshipCta: 'PLAY AETHERLAND: MAIN STAGE',
    close: 'CLOSE',
  },
  operatorModal: {
    title: 'OPERATOR & WHITE-LABEL ARCHITECTURE',
    subtitle:
      'Built for commercial licensing, rapid rebranding, and clean Remote Game Server (RGS) integration.',
    close: 'CLOSE',
    standaloneRouteTitle: 'Direct Single-Game Route',
    standaloneRouteDesc:
      'Embed AETHERLAND: MAIN STAGE directly inside an Operator lobby or iframe via /play/aetherland without loading the full Arcade Hub storefront.',
    openStandaloneCta: 'OPEN /play/aetherland',
    pillars: [
      {
        title: 'Async RGS & Wallet Adapters',
        body: 'All spin resolution runs behind OutcomeProvider.resolveSpin() and all balance mutations pass through WalletProvider (debit / credit / getBalance / getHistory). Swap the client demo engine for a certified server API without touching UI or 3D code.',
      },
      {
        title: '60fps Decoupled 3D & Audio Engine',
        body: 'Three.js mainstage rendering, articulated Festival Characters (DJ AETHER, LYRA, BASS-BOT), and the procedural Web Audio Beat Clock execute outside React render cycles, with optional GLTF model and audio buffer override hooks.',
      },
      {
        title: 'Modular GameModule Shell',
        body: 'PULSE ARCADE mounts every title via a standardized GameModule contract. Adding new slots requires registering a catalog entry and module component while inheriting shared Virtual Wallet, i18n, and audio controls.',
      },
      {
        title: '100% Original Commercial IP',
        body: 'All geometry, SVG symbol art, character rigs, and synthesized EDM tracks are authored in-repo with zero third-party trademark dependencies or fabricated certification claims.',
      },
    ],
    contractTitle: 'INTEGRATION CONTRACT SNAPSHOT',
    honestNote:
      'Note: Client-side math in this showcase targets ~96.7% simulated RTP for evaluation only. Regulatory certification and authoritative RNG must be supplied by the integrating Operator RGS in production.',
  },
  history: {
    title: 'SPIN HISTORY',
    subtitle: 'Latest 50 rounds persisted in Virtual Wallet',
    empty: 'No spins recorded yet. Place your first spin on the Main Stage.',
    colTime: 'TIME',
    colBet: 'BET',
    colMult: 'MAX MULT',
    colWin: 'WIN',
    colTier: 'TIER',
    freeSpinsTag: 'FS',
    topUpCta: 'TOP UP +5,000',
    close: 'CLOSE',
  },
  cabinet: {
    freeSpinsBanner: 'FESTIVAL DROP FREE SPINS',
    spinsLeft: 'SPINS LEFT',
    bonusTotalWin: 'BONUS WIN',
    dropMultiplier: 'DROP MULTIPLIER',
    hypeMeter: 'HYPE METER',
    encoreReady: 'ENCORE LASER STRIKE!',
    encoreActive: 'ENCORE WILDS DEPLOYED',
    anticipation: 'SCATTER DROP INCOMING',
    balance: 'BALANCE',
    bet: 'BET',
    win: 'WIN',
    spin: 'SPIN',
    stop: 'STOP',
    freeSpinAction: 'FREE SPIN',
    turbo: 'TURBO',
    auto: 'AUTO',
    autoStop: 'STOP AUTO',
    autoSelectTitle: 'AUTO SPIN ROUNDS',
    vipStagePass: 'VIP PASS',
    vipStagePassTitle: 'VIP STAGE PASS',
    vipStagePassDesc: 'Immediate entry into 10 Festival Drop Free Spins (138 BPM Midnight Mode with x2–x20 Drop Multipliers).',
    vipStagePassCost: 'PASS COST (75× BET)',
    vipConfirm: 'ACTIVATE VIP PASS',
    cancel: 'CANCEL',
    paytable: 'INFO',
    insufficientFunds: 'Insufficient demo credits. Tap +5,000 Demo Top Up to refill.',
    retriggerToast: 'RETRIGGER! +10 FREE SPINS',
    freeSpinsTriggerToast: '10 FESTIVAL DROP FREE SPINS!',
    cascadeLabel: 'CASCADE',
    lineWinLabel: 'LINE',
    performers: {
      djAether: 'DJ AETHER',
      lyra: 'LYRA',
      bassBot: 'BASS-BOT',
    },
  },
  winTiers: {
    NONE: '',
    COMBO: 'COMBO WIN',
    BIG: 'BIG WIN',
    MEGA: 'MEGA WIN',
    EUPHORIA: 'EUPHORIA JACKPOT',
    tapToSkip: 'TAP ANYWHERE TO SKIP',
    tapToContinue: 'TAP TO CONTINUE',
    freeSpinsIntroTitle: 'FESTIVAL DROP FREE SPINS',
    freeSpinsIntroSub: '10 Free Spins Awarded • Midnight Laser Mode • 138 BPM • x2–x20 Drop Multipliers',
    freeSpinsOutroTitle: 'FESTIVAL DROP COMPLETE',
    freeSpinsOutroSub: 'Total Bonus Stage Payout',
    collectCta: 'COLLECT & CONTINUE',
  },
  paytable: {
    title: 'PAYTABLE & GAME RULES',
    subtitle: 'AETHERLAND: MAIN STAGE • 5×3 • 25 Energy Beams • ~96.7% Demo Target RTP',
    close: 'CLOSE',
    tabSymbols: 'SYMBOLS',
    tabFeatures: 'FEATURES',
    tabPaylines: '25 ENERGY BEAMS',
    wildRole: 'Substitutes for all symbols except Scatter. Pure Wild lines pay top award.',
    scatterRole: 'Lands anywhere on the 5×3 grid. 3 or more award 10 Festival Drop Free Spins (retriggerable).',
    payoutUnitNote: 'Payouts scale dynamically with your selected Total Bet across 25 active Energy Beams.',
    symbols: {
      WILD: { name: 'Luminous Butterfly', tag: 'WILD' },
      SCATTER: { name: 'Golden Mainstage Vinyl', tag: 'SCATTER' },
      CROWN: { name: 'Aether Crown', tag: 'HIGH' },
      OWL: { name: 'Clockwork Owl', tag: 'HIGH' },
      SYNTH: { name: 'Mainstage Synth', tag: 'MID' },
      PRISM: { name: 'Crystal Prism', tag: 'MID' },
      A: { name: 'Ace Truss', tag: 'LOW' },
      K: { name: 'King Truss', tag: 'LOW' },
      Q: { name: 'Queen Truss', tag: 'LOW' },
      J: { name: 'Jack Truss', tag: 'LOW' },
    },
    features: {
      cascadeTitle: 'Cascading Tumble & Drop Multiplier',
      cascadeDesc:
        'Winning symbols along active Energy Beams shatter after paying, allowing symbols above to drop into vacated slots. Each consecutive cascade escalates the Drop Multiplier: x1 → x2 → x3 → x5 → x10 in base play, and x2 → x4 → x6 → x10 → x20 in Free Spins.',
      hypeTitle: 'Hype Meter & Encore Laser Strike',
      hypeDesc:
        'Every Cascading Tumble charges the Hype Meter by +25%. Reaching 100% triggers Encore Laser Strike, sweeping the reels with lasers to convert 2–4 random non-Scatter positions into Luminous Butterfly Wilds.',
      freeSpinsTitle: 'Festival Drop Free Spins (138 BPM)',
      freeSpinsDesc:
        'Land 3+ Golden Mainstage Vinyl Scatters to launch 10 Free Spins. The 3D stage shifts into Midnight Laser Mode at 138 BPM with doubled Drop Multipliers (x2–x20). Landing 3+ Scatters during the bonus retriggers additional Free Spins.',
      vipTitle: 'VIP Stage Pass (75× Bet)',
      vipDesc:
        'Purchase direct entry into Festival Drop Free Spins at 75× your current Total Bet. Guarantees 3+ Scatters on the triggering spin.',
      tiersTitle: 'Win Tier Thresholds',
      tiersDesc:
        'Combo Win (< 5× bet) • Big Win (≥ 5× bet) • Mega Win (≥ 15× bet) • Euphoria Jackpot (≥ 35× bet).',
    },
  },
  director: {
    title: 'SALES DIRECTOR PANEL',
    subtitle: 'Queue deterministic showcase outcomes for live commercial pitches.',
    shortcutHint: 'Shortcut: Shift + D',
    queuedLabel: 'QUEUED FOR NEXT SPIN',
    noneQueued: 'Live RNG Active (Normal)',
    clearQueue: 'CLEAR',
    resetWallet: 'RESET WALLET TO 10,000.00',
    topUpWallet: 'ADD +5,000.00 DEMO',
    close: 'CLOSE',
    triggers: {
      NORMAL: { label: 'Normal RNG', desc: 'Standard calibrated ~96.7% RTP spin' },
      COMBO_CASCADE: { label: 'Combo Cascade', desc: 'Guaranteed multi-step tumble chain' },
      BIG_WIN: { label: 'Big Win (5×–12×)', desc: 'Triggers Big Win dance & coin shower' },
      MEGA_WIN: { label: 'Mega Win (15×–30×)', desc: 'EDM drop riser, fireworks & coin fountain' },
      EUPHORIA_JACKPOT: {
        label: 'Euphoria Jackpot (35×+)',
        desc: 'Full mainstage anthem, 3D orbit & pyro finale',
      },
      FREE_SPINS: {
        label: 'Festival Drop Free Spins',
        desc: '3+ Scatters launching 138 BPM Midnight Mode',
      },
      HYPE_FEVER: {
        label: 'Hype Fever / Encore Strike',
        desc: 'Fills Hype Meter & fires 2–4 Encore Wilds',
      },
    },
  },
  santa: {
    title: 'SANTA COUNTDOWN 2027',
    subtitle: 'Interactive 3D · Holiday Special',
    liveBadge: 'LIVE MODULE',
    playNow: 'PLAY NOW',
    openNewTab: 'OPEN IN NEW TAB',
    fullscreen: 'FULLSCREEN',
    exitFullscreen: 'EXIT FULLSCREEN',
    loadingTitle: 'Connecting to SANTA COUNTDOWN 2027',
    loadingSub: 'Preparing interactive 3D holiday stage...',
    fallbackPrompt: 'Having trouble loading inside frame?',
    fallbackAction: 'Open Santa Countdown 2027 directly',
    iframeTitle: 'SANTA COUNTDOWN 2027 — Interactive 3D Holiday Stage',
  },
  drift: {
    title: 'NEON DRIFT TURBO',
    subtitle: 'Midnight Hyper-Drift 3D 5×4 Slot',
    gearLabels: ['1ST', '2ND', '3RD', '4TH', '5TH', '6TH', 'NITRO'],
    gear: 'GEAR',
    gearLocked: 'GEAR LOCKED · x50 MAX',
    nitroGauge: 'NITRO GAUGE',
    slipstreamWild: 'SLIPSTREAM WILD',
    slipstreamBanner: 'SLIPSTREAM NOS OVERBOOST!',
    tandemSync: 'TANDEM SYNC',
    tandemSyncActive: 'TANDEM REELS LOCKED',
    apexFreeSpins: 'APEX FREE SPINS',
    apexFreeSpinsBanner: 'APEX CHECKPOINT FREE SPINS',
    nitroPass: 'NITRO PASS',
    nitroPassTitle: 'NITRO PASS (80×)',
    nitroPassDesc:
      'Immediate launch into 10 Apex Checkpoint Free Spins in the 144 BPM Hyper-Tunnel with persistent Gear Multipliers climbing up to x50 NITRO.',
    nitroPassCost: 'PASS COST (80× BET)',
    nitroPassConfirm: 'IGNITE NITRO PASS',
    rpm: 'RPM',
    kmh: 'KM/H',
    driftAction: 'DRIFT',
    anticipation: 'APEX CHECKPOINT INCOMING',
    retriggerToast: 'CHECKPOINT RETRIGGER! +10 FREE SPINS',
    freeSpinsTriggerToast: '10 APEX CHECKPOINT FREE SPINS!',
    cars: {
      apexZero: 'APEX-ZERO',
      phantomGt: 'PHANTOM-GT',
    },
    winTiers: {
      NONE: '',
      DRIFT_COMBO: 'DRIFT COMBO',
      TURBO_WIN: 'TURBO WIN',
      SUPER_DRIFT: 'SUPER DRIFT',
      APEX_OVERDRIVE: 'APEX OVERDRIVE',
      freeSpinsIntroTitle: 'APEX CHECKPOINT FREE SPINS',
      freeSpinsIntroSub:
        '10 Free Spins Awarded • 144 BPM Hyper-Tunnel • Persistent Gear Multipliers up to x50 NITRO',
      freeSpinsOutroTitle: 'APEX RUN COMPLETE',
      freeSpinsOutroSub: 'Total Hyper-Tunnel Bonus Payout',
    },
    director: {
      title: 'RACE CONTROL — SALES DIRECTOR',
      subtitle: 'Queue deterministic drift outcomes or ignite an instant nitro showcase.',
      launchShow: 'LAUNCH DRIFT DONUT & NITRO SHOW',
      triggers: {
        NORMAL: { label: 'Normal RNG', desc: 'Standard calibrated ~96.5% RTP drift run' },
        TANDEM_SYNC: {
          label: 'Tandem Reel Sync',
          desc: 'Locks adjacent reels door-to-door with PHANTOM-GT',
        },
        SLIPSTREAM_WILD: {
          label: 'Slipstream Expanding Wild',
          desc: 'Blasts full-column NOS Wild flame pillar + cascade',
        },
        TURBO_WIN: {
          label: 'Turbo Win (5×–14×)',
          desc: 'High-speed drift win with tire smoke & sparks',
        },
        SUPER_DRIFT: {
          label: 'Super Drift (15×–34×)',
          desc: 'Anti-lag backfires, coin shower & sky fireworks',
        },
        APEX_OVERDRIVE: {
          label: 'Apex Overdrive (35×+)',
          desc: 'Full 360° tandem donut, max gear & nitro finale',
        },
        APEX_FREE_SPINS: {
          label: 'Apex Free Spins',
          desc: '3+ Apex Scatters launching 144 BPM Hyper-Tunnel',
        },
      },
    },
    paytable: {
      title: 'DRIFT TELEMETRY & PAYTABLE',
      subtitle: 'NEON DRIFT TURBO • 5×4 • 40 Drift Beams • ~96.5% Demo Target RTP',
      tabSymbols: 'SYMBOLS',
      tabFeatures: 'DRIFT MECHANICS',
      tabPaylines: '40 DRIFT BEAMS',
      wildRole:
        'Substitutes for all symbols except Apex Scatter. Expands vertically across all 4 rows on reels 2–4 during a win or when Nitro reaches 100%.',
      scatterRole:
        'Lands anywhere on the 5×4 grid. 3 or more trigger 10 Apex Checkpoint Free Spins with persistent Gear Multipliers up to x50 NITRO.',
      payoutUnitNote:
        'Payouts scale dynamically with your selected Total Bet across 40 active Drift Beams.',
      symbols: {
        NOS: { name: 'NOS Overdrive Wild', tag: 'WILD' },
        APEX: { name: 'Apex Gate Scatter', tag: 'SCATTER' },
        TURBO: { name: 'Twin Turbo', tag: 'HIGH' },
        RIM: { name: 'Forged Drift Rim', tag: 'HIGH' },
        ENGINE: { name: 'V12 Supercharger', tag: 'MID' },
        HELMET: { name: 'Cyber Drift Helmet', tag: 'MID' },
        GT: { name: 'Carbon Wing GT', tag: 'LOW' },
        RS: { name: '6-Speed Shifter RS', tag: 'LOW' },
        V8: { name: 'Forged Piston V8', tag: 'LOW' },
        S1: { name: 'Iridium Spark S1', tag: 'LOW' },
      },
      features: {
        gearTitle: 'Gear-Shift Cascades & x50 NITRO Ladder',
        gearDesc:
          'Every winning cascade shifts the gearbox upward: 1ST (x1) → 2ND (x2) → 3RD (x4) → 4TH (x8) → 5TH (x15) → 6TH (x25) → NITRO (x50 in Free Spins). Base play resets to 1ST each spin; Apex Free Spins lock your gear persistently across all bonus spins.',
        tandemTitle: 'Tandem Reel Sync',
        tandemDesc:
          'PHANTOM-GT pulls alongside APEX-ZERO to lock two adjacent reels so both columns land identical stacked symbols for explosive multi-line drift payouts.',
        slipstreamTitle: 'Slipstream Expanding NOS Wild & Nitro Gauge',
        slipstreamDesc:
          'Each cascade charges the Nitro Gauge by +25%. Landing NOS on reels 2–4 in a win—or filling Nitro to 100%—ignites a vertical NOS pillar converting the entire column into Wilds.',
        freeSpinsTitle: 'Apex Checkpoint Free Spins (144 BPM Hyper-Tunnel)',
        freeSpinsDesc:
          'Land 3+ Apex Gate Scatters to launch 10 Free Spins at 144 BPM inside the Neon Hyper-Tunnel with persistent Gear Multipliers up to x50 NITRO and retriggerable checkpoints.',
        nitroPassTitle: 'Nitro Pass (80× Bet)',
        nitroPassDesc:
          'Purchase instant entry into 10 Apex Checkpoint Free Spins at 80× your current Total Bet, guaranteeing 3+ Apex Scatters on launch.',
        tiersTitle: 'Drift Win Tiers',
        tiersDesc:
          'Drift Combo (< 5× bet) • Turbo Win (≥ 5× bet) • Super Drift (≥ 15× bet) • Apex Overdrive (≥ 35× bet).',
      },
    },
  },
  dragon: {
    title: 'DRAGON BASS TEMPLE',
    shortTitle: 'DRAGON BASS',
    subtitle: 'PixiJS v8 GPU Celestial Dragon 5×3 Slot',
    engineBadge: 'PIXIJS v8 GPU',
    engineBadgeShort: 'PIXIJS v8',
    dragonRage: 'DRAGON RAGE',
    dragonBreathReady: 'DRAGON BREATH WILDS!',
    dragonBreathActive: 'DRAGON BREATH DEPLOYED',
    dragonPass: 'DRAGON PASS',
    dragonPassTitle: 'DRAGON PASS (75×)',
    dragonPassDesc:
      'Immediate admission into 10 Temple Free Spins at 140 BPM Overdrive with doubled x2–x20 Dragon Multipliers.',
    dragonPassCost: 'PASS COST (75× BET)',
    dragonPassConfirm: 'ACTIVATE DRAGON PASS',
    templeFreeSpins: 'TEMPLE FREE SPINS',
    freeSpinsBanner: 'DRAGON TEMPLE FREE SPINS',
    anticipation: 'TEMPLE GONG INCOMING',
    retriggerToast: 'GONG RETRIGGER! +10 FREE SPINS',
    freeSpinsTriggerToast: '10 DRAGON TEMPLE FREE SPINS!',
    launchShow: 'LAUNCH DRAGON BREATH & PYRO SHOW',
    winTiers: {
      NONE: '',
      COMBO: 'DRAGON COMBO',
      BIG: 'IMPERIAL WIN',
      MEGA: 'CELESTIAL MEGA',
      EUPHORIA: 'DRAGON OVERDRIVE',
      freeSpinsIntroTitle: 'DRAGON TEMPLE FREE SPINS',
      freeSpinsIntroSub:
        '10 Free Spins Awarded • 140 BPM Temple Overdrive • x2–x20 Dragon Multipliers',
      freeSpinsOutroTitle: 'TEMPLE BONUS COMPLETE',
      freeSpinsOutroSub: 'Total Imperial Dragon Payout',
    },
    director: {
      title: 'TEMPLE SANCTUM — SALES DIRECTOR',
      subtitle:
        'Queue deterministic Dragon Bass outcomes or trigger an instant breath & shockwave showcase.',
      launchShow: 'LAUNCH DRAGON BREATH & PYRO SHOW',
      triggers: {
        NORMAL: { label: 'Normal RNG', desc: 'Standard calibrated ~96.7% RTP temple spin' },
        COMBO_CASCADE: {
          label: 'Dragon Combo Cascade',
          desc: 'Guaranteed multi-step GPU lightning cascade chain',
        },
        BIG_WIN: {
          label: 'Imperial Win (5×–12×)',
          desc: 'Dragon lunge, shockwave ripple & gold coin burst',
        },
        MEGA_WIN: {
          label: 'Celestial Mega (15×–30×)',
          desc: 'Imperial gong drop, fire breath & temple fireworks',
        },
        EUPHORIA_JACKPOT: {
          label: 'Dragon Overdrive (35×+)',
          desc: 'Full celestial roar, GLSL shockwave & pyro finale',
        },
        FREE_SPINS: {
          label: 'Temple Free Spins',
          desc: '3+ Temple Bass Gongs launching 140 BPM Overdrive',
        },
        HYPE_FEVER: {
          label: 'Dragon Breath Wilds',
          desc: 'Charges Dragon Rage & breathes 2–4 Dragon Wilds',
        },
      },
    },
    paytable: {
      title: 'DRAGON BASS PAYTABLE & RULES',
      subtitle:
        'DRAGON BASS TEMPLE • PixiJS v8 GPU • 5×3 • 25 Dragon Lines • ~96.7% Demo Target RTP',
      tabSymbols: 'JEWEL SYMBOLS',
      tabFeatures: 'DRAGON FEATURES',
      tabPaylines: '25 DRAGON LINES',
      wildRole:
        'Substitutes for all symbols except Temple Bass Gong Scatter. Pure Celestial Dragon Wild lines pay top award.',
      scatterRole:
        'Lands anywhere on the 5×3 grid. 3 or more ring the Temple Bass Gong to award 10 Temple Free Spins (retriggerable).',
      payoutUnitNote:
        'Payouts scale dynamically with your selected Total Bet across 25 active Dragon Lines.',
      symbols: {
        WILD: { name: 'Celestial Dragon Wild', tag: 'WILD' },
        SCATTER: { name: 'Temple Bass Gong', tag: 'SCATTER' },
        CROWN: { name: 'Imperial Dragon Crown', tag: 'HIGH' },
        OWL: { name: 'Taiko War Drum', tag: 'HIGH' },
        SYNTH: { name: 'Celestial Dragon Pearl', tag: 'MID' },
        PRISM: { name: 'Pagoda Crystal Lantern', tag: 'MID' },
        A: { name: 'Imperial Rune A', tag: 'LOW' },
        K: { name: 'Imperial Rune K', tag: 'LOW' },
        Q: { name: 'Imperial Rune Q', tag: 'LOW' },
        J: { name: 'Imperial Rune J', tag: 'LOW' },
      },
      features: {
        cascadeTitle: 'GPU Lightning Cascades & Dragon Multiplier',
        cascadeDesc:
          'Winning jewels along 25 Dragon Lines burst in golden fire while upper tiles tumble smoothly downward. Consecutive cascades escalate the Dragon Multiplier: x1 → x2 → x3 → x5 → x10 in base play, and x2 → x4 → x6 → x10 → x20 in Temple Free Spins.',
        rageTitle: 'Dragon Rage & Dragon Breath Wilds',
        rageDesc:
          'Every winning cascade launches glowing Dragon Soul Orbs adding +25% to Dragon Rage. Reaching 100% triggers Dragon Breath Wilds, roasting 2–4 random non-Scatter slots into Celestial Dragon Wilds with a GLSL shockwave.',
        freeSpinsTitle: 'Dragon Temple Free Spins (140 BPM Overdrive)',
        freeSpinsDesc:
          'Land 3+ Temple Bass Gong Scatters to unlock 10 Free Spins at 140 BPM with doubled x2–x20 Dragon Multipliers and crimson-cyan midnight lighting. Retriggerable during the bonus.',
        passTitle: 'Dragon Pass (75× Bet)',
        passDesc:
          'Activate immediate admission into 10 Dragon Temple Free Spins at 75× Total Bet, guaranteeing 3+ Temple Bass Gong Scatters on the triggering spin.',
        tiersTitle: 'Dragon Win Tiers',
        tiersDesc:
          'Dragon Combo (< 5× bet) • Imperial Win (≥ 5× bet) • Celestial Mega (≥ 15× bet) • Dragon Overdrive (≥ 35× bet).',
      },
    },
  },
  detailStage: {
    backToGames: 'Back To Games',
    fullScreen: 'Full Screen',
    exitFullscreen: 'Exit Full Screen',
    maxWin: 'MAX WIN',
    volatility: 'VOLATILITY',
    specsTitle: 'GAME SPECIFICATIONS',
    highlightsTitle: 'KEY FEATURES',
    specFeature: 'Feature',
    specPanel: 'Panel',
    specPaylines: 'Paylines',
    specRtp: 'RTP',
    specDisplay: 'Display',
  },
  trinity: {
    title: 'GOLDEN TRINITY FORTUNE',
    shortTitle: 'GOLDEN TRINITY',
    engineBadge: 'PIXIJS v8 · 243 WAYS',
    engineBadgeShort: 'PIXIJS v8',
    baseWinLabel: 'BASE WIN',
    collectLabel: 'COLLECTED',
    vaultSwitchHint: 'Vault synced to bet',
    oneLeftBadge: '1 LEFT!',
    awakenedBadge: 'AWAKENED!',
    freeSpinsLeft: 'FREE SPINS',
    bonusTotalWin: 'BONUS WIN',
    anteLabel: 'BOOST +25%',
    anteTitle: 'TRINITY BOOST (+25% BET)',
    buyLabel: 'BUY 100×',
    buyTitle: 'BUY TRINITY BONUS (100× BET)',
    buyDesc:
      'Enter the Guardian Awakening immediately at 100× Total Bet — guaranteed Dual Synergy or Triple Trinity Free Spins showcase.',
    buyConfirm: 'ACTIVATE TRINITY PASS',
    guardians: {
      guardian_gold: { name: 'Aurelius', rewardShort: 'COIN VAULT' },
      guardian_jade: { name: 'Jadeia', rewardShort: '10 FREE SPINS' },
      guardian_crimson: { name: 'Ignis', rewardShort: '×3–×10 MULT' },
    },
    jackpots: {
      MINI: 'MINI',
      MINOR: 'MINOR',
      MAJOR: 'MAJOR',
      GRAND: 'GRAND',
    },
    winTiers: {
      BIG: 'IMPERIAL BIG WIN',
      MEGA: 'CELESTIAL MEGA WIN',
      EUPHORIA: 'TRIPLE TRINITY GRAND',
    },
    rules: {
      title: 'GOLDEN TRINITY RULES & PAYTABLE',
      subtitle: '5×3 · 243 Ways · Honest Per-Bet Guardian Collection · Max Win 10,000×',
      tabPaytable: '243 Ways Paytable',
      tabGuardians: '3 Guardians & Carryover',
      tabOdds: 'Vault Odds & Synergies',
      carryoverTitle: 'Honest Fixed-Threshold & Surplus Carryover',
      carryoverBody:
        'Each Guardian has an exact fixed target (Gold 15, Jade 12, Crimson 18). Progress is saved independently per Bet Level. Overflow carries into the next cycle (e.g. 14 + 3 = Trigger + 2 carried over), and only triggered Guardians reset.',
      vaultOddsTitle: 'Gold Sovereign Coin Vault Payout Distribution',
      synergyTitle: 'Dual Synergy & Triple Trinity Combinations',
    },
    director: {
      title: 'TRINITY DIRECTOR CONSOLE',
      subtitle: 'Deterministic sales triggers across CASE 01–07',
    },
  },
} as const;

export type TranslationDictionary = {
  brand: {
    platform: string;
    flagship: string;
    demoMode: string;
    standaloneTag: string;
  };
  cueBar: {
    bpmLabel: string;
    walletLabel: string;
    topUp: string;
    topUpShort: string;
    history: string;
    audio: string;
    localeToggle: string;
    backToHub: string;
    director: string;
    operatorSpecs: string;
  };
  audio: {
    title: string;
    bgm: string;
    sfx: string;
    muteAll: string;
    unmuteAll: string;
    beatClockLive: string;
    beatClockIdle: string;
    bpmBase: string;
    bpmOverdrive: string;
  };
  hub: {
    launchMainStage: string;
    operatorSpecsCta: string;
    interactivePreviewBadge: string;
    enterFullStage: string;
    quickSpinHint: string;
    telemetryRtp: string;
    telemetryMaxDrop: string;
    telemetryRigs: string;
    telemetryTempo: string;
    catalogSectionTitle: string;
    catalogSectionSub: string;
    shelfCountLabel: string;
    lobbyTitle: string;
    filterAll: string;
    filterLive: string;
    filterWebgl: string;
    filterSoon: string;
    lobbyBgmOn: string;
    tapForBgm: string;
    tapAnywhereBgm: string;
    statusLive: string;
    statusLiveShort: string;
    statusSoonShort: string;
    previewAction: string;
    liveModuleBadge: string;
    playNow: string;
    statusComingSoon: string;
    inspectModule: string;
    sortPriority: string;
    sortRtp: string;
    priorityManage: string;
    priorityDone: string;
    priorityReset: string;
    priorityPinTop: string;
    priorityMoveLeft: string;
    priorityMoveRight: string;
    priorityHotBadge: string;
    priorityBannerHint: string;
    specsAction: string;
    demoNotice: string;
  };
  previewModal: {
    lockedBadge: string;
    specsHeading: string;
    featuresHeading: string;
    rtp: string;
    volatility: string;
    grid: string;
    paylines: string;
    maxMult: string;
    tempo: string;
    lockedNote: string;
    playFlagshipCta: string;
    close: string;
  };
  operatorModal: {
    title: string;
    subtitle: string;
    close: string;
    standaloneRouteTitle: string;
    standaloneRouteDesc: string;
    openStandaloneCta: string;
    pillars: ReadonlyArray<{ title: string; body: string }>;
    contractTitle: string;
    honestNote: string;
  };
  history: {
    title: string;
    subtitle: string;
    empty: string;
    colTime: string;
    colBet: string;
    colMult: string;
    colWin: string;
    colTier: string;
    freeSpinsTag: string;
    topUpCta: string;
    close: string;
  };
  cabinet: {
    freeSpinsBanner: string;
    spinsLeft: string;
    bonusTotalWin: string;
    dropMultiplier: string;
    hypeMeter: string;
    encoreReady: string;
    encoreActive: string;
    anticipation: string;
    balance: string;
    bet: string;
    win: string;
    spin: string;
    stop: string;
    freeSpinAction: string;
    turbo: string;
    auto: string;
    autoStop: string;
    autoSelectTitle: string;
    vipStagePass: string;
    vipStagePassTitle: string;
    vipStagePassDesc: string;
    vipStagePassCost: string;
    vipConfirm: string;
    cancel: string;
    paytable: string;
    insufficientFunds: string;
    retriggerToast: string;
    freeSpinsTriggerToast: string;
    cascadeLabel: string;
    lineWinLabel: string;
    performers: {
      djAether: string;
      lyra: string;
      bassBot: string;
    };
  };
  winTiers: {
    NONE: string;
    COMBO: string;
    BIG: string;
    MEGA: string;
    EUPHORIA: string;
    tapToSkip: string;
    tapToContinue: string;
    freeSpinsIntroTitle: string;
    freeSpinsIntroSub: string;
    freeSpinsOutroTitle: string;
    freeSpinsOutroSub: string;
    collectCta: string;
  };
  paytable: {
    title: string;
    subtitle: string;
    close: string;
    tabSymbols: string;
    tabFeatures: string;
    tabPaylines: string;
    wildRole: string;
    scatterRole: string;
    payoutUnitNote: string;
    symbols: Record<
      'WILD' | 'SCATTER' | 'CROWN' | 'OWL' | 'SYNTH' | 'PRISM' | 'A' | 'K' | 'Q' | 'J',
      { name: string; tag: string }
    >;
    features: {
      cascadeTitle: string;
      cascadeDesc: string;
      hypeTitle: string;
      hypeDesc: string;
      freeSpinsTitle: string;
      freeSpinsDesc: string;
      vipTitle: string;
      vipDesc: string;
      tiersTitle: string;
      tiersDesc: string;
    };
  };
  director: {
    title: string;
    subtitle: string;
    shortcutHint: string;
    queuedLabel: string;
    noneQueued: string;
    clearQueue: string;
    resetWallet: string;
    topUpWallet: string;
    close: string;
    triggers: Record<
      'NORMAL' | 'COMBO_CASCADE' | 'BIG_WIN' | 'MEGA_WIN' | 'EUPHORIA_JACKPOT' | 'FREE_SPINS' | 'HYPE_FEVER',
      { label: string; desc: string }
    >;
  };
  santa: {
    title: string;
    subtitle: string;
    liveBadge: string;
    playNow: string;
    openNewTab: string;
    fullscreen: string;
    exitFullscreen: string;
    loadingTitle: string;
    loadingSub: string;
    fallbackPrompt: string;
    fallbackAction: string;
    iframeTitle: string;
  };
  drift: {
    title: string;
    subtitle: string;
    gearLabels: readonly string[];
    gear: string;
    gearLocked: string;
    nitroGauge: string;
    slipstreamWild: string;
    slipstreamBanner: string;
    tandemSync: string;
    tandemSyncActive: string;
    apexFreeSpins: string;
    apexFreeSpinsBanner: string;
    nitroPass: string;
    nitroPassTitle: string;
    nitroPassDesc: string;
    nitroPassCost: string;
    nitroPassConfirm: string;
    rpm: string;
    kmh: string;
    driftAction: string;
    anticipation: string;
    retriggerToast: string;
    freeSpinsTriggerToast: string;
    cars: {
      apexZero: string;
      phantomGt: string;
    };
    winTiers: {
      NONE: string;
      DRIFT_COMBO: string;
      TURBO_WIN: string;
      SUPER_DRIFT: string;
      APEX_OVERDRIVE: string;
      freeSpinsIntroTitle: string;
      freeSpinsIntroSub: string;
      freeSpinsOutroTitle: string;
      freeSpinsOutroSub: string;
    };
    director: {
      title: string;
      subtitle: string;
      launchShow: string;
      triggers: Record<
        | 'NORMAL'
        | 'TANDEM_SYNC'
        | 'SLIPSTREAM_WILD'
        | 'TURBO_WIN'
        | 'SUPER_DRIFT'
        | 'APEX_OVERDRIVE'
        | 'APEX_FREE_SPINS',
        { label: string; desc: string }
      >;
    };
    paytable: {
      title: string;
      subtitle: string;
      tabSymbols: string;
      tabFeatures: string;
      tabPaylines: string;
      wildRole: string;
      scatterRole: string;
      payoutUnitNote: string;
      symbols: Record<
        'NOS' | 'APEX' | 'TURBO' | 'RIM' | 'ENGINE' | 'HELMET' | 'GT' | 'RS' | 'V8' | 'S1',
        { name: string; tag: string }
      >;
      features: {
        gearTitle: string;
        gearDesc: string;
        tandemTitle: string;
        tandemDesc: string;
        slipstreamTitle: string;
        slipstreamDesc: string;
        freeSpinsTitle: string;
        freeSpinsDesc: string;
        nitroPassTitle: string;
        nitroPassDesc: string;
        tiersTitle: string;
        tiersDesc: string;
      };
    };
  };
  dragon: {
    title: string;
    shortTitle: string;
    subtitle: string;
    engineBadge: string;
    engineBadgeShort: string;
    dragonRage: string;
    dragonBreathReady: string;
    dragonBreathActive: string;
    dragonPass: string;
    dragonPassTitle: string;
    dragonPassDesc: string;
    dragonPassCost: string;
    dragonPassConfirm: string;
    templeFreeSpins: string;
    freeSpinsBanner: string;
    anticipation: string;
    retriggerToast: string;
    freeSpinsTriggerToast: string;
    launchShow: string;
    winTiers: {
      NONE: string;
      COMBO: string;
      BIG: string;
      MEGA: string;
      EUPHORIA: string;
      freeSpinsIntroTitle: string;
      freeSpinsIntroSub: string;
      freeSpinsOutroTitle: string;
      freeSpinsOutroSub: string;
    };
    director: {
      title: string;
      subtitle: string;
      launchShow: string;
      triggers: Record<
        | 'NORMAL'
        | 'COMBO_CASCADE'
        | 'BIG_WIN'
        | 'MEGA_WIN'
        | 'EUPHORIA_JACKPOT'
        | 'FREE_SPINS'
        | 'HYPE_FEVER',
        { label: string; desc: string }
      >;
    };
    paytable: {
      title: string;
      subtitle: string;
      tabSymbols: string;
      tabFeatures: string;
      tabPaylines: string;
      wildRole: string;
      scatterRole: string;
      payoutUnitNote: string;
      symbols: Record<
        'WILD' | 'SCATTER' | 'CROWN' | 'OWL' | 'SYNTH' | 'PRISM' | 'A' | 'K' | 'Q' | 'J',
        { name: string; tag: string }
      >;
      features: {
        cascadeTitle: string;
        cascadeDesc: string;
        rageTitle: string;
        rageDesc: string;
        freeSpinsTitle: string;
        freeSpinsDesc: string;
        passTitle: string;
        passDesc: string;
        tiersTitle: string;
        tiersDesc: string;
      };
    };
  };
  detailStage: {
    backToGames: string;
    fullScreen: string;
    exitFullscreen: string;
    maxWin: string;
    volatility: string;
    specsTitle: string;
    highlightsTitle: string;
    specFeature: string;
    specPanel: string;
    specPaylines: string;
    specRtp: string;
    specDisplay: string;
  };
  trinity: {
    title: string;
    shortTitle: string;
    engineBadge: string;
    engineBadgeShort: string;
    baseWinLabel: string;
    collectLabel: string;
    vaultSwitchHint: string;
    oneLeftBadge: string;
    awakenedBadge: string;
    freeSpinsLeft: string;
    bonusTotalWin: string;
    anteLabel: string;
    anteTitle: string;
    buyLabel: string;
    buyTitle: string;
    buyDesc: string;
    buyConfirm: string;
    guardians: Record<
      'guardian_gold' | 'guardian_jade' | 'guardian_crimson',
      { name: string; rewardShort: string }
    >;
    jackpots: Record<'MINI' | 'MINOR' | 'MAJOR' | 'GRAND', string>;
    winTiers: Record<'BIG' | 'MEGA' | 'EUPHORIA', string>;
    rules: {
      title: string;
      subtitle: string;
      tabPaytable: string;
      tabGuardians: string;
      tabOdds: string;
      carryoverTitle: string;
      carryoverBody: string;
      vaultOddsTitle: string;
      synergyTitle: string;
    };
    director: {
      title: string;
      subtitle: string;
    };
  };
};

const th: TranslationDictionary = {
  brand: {
    platform: 'PULSE ARCADE',
    flagship: 'AETHERLAND: MAIN STAGE',
    demoMode: 'เครดิตทดลองเล่น',
    standaloneTag: 'โหมดเต็มจอเวทีหลัก',
  },
  cueBar: {
    bpmLabel: 'BPM',
    walletLabel: 'กระเป๋าเครดิตทดลอง',
    topUp: '+5,000 เครดิตฟรี',
    topUpShort: '+เติมฟรี',
    history: 'ประวัติสปิน',
    audio: 'เสียง',
    localeToggle: 'EN',
    backToHub: 'กลับหน้าหลัก',
    director: 'แผงพรีเซนต์',
    operatorSpecs: 'สเปกโอเปอเรเตอร์',
  },
  audio: {
    title: 'ควบคุมเสียงเวที',
    bgm: 'เพลง EDM',
    sfx: 'เอฟเฟกต์สล็อต',
    muteAll: 'ปิดเสียงทั้งหมด',
    unmuteAll: 'เปิดเสียง',
    beatClockLive: 'ซิงค์ Beat Clock แล้ว',
    beatClockIdle: 'แตะเพื่อเปิดเสียงดนตรี',
    bpmBase: '128 BPM เวทีหลัก',
    bpmOverdrive: '138 BPM ฟรีสปินดรอป',
  },
  hub: {
    launchMainStage: 'เข้าสู่เวทีหลัก',
    operatorSpecsCta: 'ดูสถาปัตยกรรม RGS',
    interactivePreviewBadge: 'พรีวิว 3 มิติสด',
    enterFullStage: 'ขยายเต็มหน้าจอ',
    quickSpinHint: 'ทดลองหมุนทันที หรือเปิดโหมดเต็มจอ Cabinet Stage',
    telemetryRtp: 'เป้าหมาย RTP เดโม',
    telemetryMaxDrop: 'ตัวคูณสูงสุด',
    telemetryRigs: 'ตัวละคร 3 มิติ',
    telemetryTempo: 'จังหวะเวที',
    catalogSectionTitle: 'คลังเกมบนแพลตฟอร์ม',
    catalogSectionSub:
      'โครงสร้าง GameModule มาตรฐานเดียว รองรับเกมที่เปิดเล่นจริงและเกมโมดูลใหม่บนแพลตฟอร์ม',
    shelfCountLabel: `พร้อมเล่น ${LIVE_GAMES.length} / เร็วๆ นี้ ${UPCOMING_GAMES.length}`,
    lobbyTitle: 'เลือกเกมบนแพลตฟอร์ม',
    filterAll: 'ทุกเกม',
    filterLive: 'เล่นได้ทันที',
    filterWebgl: 'WEBGL 3D',
    filterSoon: 'เร็วๆ นี้',
    lobbyBgmOn: 'เพลงล็อบบี้',
    tapForBgm: 'แตะเปิดเพลง',
    tapAnywhereBgm: 'แตะที่ใดก็ได้เพื่อเปิดเพลงล็อบบี้ 124 BPM',
    statusLive: 'เปิดให้เล่นแล้ว',
    statusLiveShort: 'พร้อมเล่น',
    statusSoonShort: 'เร็วๆ นี้',
    previewAction: 'พรีวิว',
    liveModuleBadge: 'พร้อมเล่น',
    playNow: 'เล่นเลย',
    statusComingSoon: 'เร็วๆ นี้',
    inspectModule: 'ดูรายละเอียดโมดูล',
    sortPriority: 'ยอดฮิต',
    sortRtp: 'RTP สูงสุด',
    priorityManage: 'จัดลำดับ',
    priorityDone: 'เสร็จสิ้น',
    priorityReset: 'รีเซ็ต',
    priorityPinTop: 'ดันขึ้น #1',
    priorityMoveLeft: 'เลื่อนขึ้น',
    priorityMoveRight: 'เลื่อนลง',
    priorityHotBadge: 'ฮิต',
    priorityBannerHint: 'จัดลำดับเกมยอดฮิตตามใจชอบ — บันทึกอัตโนมัติ',
    specsAction: 'รายละเอียด',
    demoNotice:
      'เดโมแพลตฟอร์มไวท์เลเบลที่ใช้เครดิตทดลองใน Virtual Wallet บนเบราว์เซอร์เท่านั้น ไม่มีการเดิมพันเงินจริง สามารถเชื่อมต่อ Remote Game Server (RGS) ของโอเปอเรเตอร์เพื่อใช้งานจริงได้ทันที',
  },
  previewModal: {
    lockedBadge: 'เร็วๆ นี้ — โรดแมปแพลตฟอร์ม',
    specsHeading: 'ข้อมูลจำเพาะเกมโมดูล',
    featuresHeading: 'ระบบเกมที่วางแผนไว้',
    rtp: 'เป้าหมาย RTP',
    volatility: 'ความผันผวน',
    grid: 'โครงสร้างรีล',
    paylines: 'รูปแบบการจ่าย',
    maxMult: 'ตัวคูณสูงสุด',
    tempo: 'จังหวะดนตรี',
    lockedNote:
      'เกมโมดูลนี้เป็นตัวอย่างสถาปัตยกรรมคลังเกมของ PULSE ARCADE กดเข้าเล่น AETHERLAND: MAIN STAGE เพื่อสัมผัสระบบ 3 มิติและคณิตศาสตร์จริงเต็มรูปแบบ',
    playFlagshipCta: 'เล่น AETHERLAND: MAIN STAGE',
    close: 'ปิดหน้าต่าง',
  },
  operatorModal: {
    title: 'สถาปัตยกรรมโอเปอเรเตอร์ & ไวท์เลเบล',
    subtitle:
      'ออกแบบมาเพื่อการขายสิทธิ์เชิงพาณิชย์ ปรับแบรนด์ได้รวดเร็ว และเชื่อมต่อ Remote Game Server (RGS) อย่างสะอาด',
    close: 'ปิดหน้าต่าง',
    standaloneRouteTitle: 'เส้นทางเปิดตัวเกมเดี่ยวโดยตรง',
    standaloneRouteDesc:
      'สามารถฝัง AETHERLAND: MAIN STAGE ในล็อบบี้หรือ iframe ของโอเปอเรเตอร์ได้โดยตรงผ่าน /play/aetherland โดยไม่ต้องโหลดหน้า Arcade Hub',
    openStandaloneCta: 'เปิดหน้า /play/aetherland',
    pillars: [
      {
        title: 'อะแดปเตอร์ RGS และกระเป๋าเงินแบบอะซิงโครนัส',
        body: 'การคำนวณผลสปินทั้งหมดผ่าน OutcomeProvider.resolveSpin() และการหัก/เติมยอดผ่าน WalletProvider (debit / credit / getBalance / getHistory) ทำให้เปลี่ยนไปใช้เซิร์ฟเวอร์จริงที่ผ่านการรับรองได้โดยไม่ต้องแก้โค้ด UI หรือ 3 มิติ',
      },
      {
        title: 'เอนจิน 3 มิติ 60fps และเสียง EDM แยกอิสระ',
        body: 'Three.js เวทีหลัก ตัวละคร 3 มิติทั้ง 3 ตัว (DJ AETHER, LYRA, BASS-BOT) และ Web Audio Beat Clock ทำงานแยกจากวงจรรีเรนเดอร์ของ React พร้อมช่องต่อรองรับไฟล์โมเดล GLTF และไฟล์เสียงในอนาคต',
      },
      {
        title: 'โครงสร้าง GameModule ขยายหลายเกมได้ทันที',
        body: 'PULSE ARCADE โหลดแต่ละเกมผ่านสัญญา GameModule มาตรฐานเดียวกัน การเพิ่มเกมใหม่เพียงลงทะเบียนข้อมูลแคตตาล็อกและคอมโพเนนต์เกม โดยใช้ Virtual Wallet สองภาษา และระบบเสียงร่วมกันทั้งหมด',
      },
      {
        title: 'ทรัพย์สินทางปัญญาต้นฉบับ 100%',
        body: 'โมเดล 3 มิติ ไอคอนสัญลักษณ์ SVG ท่าเต้น และเสียงดนตรี EDM ถูกสร้างขึ้นใหม่ทั้งหมดในโปรเจกต์ ปลอดภัยต่อการจำหน่ายเชิงพาณิชย์โดยไม่พึ่งพาเครื่องหมายการค้าภายนอก',
      },
    ],
    contractTitle: 'ตัวอย่างสัญญาเชื่อมต่อระดับโค้ด',
    honestNote:
      'หมายเหตุ: คณิตศาสตร์ฝั่งไคลเอนต์ในเดโมนี้ปรับจูนที่เป้าหมาย RTP ~96.7% สำหรับการประเมินและพรีเซนต์เท่านั้น การรับรองมาตรฐานและการสุ่มผลจริงในระบบโปรดักชันให้เชื่อมต่อกับ RGS ของโอเปอเรเตอร์',
  },
  history: {
    title: 'ประวัติการหมุนล่าสุด',
    subtitle: 'บันทึก 50 รอบล่าสุดใน Virtual Wallet',
    empty: 'ยังไม่มีประวัติการหมุน เริ่มหมุนรอบแรกบนเวทีหลักได้เลย',
    colTime: 'เวลา',
    colBet: 'เดิมพัน',
    colMult: 'ตัวคูณสูงสุด',
    colWin: 'รางวัลรวม',
    colTier: 'ระดับรางวัล',
    freeSpinsTag: 'ฟรีสปิน',
    topUpCta: 'เติมเครดิตฟรี +5,000',
    close: 'ปิด',
  },
  cabinet: {
    freeSpinsBanner: 'รอบโบนัส FESTIVAL DROP FREE SPINS',
    spinsLeft: 'รอบที่เหลือ',
    bonusTotalWin: 'รางวัลโบนัสรวม',
    dropMultiplier: 'ตัวคูณดรอป',
    hypeMeter: 'เกจ HYPE METER',
    encoreReady: 'ENCORE LASER STRIKE!',
    encoreActive: 'ปล่อยเลเซอร์ไวลด์แล้ว!',
    anticipation: 'ลุ้นสแคตเตอร์เข้าโบนัส!',
    balance: 'เครดิตคงเหลือ',
    bet: 'เดิมพัน',
    win: 'ชนะรอบนี้',
    spin: 'หมุน',
    stop: 'หยุด',
    freeSpinAction: 'ฟรีสปิน',
    turbo: 'เทอร์โบ',
    auto: 'ออโต้',
    autoStop: 'หยุดออโต้',
    autoSelectTitle: 'เลือกจำนวนหมุนอัตโนมัติ',
    vipStagePass: 'บัตร VIP',
    vipStagePassTitle: 'VIP STAGE PASS',
    vipStagePassDesc: 'เข้าสู่รอบ Festival Drop Free Spins 10 รอบทันที (โหมดมิดไนท์ 138 BPM ตัวคูณ x2–x20)',
    vipStagePassCost: 'ราคาบัตรผ่าน (75× เดิมพัน)',
    vipConfirm: 'ยืนยันเปิด VIP PASS',
    cancel: 'ยกเลิก',
    paytable: 'กติกา',
    insufficientFunds: 'เครดิตทดลองไม่เพียงพอ แตะปุ่ม +5,000 เพื่อเติมเครดิตฟรีได้ทันที',
    retriggerToast: 'รีทริกเกอร์! รับฟรีสปินเพิ่ม +10 รอบ',
    freeSpinsTriggerToast: 'รับฟรีสปิน FESTIVAL DROP 10 รอบ!',
    cascadeLabel: 'คอมโบ',
    lineWinLabel: 'ไลน์',
    performers: {
      djAether: 'DJ AETHER',
      lyra: 'LYRA',
      bassBot: 'BASS-BOT',
    },
  },
  winTiers: {
    NONE: '',
    COMBO: 'COMBO WIN',
    BIG: 'BIG WIN',
    MEGA: 'MEGA WIN',
    EUPHORIA: 'EUPHORIA JACKPOT',
    tapToSkip: 'แตะหน้าจอเพื่อข้ามการนับรางวัล',
    tapToContinue: 'แตะเพื่อดำเนินการต่อ',
    freeSpinsIntroTitle: 'FESTIVAL DROP FREE SPINS',
    freeSpinsIntroSub: 'รับฟรีสปิน 10 รอบ • โหมดเลเซอร์มิดไนท์ • 138 BPM • ตัวคูณ x2–x20',
    freeSpinsOutroTitle: 'จบรอบ FESTIVAL DROP',
    freeSpinsOutroSub: 'ยอดรวมรางวัลโบนัสทั้งหมด',
    collectCta: 'รับรางวัลและเล่นต่อ',
  },
  paytable: {
    title: 'ตารางการจ่ายและกติกาเกม',
    subtitle: 'AETHERLAND: MAIN STAGE • 5×3 • 25 เส้นแสง Energy Beams • เป้าหมาย RTP เดโม ~96.7%',
    close: 'ปิด',
    tabSymbols: 'สัญลักษณ์',
    tabFeatures: 'ฟีเจอร์พิเศษ',
    tabPaylines: '25 เส้นจ่ายรางวัล',
    wildRole: 'ใช้แทนได้ทุกสัญลักษณ์ยกเว้น Scatter และหากเรียง Wild ล้วนจะจ่ายอัตราสูงสุด',
    scatterRole: 'ปรากฏตำแหน่งใดก็ได้บนกระดาน 5×3 เมื่อครบ 3 ตัวขึ้นไปรับ 10 ฟรีสปิน (สะสมเพิ่มได้)',
    payoutUnitNote: 'อัตราจ่ายปรับตามยอดเดิมพันรวมที่เลือกบน 25 เส้นแสง Energy Beams โดยอัตโนมัติ',
    symbols: {
      WILD: { name: 'ผีเสื้อเรืองแสง', tag: 'WILD' },
      SCATTER: { name: 'แผ่นเสียงเวทีทองคำ', tag: 'SCATTER' },
      CROWN: { name: 'มงกุฎอีเธอร์', tag: 'รางวัลสูง' },
      OWL: { name: 'นกฮูกกลไก', tag: 'รางวัลสูง' },
      SYNTH: { name: 'เครื่องซินธ์เวทีหลัก', tag: 'รางวัลกลาง' },
      PRISM: { name: 'ปริซึมคริสตัล', tag: 'รางวัลกลาง' },
      A: { name: 'ตัวอักษร A', tag: 'พื้นฐาน' },
      K: { name: 'ตัวอักษร K', tag: 'พื้นฐาน' },
      Q: { name: 'ตัวอักษร Q', tag: 'พื้นฐาน' },
      J: { name: 'ตัวอักษร J', tag: 'พื้นฐาน' },
    },
    features: {
      cascadeTitle: 'คอมโบ Cascading Tumble และตัวคูณดรอป',
      cascadeDesc:
        'สัญลักษณ์ที่ชนะบนเส้นแสง Energy Beams จะแตกออกหลังจ่ายรางวัล เพื่อให้สัญลักษณ์ด้านบนหล่นลงมาแทนที่ต่อเนื่อง การชนะติดกันจะเพิ่มตัวคูณ Drop Multiplier: x1 → x2 → x3 → x5 → x10 ในเกมหลัก และ x2 → x4 → x6 → x10 → x20 ในรอบฟรีสปิน',
      hypeTitle: 'เกจ Hype Meter และ Encore Laser Strike',
      hypeDesc:
        'ทุกขั้นคอมโบจะเติมเกจ Hype Meter ทีละ +25% เมื่อเต็ม 100% เวทีจะยิงเลเซอร์ Encore Laser Strike เปลี่ยนช่องสุ่ม 2–4 ตำแหน่งเป็นผีเสื้อ Wild เพื่อต่อยอดคอมโบ',
      freeSpinsTitle: 'รอบโบนัส Festival Drop Free Spins (138 BPM)',
      freeSpinsDesc:
        'สะสมสัญลักษณ์แผ่นเสียง Scatter ครบ 3 ตัวขึ้นไปเพื่อรับฟรีสปิน 10 รอบ เวที 3 มิติจะเปลี่ยนสู่โหมดมิดไนท์ความเร็ว 138 BPM พร้อมตัวคูณสองเท่า (x2–x20) และสามารถรับรอบเพิ่มได้ระหว่างโบนัส',
      vipTitle: 'VIP Stage Pass (75× เดิมพัน)',
      vipDesc:
        'เลือกซื้อบัตรผ่านเข้าสู่รอบ Festival Drop Free Spins ได้ทันทีในราคา 75× ของยอดเดิมพันปัจจุบัน โดยการันตี Scatter ครบ 3 ตัวขึ้นไปในรอบเปิด',
      tiersTitle: 'ระดับการฉลองรางวัล Win Tiers',
      tiersDesc:
        'Combo Win (< 5× เดิมพัน) • Big Win (≥ 5× เดิมพัน) • Mega Win (≥ 15× เดิมพัน) • Euphoria Jackpot (≥ 35× เดิมพัน)',
    },
  },
  director: {
    title: 'แผงควบคุมพรีเซนต์ (Sales Director)',
    subtitle: 'กำหนดผลลัพธ์รอบถัดไปแบบแม่นยำสำหรับการนำเสนอลูกค้าองค์กร',
    shortcutHint: 'ปุ่มลัด: Shift + D',
    queuedLabel: 'คิวสำหรับรอบถัดไป',
    noneQueued: 'สุ่มตามระบบ RNG ปกติ',
    clearQueue: 'ล้างคิว',
    resetWallet: 'รีเซ็ตเครดิตเป็น 10,000.00',
    topUpWallet: 'เติมเครดิตฟรี +5,000.00',
    close: 'ปิด',
    triggers: {
      NORMAL: { label: 'โหมด RNG ปกติ', desc: 'สุ่มตามตารางคณิตศาสตร์เป้าหมาย ~96.7% RTP' },
      COMBO_CASCADE: { label: 'Combo Cascade', desc: 'การันตีคอมโบต่อเนื่องหลายขั้นพร้อมตัวคูณเพิ่ม' },
      BIG_WIN: { label: 'Big Win (5×–12×)', desc: 'เปิดตัวท่าเต้นฉลอง Big Win และฝนเหรียญ' },
      MEGA_WIN: { label: 'Mega Win (15×–30×)', desc: 'จังหวะดรอป EDM พร้อมพลุและน้ำพุเหรียญ 3 มิติ' },
      EUPHORIA_JACKPOT: {
        label: 'Euphoria Jackpot (35×+)',
        desc: 'ฉลองแจ็คพอตเต็มเวที กล้องหมุน 3 มิติและพลุชุดใหญ่',
      },
      FREE_SPINS: {
        label: 'Festival Drop Free Spins',
        desc: 'ออก Scatter 3+ ตัวเข้าสู่โหมดมิดไนท์ 138 BPM ทันที',
      },
      HYPE_FEVER: {
        label: 'Hype Fever / Encore Strike',
        desc: 'ชาร์จ Hype เต็มแล้วยิงเลเซอร์ไวลด์ 2–4 ตำแหน่ง',
      },
    },
  },
  santa: {
    title: 'SANTA COUNTDOWN 2027',
    subtitle: 'นับถอยหลัง 3 มิติ · สเปเชียลเทศกาลคริสต์มาส',
    liveBadge: 'พร้อมเล่น',
    playNow: 'เล่นเลย',
    openNewTab: 'เปิดในแท็บใหม่',
    fullscreen: 'เต็มจอ',
    exitFullscreen: 'ออกจากเต็มจอ',
    loadingTitle: 'กำลังเชื่อมต่อ SANTA COUNTDOWN 2027',
    loadingSub: 'กำลังเตรียมเวที 3 มิติเทศกาลคริสต์มาส...',
    fallbackPrompt: 'ไม่สามารถโหลดเกมภายในกรอบได้ใช่ไหม?',
    fallbackAction: 'เปิด Santa Countdown 2027 โดยตรง',
    iframeTitle: 'SANTA COUNTDOWN 2027 — เวทีนับถอยหลัง 3 มิติเทศกาลคริสต์มาส',
  },
  drift: {
    title: 'NEON DRIFT TURBO',
    subtitle: 'สล็อตดริฟต์ 3 มิติ 5×4 ไฮเปอร์เอ็กซ์เพรสเวย์',
    gearLabels: ['1ST', '2ND', '3RD', '4TH', '5TH', '6TH', 'NITRO'],
    gear: 'เกียร์',
    gearLocked: 'ล็อกเกียร์สะสม · สูงสุด x50',
    nitroGauge: 'เกจไนตรัส',
    slipstreamWild: 'ไวลด์ขยายเต็มรีล',
    slipstreamBanner: 'บูสต์ไนตรัสขยายไวลด์เต็มรีล!',
    tandemSync: 'ซิงค์รีลคู่แท็นเด็ม',
    tandemSyncActive: 'ล็อกรีลคู่แท็นเด็ม!',
    apexFreeSpins: 'ฟรีสปิน APEX',
    apexFreeSpinsBanner: 'รอบโบนัส APEX CHECKPOINT FREE SPINS',
    nitroPass: 'บัตรไนตรัส',
    nitroPassTitle: 'บัตรผ่าน NITRO PASS (80×)',
    nitroPassDesc:
      'ทะยานเข้าสู่รอบ Apex Checkpoint Free Spins 10 รอบทันทีในโหมดไฮเปอร์อุโมงค์ 144 BPM พร้อมเกียร์ตัวคูณสะสมไม่รีเซ็ตสูงสุด x50 NITRO',
    nitroPassCost: 'ราคาบัตรผ่าน (80× เดิมพัน)',
    nitroPassConfirm: 'ยืนยันเปิด NITRO PASS',
    rpm: 'รอบเครื่อง',
    kmh: 'กม./ชม.',
    driftAction: 'ดริฟต์',
    anticipation: 'ลุ้น APEX เข้าโบนัส!',
    retriggerToast: 'รีทริกเกอร์! รับฟรีสปินเพิ่ม +10 รอบ',
    freeSpinsTriggerToast: 'รับฟรีสปิน APEX CHECKPOINT 10 รอบ!',
    cars: {
      apexZero: 'APEX-ZERO',
      phantomGt: 'PHANTOM-GT',
    },
    winTiers: {
      NONE: '',
      DRIFT_COMBO: 'DRIFT COMBO',
      TURBO_WIN: 'TURBO WIN',
      SUPER_DRIFT: 'SUPER DRIFT',
      APEX_OVERDRIVE: 'APEX OVERDRIVE',
      freeSpinsIntroTitle: 'APEX CHECKPOINT FREE SPINS',
      freeSpinsIntroSub:
        'รับฟรีสปิน 10 รอบ • ไฮเปอร์อุโมงค์ 144 BPM • เกียร์ตัวคูณสะสมสูงสุด x50 NITRO',
      freeSpinsOutroTitle: 'จบรอบ APEX CHECKPOINT',
      freeSpinsOutroSub: 'ยอดรวมรางวัลโบนัสทั้งหมด',
    },
    director: {
      title: 'ศูนย์ควบคุมสนาม — แผงพรีเซนต์',
      subtitle: 'กำหนดผลลัพธ์รอบถัดไปแบบแม่นยำหรือเปิดโชว์ดริฟต์ไนตรัสทันที',
      launchShow: 'โชว์ดริฟต์โดนัท + พลุไนตรัส',
      triggers: {
        NORMAL: { label: 'โหมด RNG ปกติ', desc: 'สุ่มตามตารางคณิตศาสตร์เป้าหมาย ~96.5% RTP' },
        TANDEM_SYNC: {
          label: 'ซิงค์รีลคู่แท็นเด็ม',
          desc: 'ล็อกรีลติดกันให้ตรงกันพร้อม PHANTOM-GT ขนาบข้าง',
        },
        SLIPSTREAM_WILD: {
          label: 'ไวลด์ขยาย Slipstream NOS',
          desc: 'ยิงเปลวไฟไนตรัสขยายไวลด์เต็มรีล 4 แถวพร้อมคอมโบ',
        },
        TURBO_WIN: {
          label: 'Turbo Win (5×–14×)',
          desc: 'ฉลองดริฟต์ความเร็วสูงพร้อมควันยางและประกายไฟ',
        },
        SUPER_DRIFT: {
          label: 'Super Drift (15×–34×)',
          desc: 'เสียงท่อยิงปุ้งปั้ง น้ำพุเหรียญ และพลุกลางเวหา',
        },
        APEX_OVERDRIVE: {
          label: 'Apex Overdrive (35×+)',
          desc: 'ดริฟต์โดนัท 360° เต็มกำลัง เกียร์สูงสุดและพลุชุดใหญ่',
        },
        APEX_FREE_SPINS: {
          label: 'Apex Free Spins',
          desc: 'ออก Apex Scatter 3+ ตัวเข้าสู่ไฮเปอร์อุโมงค์ 144 BPM',
        },
      },
    },
    paytable: {
      title: 'ตารางการจ่ายและกติกา NEON DRIFT',
      subtitle: 'NEON DRIFT TURBO • 5×4 • 40 เส้นดริฟต์ • เป้าหมาย RTP เดโม ~96.5%',
      tabSymbols: 'สัญลักษณ์',
      tabFeatures: 'ระบบดริฟต์',
      tabPaylines: '40 เส้นจ่ายรางวัล',
      wildRole:
        'ใช้แทนได้ทุกสัญลักษณ์ยกเว้น Apex Scatter และขยายแนวตั้งเต็มรีล 4 แถวบนรีล 2–4 เมื่อชนะหรือเมื่อเกจไนตรัสเต็ม 100%',
      scatterRole:
        'ปรากฏตำแหน่งใดก็ได้บนกระดาน 5×4 ครบ 3 ตัวขึ้นไปรับ 10 ฟรีสปิน Apex Checkpoint พร้อมเกียร์ตัวคูณสะสมสูงสุด x50 NITRO',
      payoutUnitNote:
        'อัตราจ่ายปรับตามยอดเดิมพันรวมที่เลือกบน 40 เส้นดริฟต์โดยอัตโนมัติ',
      symbols: {
        NOS: { name: 'ถังไนตรัส NOS Overdrive', tag: 'WILD' },
        APEX: { name: 'ประตูเส้นชัย Apex Gate', tag: 'SCATTER' },
        TURBO: { name: 'เทอร์โบคู่ Twin Turbo', tag: 'รางวัลสูง' },
        RIM: { name: 'ล้อแม็กดริฟต์ Forged Rim', tag: 'รางวัลสูง' },
        ENGINE: { name: 'เครื่องยนต์ V12 Supercharger', tag: 'รางวัลกลาง' },
        HELMET: { name: 'หมวกกันน็อก Cyber Drift', tag: 'รางวัลกลาง' },
        GT: { name: 'สปอยเลอร์คาร์บอน GT', tag: 'พื้นฐาน' },
        RS: { name: 'เกียร์ซิ่ง 6 สปีด RS', tag: 'พื้นฐาน' },
        V8: { name: 'ลูกสูบฟอร์จ V8', tag: 'พื้นฐาน' },
        S1: { name: 'หัวเทียนอิริเดียม S1', tag: 'พื้นฐาน' },
      },
      features: {
        gearTitle: 'คอมโบเปลี่ยนเกียร์และตัวคูณ x50 NITRO',
        gearDesc:
          'ทุกคอมโบที่ชนะจะสับเกียร์ขึ้นทีละขั้น: 1ST (x1) → 2ND (x2) → 3RD (x4) → 4TH (x8) → 5TH (x15) → 6TH (x25) → NITRO (x50 ในฟรีสปิน) เกมหลักรีเซ็ตที่ 1ST ทุกรอบ ส่วนฟรีสปินจะล็อกเกียร์สะสมต่อเนื่องทุกรอบ',
        tandemTitle: 'ระบบ Tandem Reel Sync',
        tandemDesc:
          'PHANTOM-GT จะเร่งขึ้นมาดริฟต์ประกบข้าง APEX-ZERO เพื่อล็อกรีลที่ติดกัน 2 ช่องให้ลงสัญลักษณ์เหมือนกันทั้งแถบ เพิ่มโอกาสชนะหลายเส้นพร้อมกัน',
        slipstreamTitle: 'ไวลด์ขยาย Slipstream NOS และเกจไนตรัส',
        slipstreamDesc:
          'ทุกขั้นคอมโบชาร์จเกจไนตรัส +25% เมื่อ NOS ตกบนรีล 2–4 ในชุดชนะ หรือเมื่อเกจไนตรัสเต็ม 100% จะยิงเสาไฟไนตรัสขยาย Wild เต็มคอลัมน์ 4 แถว',
        freeSpinsTitle: 'รอบโบนัส Apex Checkpoint Free Spins (144 BPM)',
        freeSpinsDesc:
          'สะสม Apex Gate Scatter 3 ตัวขึ้นไปเพื่อรับฟรีสปิน 10 รอบในไฮเปอร์อุโมงค์ 144 BPM พร้อมเกียร์ตัวคูณสะสมไม่รีเซ็ตสูงสุด x50 NITRO และรับรอบเพิ่มได้ระหว่างโบนัส',
        nitroPassTitle: 'บัตรผ่าน Nitro Pass (80× เดิมพัน)',
        nitroPassDesc:
          'ซื้อสิทธิ์เข้าสู่รอบ Apex Checkpoint Free Spins 10 รอบได้ทันทีในราคา 80× ของยอดเดิมพันปัจจุบัน โดยการันตี Apex Scatter 3 ตัวขึ้นไป',
        tiersTitle: 'ระดับการฉลองรางวัล Drift Win Tiers',
        tiersDesc:
          'Drift Combo (< 5× เดิมพัน) • Turbo Win (≥ 5× เดิมพัน) • Super Drift (≥ 15× เดิมพัน) • Apex Overdrive (≥ 35× เดิมพัน)',
      },
    },
  },
  dragon: {
    title: 'DRAGON BASS TEMPLE',
    shortTitle: 'DRAGON BASS',
    subtitle: 'สล็อตมังกรสวรรค์ 5×3 เอนจิน PixiJS v8 GPU',
    engineBadge: 'PIXIJS v8 GPU',
    engineBadgeShort: 'PIXIJS v8',
    dragonRage: 'พลังมังกร',
    dragonBreathReady: 'มังกรพ่นไฟไวลด์!',
    dragonBreathActive: 'ปล่อยไฟมังกรไวลด์แล้ว!',
    dragonPass: 'บัตรมังกร',
    dragonPassTitle: 'บัตรผ่าน DRAGON PASS (75×)',
    dragonPassDesc:
      'เข้าสู่รอบ Temple Free Spins 10 รอบทันทีที่จังหวะ 140 BPM Overdrive พร้อมตัวคูณมังกรสองเท่า x2–x20',
    dragonPassCost: 'ราคาบัตรผ่าน (75× เดิมพัน)',
    dragonPassConfirm: 'ยืนยันเปิด DRAGON PASS',
    templeFreeSpins: 'ฟรีสปินวิหารมังกร',
    freeSpinsBanner: 'รอบโบนัส DRAGON TEMPLE FREE SPINS',
    anticipation: 'ลุ้นฆ้องวิหารเข้าโบนัส!',
    retriggerToast: 'รีทริกเกอร์! รับฟรีสปินเพิ่ม +10 รอบ',
    freeSpinsTriggerToast: 'รับฟรีสปินวิหารมังกร 10 รอบ!',
    launchShow: 'โชว์มังกรพ่นไฟ + ช็อกเวฟ',
    winTiers: {
      NONE: '',
      COMBO: 'DRAGON COMBO',
      BIG: 'IMPERIAL WIN',
      MEGA: 'CELESTIAL MEGA',
      EUPHORIA: 'DRAGON OVERDRIVE',
      freeSpinsIntroTitle: 'DRAGON TEMPLE FREE SPINS',
      freeSpinsIntroSub:
        'รับฟรีสปิน 10 รอบ • โหมดวิหารโอเวอร์ไดรฟ์ 140 BPM • ตัวคูณมังกร x2–x20',
      freeSpinsOutroTitle: 'จบรอบโบนัสวิหารมังกร',
      freeSpinsOutroSub: 'ยอดรางวัลรวมวิหารมังกร',
    },
    director: {
      title: 'วิหารมังกร — แผงควบคุมพรีเซนต์',
      subtitle: 'กำหนดผลลัพธ์รอบถัดไปแบบแม่นยำหรือเปิดโชว์มังกรพ่นไฟพร้อมช็อกเวฟทันที',
      launchShow: 'โชว์มังกรพ่นไฟ + ช็อกเวฟ',
      triggers: {
        NORMAL: { label: 'โหมด RNG ปกติ', desc: 'สุ่มตามตารางคณิตศาสตร์เป้าหมาย ~96.7% RTP' },
        COMBO_CASCADE: {
          label: 'คอมโบสายฟ้ามังกร',
          desc: 'การันตีคอมโบ GPU สายฟ้าต่อเนื่องหลายขั้น',
        },
        BIG_WIN: {
          label: 'Imperial Win (5×–12×)',
          desc: 'มังกรพุ่งคำราม คลื่นช็อกเวฟ และฝนเหรียญทอง',
        },
        MEGA_WIN: {
          label: 'Celestial Mega (15×–30×)',
          desc: 'ฆ้องวิหารก้องกังวาน พ่นไฟมังกร และพลุวิหาร',
        },
        EUPHORIA_JACKPOT: {
          label: 'Dragon Overdrive (35×+)',
          desc: 'มังกรคำรามเต็มกำลัง ช็อกเวฟ GLSL และพลุชุดใหญ่',
        },
        FREE_SPINS: {
          label: 'ฟรีสปินวิหารมังกร',
          desc: 'ออกฆ้องวิหาร 3+ ใบเข้าสู่โหมดโอเวอร์ไดรฟ์ 140 BPM',
        },
        HYPE_FEVER: {
          label: 'มังกรพ่นไฟไวลด์',
          desc: 'ชาร์จพลังมังกรเต็มแล้วพ่นไฟเปลี่ยนไวลด์ 2–4 ตำแหน่ง',
        },
      },
    },
    paytable: {
      title: 'ตารางการจ่ายและกติกา DRAGON BASS',
      subtitle:
        'DRAGON BASS TEMPLE • PixiJS v8 GPU • 5×3 • 25 เส้นมังกร • เป้าหมาย RTP เดโม ~96.7%',
      tabSymbols: 'สัญลักษณ์อัญมณี',
      tabFeatures: 'ฟีเจอร์มังกร',
      tabPaylines: '25 เส้นมังกร',
      wildRole:
        'ใช้แทนได้ทุกสัญลักษณ์ยกเว้นฆ้องวิหาร Scatter และหากเรียงมังกรสวรรค์ Wild ล้วนจะจ่ายอัตราสูงสุด',
      scatterRole:
        'ปรากฏตำแหน่งใดก็ได้บนกระดาน 5×3 เมื่อครบ 3 ใบขึ้นไปรับฟรีสปินวิหารมังกร 10 รอบ (สะสมเพิ่มได้)',
      payoutUnitNote:
        'อัตราจ่ายปรับตามยอดเดิมพันรวมที่เลือกบน 25 เส้นมังกรโดยอัตโนมัติ',
      symbols: {
        WILD: { name: 'มังกรสวรรค์ Wild', tag: 'WILD' },
        SCATTER: { name: 'ฆ้องเบสวิหาร Scatter', tag: 'SCATTER' },
        CROWN: { name: 'มงกุฎมังกรจักรพรรดิ', tag: 'รางวัลสูง' },
        OWL: { name: 'กลองศึกไทโกะ', tag: 'รางวัลสูง' },
        SYNTH: { name: 'ไข่มุกมังกรสวรรค์', tag: 'รางวัลกลาง' },
        PRISM: { name: 'โคมคริสตัลเจดีย์', tag: 'รางวัลกลาง' },
        A: { name: 'อักษรรูนจักรพรรดิ A', tag: 'พื้นฐาน' },
        K: { name: 'อักษรรูนจักรพรรดิ K', tag: 'พื้นฐาน' },
        Q: { name: 'อักษรรูนจักรพรรดิ Q', tag: 'พื้นฐาน' },
        J: { name: 'อักษรรูนจักรพรรดิ J', tag: 'พื้นฐาน' },
      },
      features: {
        cascadeTitle: 'คอมโบสายฟ้า GPU และตัวคูณมังกร',
        cascadeDesc:
          'สัญลักษณ์ที่ชนะบน 25 เส้นมังกรจะระเบิดเป็นเปลวไฟสีทองเพื่อให้สัญลักษณ์ด้านบนหล่นลงมาแทนที่ต่อเนื่อง การชนะติดกันจะเพิ่มตัวคูณมังกร: x1 → x2 → x3 → x5 → x10 ในเกมหลัก และ x2 → x4 → x6 → x10 → x20 ในรอบฟรีสปิน',
        rageTitle: 'เกจพลังมังกร Dragon Rage และมังกรพ่นไฟไวลด์',
        rageDesc:
          'ทุกขั้นคอมโบจะปล่อยลูกแก้ววิญญาณมังกรเติมเกจ Dragon Rage ทีละ +25% เมื่อครบ 100% มังกรจะพ่นไฟพร้อมคลื่นช็อกเวฟ GLSL เปลี่ยน 2–4 ช่องสุ่มเป็นมังกรสวรรค์ Wild',
        freeSpinsTitle: 'รอบโบนัส Dragon Temple Free Spins (140 BPM)',
        freeSpinsDesc:
          'สะสมฆ้องเบสวิหาร Scatter ครบ 3 ใบขึ้นไปเพื่อเปิดฟรีสปิน 10 รอบในโหมดโอเวอร์ไดรฟ์ 140 BPM พร้อมตัวคูณสองเท่า x2–x20 และรับรอบเพิ่มได้ระหว่างโบนัส',
        passTitle: 'บัตรผ่าน Dragon Pass (75× เดิมพัน)',
        passDesc:
          'เปิดสิทธิ์เข้าสู่รอบ Dragon Temple Free Spins 10 รอบได้ทันทีในราคา 75× เดิมพันรวม โดยการันตีฆ้องวิหาร Scatter ครบ 3 ใบขึ้นไป',
        tiersTitle: 'ระดับการฉลองรางวัล Dragon Win Tiers',
        tiersDesc:
          'Dragon Combo (< 5× เดิมพัน) • Imperial Win (≥ 5× เดิมพัน) • Celestial Mega (≥ 15× เดิมพัน) • Dragon Overdrive (≥ 35× เดิมพัน)',
      },
    },
  },
  detailStage: {
    backToGames: 'กลับหน้ารวมเกม',
    fullScreen: 'เต็มหน้าจอ',
    exitFullscreen: 'ออกเต็มจอ',
    maxWin: 'รางวัลสูงสุด',
    volatility: 'ความผันผวน',
    specsTitle: 'ข้อมูลจำเพาะของเกม',
    highlightsTitle: 'จุดเด่นและฟีเจอร์หลัก',
    specFeature: 'ฟีเจอร์เด่น',
    specPanel: 'ขนาดกระดาน',
    specPaylines: 'วิธีชนะ / เพย์ไลน์',
    specRtp: 'ค่า RTP',
    specDisplay: 'การแสดงผล',
  },
  trinity: {
    title: 'GOLDEN TRINITY FORTUNE',
    shortTitle: 'GOLDEN TRINITY',
    engineBadge: 'PIXIJS v8 · 243 วิธีชนะ',
    engineBadgeShort: 'PIXIJS v8',
    baseWinLabel: 'รางวัลพื้นฐาน',
    collectLabel: 'สะสมพลัง',
    vaultSwitchHint: 'ซิงค์คลังตามยอดเดิมพัน',
    oneLeftBadge: 'อีก 1 เดียว!',
    awakenedBadge: 'ปลุกพลัง!',
    freeSpinsLeft: 'ฟรีสปินคงเหลือ',
    bonusTotalWin: 'รางวัลโบนัสรวม',
    anteLabel: 'บูสต์ +25%',
    anteTitle: 'TRINITY BOOST (+25% เดิมพัน)',
    buyLabel: 'ซื้อ 100×',
    buyTitle: 'ซื้อโบนัส TRINITY (100× เดิมพัน)',
    buyDesc:
      'เข้าสู่โหมดปลุกพลังเทพผู้พิทักษ์ทันทีที่ 100× เดิมพันรวม การันตีพลังประสานคู่หรือฟรีสปินไตรเทพ',
    buyConfirm: 'เปิดโบนัสไตรเทพทันที',
    guardians: {
      guardian_gold: { name: 'จักรพรรดิทองคำ', rewardShort: 'คลังเหรียญทอง' },
      guardian_jade: { name: 'เทพธิดาหยกมรกต', rewardShort: '10 ฟรีสปิน' },
      guardian_crimson: { name: 'มังกรเพลิงทับทิม', rewardShort: 'คูณ ×3–×10' },
    },
    jackpots: {
      MINI: 'มินิ',
      MINOR: 'ไมเนอร์',
      MAJOR: 'เมเจอร์',
      GRAND: 'แกรนด์',
    },
    winTiers: {
      BIG: 'รางวัลใหญ่จักรพรรดิ',
      MEGA: 'เมก้าวินสวรรค์',
      EUPHORIA: 'แกรนด์ไตรเทพทองคำ',
    },
    rules: {
      title: 'กติกาและตารางจ่าย GOLDEN TRINITY',
      subtitle: '5×3 · 243 วิธีชนะ · สะสมเทพแยกตามระดับเบทอย่างโปร่งใส · สูงสุด 10,000×',
      tabPaytable: 'ตารางจ่าย 243 วิธี',
      tabGuardians: '3 เทพและการทบแต้ม',
      tabOdds: 'โอกาสคลังทองและประสานพลัง',
      carryoverTitle: 'ระบบเป้าหมายคงที่และทบแต้มส่วนเกินอย่างยุติธรรม',
      carryoverBody:
        'เทพแต่ละองค์มีเป้าหมายคงที่ชัดเจน (ทอง 15, หยก 12, ทับทิม 18) เก็บแยกตามระดับเดิมพัน หากสะสมเกินเป้า ส่วนเกินจะถูกทบไปรอบถัดไป (เช่น 14 + 3 = ปลุกพลัง + ทบ 2 แต้ม) และรีเซ็ตเฉพาะองค์ที่ทำงานเท่านั้น',
      vaultOddsTitle: 'อัตราส่วนรางวัลคลังเหรียญทองจักรพรรดิ',
      synergyTitle: 'โบนัสพลังประสานคู่และไตรเทพ (TRIPLE TRINITY)',
    },
    director: {
      title: 'แผงพรีเซนต์ GOLDEN TRINITY',
      subtitle: 'คิวผลลัพธ์แม่นยำครบทุกเคส CASE 01–07',
    },
  },
};

export const I18N: Record<Locale, TranslationDictionary> = {
  en,
  th,
};

export function getDictionary(locale: Locale): TranslationDictionary {
  return I18N[locale] ?? I18N.en;
}

export function formatCredits(amount: number, locale: Locale = 'en'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat(locale === 'th' ? 'th-TH' : 'en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatCompactTime(timestamp: number, locale: Locale = 'en'): string {
  return new Intl.DateTimeFormat(locale === 'th' ? 'th-TH' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date(timestamp));
}
