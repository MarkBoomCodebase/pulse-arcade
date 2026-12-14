import type { GameCatalogEntry } from './contracts';

export const SANTA_COUNTDOWN_URL = 'https://santa-countdown-2027.thebizinside-6552.chatgpt.site';

export const GAME_CATALOG: readonly GameCatalogEntry[] = [
  {
    id: 'aetherland',
    code: 'PLS-001',
    status: 'live',
    category: 'festival',
    isWebgl3d: true,
    title: 'AETHERLAND: MAIN STAGE',
    subtitle: 'Fantasy EDM Festival 3D Cascading Slot',
    subtitleTh: 'สล็อต 3 มิติเทศกาลดนตรี EDM แฟนตาซีแบบคอมโบต่อเนื่อง',
    rtp: '96.7%',
    volatility: 'Medium-High',
    volatilityTh: 'ปานกลาง-สูง',
    grid: '5×3',
    paylines: '25 Energy Beams',
    maxMultiplier: 'x20 Drop',
    accentColor: '#FFB830',
    thumbnail: '/assets/thumbnails/aetherland.jpg',
    bpm: 128,
    routePath: '/play/aetherland',
    features: [
      'Cascading Tumble & progressive Drop Multiplier (x1–x20)',
      'Hype Meter charging Encore Laser Strike Wilds',
      'Festival Drop Free Spins (138 BPM Midnight Mode)',
      'VIP Stage Pass direct entry (75× wager)',
      '3 Beat-Synced articulated 3D Festival Characters',
    ],
    featuresTh: [
      'คอมโบ Cascading Tumble พร้อมตัวคูณ Drop Multiplier (x1–x20)',
      'เกจ Hype Meter สะสมพลังยิงไวลด์ Encore Laser Strike',
      'โบนัส Festival Drop Free Spins (โหมดมิดไนท์ 138 BPM)',
      'VIP Stage Pass เข้าสู่รอบฟรีสปินทันที (75× เดิมพัน)',
      'ตัวละคร 3 มิติ 3 ตัวเต้นซิงค์ตามจังหวะ Beat Clock แบบเรียลไทม์',
    ],
    descriptionEn:
      'Step under the luminous botanical truss arch of AETHERLAND: MAIN STAGE. Three articulated 3D performers react to every 128/138 BPM beat as 25 laser Energy Beams trigger Cascading Tumbles, escalating Drop Multipliers, Encore Laser Strike wilds, and Midnight Free Spins.',
    descriptionTh:
      'ก้าวเข้าสู่เวทีหลักแห่ง AETHERLAND: MAIN STAGE ท่ามกลางซุ้มไฟคอนเสิร์ตสุดตระการตา พบกับ 3 ตัวละคร 3 มิติที่เต้นซิงค์ทุกจังหวะ 128/138 BPM พร้อมเส้นแสง Energy Beams 25 ไลน์ คอมโบ Cascading Tumble ตัวคูณสะสม เลเซอร์ไวลด์ และรอบฟรีสปินโหมดมิดไนท์',
  },
  {
    id: 'santa-countdown',
    code: 'PLS-002',
    status: 'live',
    category: 'holiday',
    isWebgl3d: true,
    title: 'SANTA COUNTDOWN 2027',
    subtitle: 'Interactive 3D · Holiday Special',
    subtitleTh: 'นับถอยหลัง 3 มิติ · สเปเชียลเทศกาลคริสต์มาส',
    rtp: 'LIVE WEBGL',
    volatility: 'Interactive 3D',
    volatilityTh: 'อินเทอร์แอคทีฟ 3 มิติ',
    grid: '3D STAGE',
    paylines: 'HOLIDAY SPECIAL',
    maxMultiplier: 'PLAYABLE NOW',
    accentColor: '#00F0FF',
    thumbnail: '/assets/thumbnails/santa-countdown.jpg',
    routePath: '/play/santa-countdown',
    externalUrl: SANTA_COUNTDOWN_URL,
    features: [
      'Live interactive 3D holiday countdown & festive arcade showcase',
      'Embedded PULSE ARCADE stage wrapper with one-click fullscreen',
      'Direct standalone external tab launch for universal compatibility',
    ],
    featuresTh: [
      'เวทีนับถอยหลัง 3 มิติและอาร์เคดเทศกาลคริสต์มาสแบบอินเทอร์แอคทีฟ',
      'กรอบเปิดเล่นใน PULSE ARCADE พร้อมโหมดเต็มจอในคลิกเดียว',
      'รองรับการเปิดแท็บใหม่โดยตรงเพื่อความเข้ากันได้ทุกเบราว์เซอร์',
    ],
    descriptionEn:
      'Festive interactive 3D countdown and holiday arcade showcase integrated live into PULSE ARCADE. Launch directly inside the embedded stage wrapper with fullscreen toggle or open in a dedicated browser tab.',
    descriptionTh:
      'อาร์เคดและเวทีนับถอยหลัง 3 มิติธีมเทศกาลคริสต์มาสที่เปิดให้เล่นสดบน PULSE ARCADE สามารถเข้าเล่นภายในกรอบเวทีพร้อมโหมดเต็มจอ หรือเปิดในแท็บเบราว์เซอร์ใหม่ได้ทันที',
  },
  {
    id: 'neon-drift',
    code: 'PLS-003',
    status: 'live',
    category: 'racing',
    isWebgl3d: true,
    title: 'NEON DRIFT TURBO',
    subtitle: 'Midnight Hyper-Drift 3D 5×4 Slot',
    subtitleTh: 'สล็อตดริฟต์ 3 มิติ 5×4 ไฮเปอร์เอ็กซ์เพรสเวย์',
    rtp: '96.5%',
    volatility: 'High',
    volatilityTh: 'สูง',
    grid: '5×4',
    paylines: '40 Drift Beams',
    maxMultiplier: 'x50 Nitro',
    accentColor: '#00F0FF',
    thumbnail: '/assets/thumbnails/neon-drift.jpg',
    bpm: 134,
    routePath: '/play/neon-drift',
    features: [
      '5×4 40 Drift Beams with Gear-Shift Cascades up to x50 NITRO',
      'Slipstream Expanding NOS Wilds blasting full 4-row reels',
      'Tandem Reel Sync locking adjacent columns door-to-door',
      'Apex Checkpoint Free Spins (144 BPM Hyper-Tunnel, persistent Gear)',
      '3D Fantasy Sky-Expressway with APEX-ZERO & PHANTOM-GT hypercars',
    ],
    featuresTh: [
      'กระดาน 5×4 พร้อม 40 เส้นดริฟต์และคอมโบเปลี่ยนเกียร์สูงสุด x50 NITRO',
      'ไวลด์ไนตรัส Slipstream ขยายเต็มรีล 4 แถวพร้อมเปลวไฟบูสต์',
      'ระบบ Tandem Reel Sync ล็อกรีลคู่ให้สัญลักษณ์ตรงกันทั้งแถบ',
      'รอบฟรีสปิน Apex Checkpoint (โหมดไฮเปอร์อุโมงค์ 144 BPM เกียร์สะสมไม่รีเซ็ต)',
      'สนามลอยฟ้า 3 มิติพร้อมรถดริฟต์ APEX-ZERO & PHANTOM-GT และเสียงท่อเทอร์โบคำราม',
    ],
    descriptionEn:
      'Tear across the fantasy midnight sky-expressway in APEX-ZERO alongside rival PHANTOM-GT. Fire 5×4 40 Drift Beams, shift gears up to x50 NITRO, ignite Slipstream Expanding NOS Wilds and Tandem Reel Sync, backed by roaring procedural turbo exhaust and 134/144 BPM Drift-Phonk audio.',
    descriptionTh:
      'ซิ่งดริฟต์ทะลุทางด่วนลอยฟ้ายามค่ำคืนด้วย APEX-ZERO เคียงข้างคู่แข่ง PHANTOM-GT บนกระดาน 5×4 40 เส้นดริฟต์ เปลี่ยนเกียร์คอมโบสูงสุด x50 NITRO ระเบิดไวลด์ขยาย Slipstream NOS และ Tandem Reel Sync พร้อมเสียงเครื่องยนต์เทอร์โบคำรามและจังหวะดริฟต์โฟงค์ 134/144 BPM',
  },
  {
    id: 'solaris-relic',
    code: 'PLS-004',
    status: 'coming_soon',
    category: 'fantasy',
    title: 'SOLARIS RELIC',
    subtitle: 'Astral Clockwork Temple Cluster Module',
    subtitleTh: 'เกมโมดูลวิหารนาฬิกาสุริยะระบบคลัสเตอร์',
    rtp: '96.6% (Target)',
    volatility: 'Medium-High',
    volatilityTh: 'ปานกลาง-สูง',
    grid: '6×5',
    paylines: 'Cluster Pays',
    maxMultiplier: 'x25 Eclipse',
    accentColor: '#FFB830',
    thumbnail: '/assets/thumbnails/solaris-relic.jpg',
    bpm: 120,
    features: [
      '6×5 Orbital Cluster Cascades with radial shockwaves',
      'Solar Dial Multiplier Rings locking across active cells',
      'Eclipse Free Spins transforming relic tiles into super symbols',
    ],
    featuresTh: [
      'ระบบคอมโบคลัสเตอร์ 6×5 พร้อมคลื่นกระแทกวงแหวนสุริยะ',
      'วงแหวนตัวคูณหน้าปัดสุริยะล็อกตำแหน่งบนกระดาน',
      'รอบฟรีสปินสุริยุปราคาเปลี่ยนสัญลักษณ์เป็นรูปแบบพิเศษ',
    ],
    descriptionEn:
      'Upcoming celestial clockwork Game Module demonstrating how PULSE ARCADE scales beyond line slots into 6×5 cluster mechanics while sharing the unified Virtual Wallet, bilingual i18n layer, and white-label Operator shell.',
    descriptionTh:
      'เกมโมดูลธีมวิหารนาฬิกาสุริยะที่แสดงศักยภาพการขยายสู่ระบบคลัสเตอร์ 6×5 บนแพลตฟอร์ม PULSE ARCADE โดยใช้ Virtual Wallet กลาง ระบบสองภาษา และโครงสร้างไวท์เลเบลชุดเดียวกัน',
  },
  {
    id: 'cyber-koi',
    code: 'PLS-005',
    status: 'coming_soon',
    category: 'fantasy',
    title: 'CYBER KOI FORTUNE',
    subtitle: 'Holographic Neo-Lantern 243-Ways Module',
    subtitleTh: 'เกมโมดูลปลาคาร์ฟไซเบอร์โคมไฟโฮโลแกรม 243 วิธีชนะ',
    rtp: '96.8% (Target)',
    volatility: 'Medium',
    volatilityTh: 'ปานกลาง',
    grid: '5×3',
    paylines: '243 Ways',
    maxMultiplier: 'x30 Lotus',
    accentColor: '#00F0FF',
    thumbnail: '/assets/thumbnails/cyber-koi.jpg',
    bpm: 124,
    features: [
      '243 Ways Holographic Koi collector orbs charging lotus multipliers',
      'Twin Lantern Respin Lock holding golden koi frames',
      'Neon Pond Free Spins with synchronized rippling wild trails',
    ],
    featuresTh: [
      'ระบบ 243 วิธีชนะพร้อมลูกแก้วปลาคาร์ฟสะสมตัวคูณดอกบัว',
      'โคมไฟคู่ล็อกรีสปินเมื่อปรากฏกรอบปลาคาร์ฟทองคำ',
      'รอบฟรีสปินบ่อน้ำนีออนพร้อมเส้นแสงไวลด์ต่อเนื่อง',
    ],
    descriptionEn:
      'Upcoming holographic lantern sanctuary Game Module crafted for portrait mobile sessions. Showcases 243-Ways math and fluid aquatic neon choreography inside the shared PULSE ARCADE platform shell.',
    descriptionTh:
      'เกมโมดูลธีมบ่อปลาคาร์ฟโคมไฟโฮโลแกรมที่ออกแบบมาเพื่อหน้าจอมือถือแนวตั้ง แสดงศักยภาพระบบ 243 วิธีชนะและวิชวลนีออนสุดพลิ้วไหวบนโครงสร้าง PULSE ARCADE',
  },
  {
    id: 'dragon-bass',
    code: 'PLS-006',
    status: 'coming_soon',
    category: 'festival',
    title: 'DRAGON BASS TEMPLE',
    subtitle: 'Celestial Pyro-Festival 4,096-Ways Module',
    subtitleTh: 'เกมโมดูลวิหารมังกรเบสเทศกาล 4,096 วิธีชนะ',
    rtp: '96.7% (Target)',
    volatility: 'High',
    volatilityTh: 'สูง',
    grid: '6×4',
    paylines: '4,096 Ways',
    maxMultiplier: 'x40 Dragon',
    accentColor: '#FFB830',
    thumbnail: '/assets/thumbnails/dragon-bass.jpg',
    bpm: 130,
    features: [
      '6×4 4,096-Ways cascades synced to 130 BPM tribal-bass drops',
      'Ascending Dragon Flame Wilds sweeping across center reels',
      'Temple Pyro Free Spins with escalating x40 Dragon multiplier meter',
    ],
    featuresTh: [
      'กระดาน 6×4 แบบ 4,096 วิธีชนะซิงค์จังหวะเบสเทศกาล 130 BPM',
      'มังกรเพลิงไวลด์กวาดผ่านรีลกลางพร้อมเอฟเฟกต์พลุ',
      'รอบฟรีสปินวิหารเพลิงพร้อมตัวคูณมังกรสูงสุด x40',
    ],
    descriptionEn:
      'Upcoming 6×4 festival temple spectacle pairing mythical golden dragon pyrotechnics with 4,096-Ways cascading reel math and beat-synced 130 BPM stage acoustics.',
    descriptionTh:
      'เกมโมดูลกระดาน 6×4 แนวเทศกาลมังกรทองคำ ผสานพลุไฟวิหารศักดิ์สิทธิ์เข้ากับระบบ 4,096 วิธีชนะและจังหวะดนตรีเบส 130 BPM',
  },
  {
    id: 'cosmic-vault',
    code: 'PLS-007',
    status: 'coming_soon',
    category: 'cyber',
    title: 'COSMIC LASER VAULT',
    subtitle: 'Zero-G Orbital Hold & Win Vault Module',
    subtitleTh: 'เกมโมดูลตู้เซฟเลเซอร์อวกาศระบบ Hold & Win',
    rtp: '96.4% (Target)',
    volatility: 'High',
    volatilityTh: 'สูง',
    grid: '5×3',
    paylines: 'Hold & Win',
    maxMultiplier: 'x100 Vault',
    accentColor: '#FF6CA4',
    thumbnail: '/assets/thumbnails/cosmic-vault.jpg',
    bpm: 126,
    features: [
      'Laser-Grid Vault Lock & Respin collecting high-value core orbs',
      'Orbital Multiplier Satellites boosting locked prizes up to x100',
      'Zero-G Security Breach bonus unlocking four vault jackpot tiers',
    ],
    featuresTh: [
      'ระบบ Hold & Win ล็อกลูกแก้วพลังงานกลางโครงข่ายเลเซอร์',
      'ดาวเทียมตัวคูณวงโคจรเพิ่มมูลค่ารางวัลสูงสุด x100',
      'โบนัสเจาะตู้เซฟไร้แรงโน้มถ่วงปลดล็อกแจ็คพอต 4 ระดับ',
    ],
    descriptionEn:
      'Upcoming high-volatility Hold & Win cyber-vault Game Module engineered for intense respin suspense, glowing security laser grids, and x100 cosmic vault multipliers.',
    descriptionTh:
      'เกมโมดูลแนว Hold & Win ความผันผวนสูงในสถานีตู้เซฟอวกาศ โดดเด่นด้วยโครงข่ายเลเซอร์และการสะสมลูกแก้วลุ้นตัวคูณสูงสุด x100',
  },
  {
    id: 'phantom-heist',
    code: 'PLS-008',
    status: 'coming_soon',
    category: 'cyber',
    title: 'PHANTOM TOKYO HEIST',
    subtitle: 'Cyber-Noir Expanding Reels Skyline Module',
    subtitleTh: 'เกมโมดูลโจรกรรมไซเบอร์โตเกียวรีลขยายแนวตั้ง',
    rtp: '96.6% (Target)',
    volatility: 'Medium-High',
    volatilityTh: 'ปานกลาง-สูง',
    grid: '5×4',
    paylines: 'Expanding Reels',
    maxMultiplier: 'x35 Stealth',
    accentColor: '#39FF88',
    thumbnail: '/assets/thumbnails/phantom-heist.jpg',
    bpm: 132,
    features: [
      'Dynamic Expanding Reels unlocking extra skyline rows on stealth streaks',
      'EMP Grid Hacker converting low symbols into neon wild clusters',
      'Rooftop Getaway Free Spins at 132 BPM with sticky stealth multipliers',
    ],
    featuresTh: [
      'ระบบรีลขยายแนวตั้งปลดล็อกแถวเพิ่มเติมเมื่อคอมโบต่อเนื่อง',
      'ฟีเจอร์ EMP แฮ็กกระดานเปลี่ยนสัญลักษณ์พื้นฐานเป็นกลุ่มไวลด์',
      'รอบฟรีสปินหลบหนีบนดาดฟ้า 132 BPM พร้อมตัวคูณสเตลธ์ติดหนึบ',
    ],
    descriptionEn:
      'Upcoming cyber-noir heist Game Module set across rain-slicked Tokyo megatowers, combining dynamically expanding 5×4 reels, EMP wild hacks, and 132 BPM electronic tension.',
    descriptionTh:
      'เกมโมดูลแนวไซเบอร์นัวร์กลางมหานครโตเกียวยามค่ำคืน ผสานระบบรีลขยายแนวตั้ง 5×4 ฟีเจอร์แฮ็กไวลด์ EMP และจังหวะอิเล็กทรอนิกส์ 132 BPM',
  },
];

export const FLAGSHIP_GAME: GameCatalogEntry = GAME_CATALOG[0];

export const SANTA_COUNTDOWN_GAME: GameCatalogEntry = GAME_CATALOG[1];

export const NEON_DRIFT_GAME: GameCatalogEntry = GAME_CATALOG[2];

export const LIVE_GAMES: readonly GameCatalogEntry[] = GAME_CATALOG.filter(
  (entry) => entry.status === 'live',
);

export const WEBGL_GAMES: readonly GameCatalogEntry[] = GAME_CATALOG.filter(
  (entry) => Boolean(entry.isWebgl3d),
);

export const HUB_SHELF_GAMES: readonly GameCatalogEntry[] = GAME_CATALOG.slice(1);

export const SHELF_GAMES: readonly GameCatalogEntry[] = HUB_SHELF_GAMES;

export const UPCOMING_GAMES: readonly GameCatalogEntry[] = GAME_CATALOG.filter(
  (entry) => entry.status === 'coming_soon',
);

export function getCatalogEntry(id: string): GameCatalogEntry | undefined {
  return GAME_CATALOG.find((entry) => entry.id === id);
}
