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
    id: 'dragon-bass',
    code: 'PLS-006',
    status: 'live',
    category: 'festival',
    isWebgl3d: true,
    title: 'DRAGON BASS TEMPLE',
    subtitle: 'PixiJS v8 GPU Celestial Dragon 5×3 Slot',
    subtitleTh: 'สล็อตมังกรสวรรค์ 5×3 เอนจิน PixiJS v8 GPU',
    rtp: '96.7%',
    volatility: 'Medium-High',
    volatilityTh: 'ปานกลาง-สูง',
    grid: '5×3',
    paylines: '25 Dragon Lines',
    maxMultiplier: 'x20 Dragon',
    accentColor: '#FFB830',
    thumbnail: '/assets/thumbnails/dragon-bass.jpg',
    bpm: 130,
    routePath: '/play/dragon-bass',
    features: [
      'PixiJS v8 GPU Engine with Studio Key-Art Jewel Symbols & motion-blur reels',
      '2.5D breathing Celestial Dragon mesh with live GLSL shockwave distortion',
      'Dragon Rage charging Dragon Breath Wilds across 25 Dragon Lines',
      'Temple Free Spins (140 BPM Overdrive with x2–x20 Dragon Multipliers)',
      '130/140 BPM Taiko War-Drum & Pentatonic Guzheng EDM Audio Engine',
    ],
    featuresTh: [
      'เอนจิน PixiJS v8 GPU พร้อมสัญลักษณ์อัญมณีคีย์อาร์ตระดับสตูดิโอและโมชันเบลอจริง',
      'มังกรสวรรค์ 2.5D หายใจตามจังหวะพร้อมเชเดอร์ GLSL ช็อกเวฟบิดเบือนแสง',
      'เกจ Dragon Rage ชาร์จมังกรพ่นไฟไวลด์บน 25 เส้นมังกร',
      'รอบฟรีสปิน Temple Free Spins (โหมดโอเวอร์ไดรฟ์ 140 BPM ตัวคูณ x2–x20)',
      'เสียงกลองไทโกะและกู่เจิง EDM 130/140 BPM ซิงค์จังหวะ Beat Clock',
    ],
    descriptionEn:
      'Command the PixiJS v8 GPU Dragon Temple with Studio Key-Art jewel symbols, a 2.5D breathing Celestial Dragon, custom GLSL shockwave distortion, Dragon Breath Wilds, and thunderous 130/140 BPM Taiko-Guzheng EDM audio.',
    descriptionTh:
      'ปลุกพลังวิหารมังกรด้วยเอนจิน PixiJS v8 GPU อัญมณีคีย์อาร์ตระดับสตูดิโอ มังกรสวรรค์ 2.5D หายใจตามจังหวะ เชเดอร์ GLSL ช็อกเวฟ มังกรพ่นไฟไวลด์ และซาวด์กลองไทโกะผสานกู่เจิง EDM 130/140 BPM',
  },
  {
    id: 'cyber-koi',
    code: 'PLS-005',
    status: 'live',
    category: 'fantasy',
    isWebgl3d: true,
    title: 'CYBER KOI FORTUNE',
    subtitle: 'PixiJS v8 5×4 · 1,024 Ways Gold-Wild Slot',
    subtitleTh: 'สล็อตปลาคาร์ฟไซเบอร์ 5×4 · 1,024 วิธี กรอบทองแปลง Wild',
    rtp: '96.8%',
    volatility: 'Medium-High',
    volatilityTh: 'ปานกลาง-สูง',
    grid: '5×4',
    paylines: '1,024 Ways',
    maxMultiplier: 'x10 Gold Wild',
    accentColor: '#00F0FF',
    thumbnail: '/assets/thumbnails/cyber-koi.jpg',
    bpm: 124,
    routePath: '/play/cyber-koi',
    features: [
      '5×4 1,024 Ways-to-Win on PixiJS v8 GPU with Studio Key-Art Mahjong tiles',
      'Gold-Plated tiles on Reels 2–4 morph IN PLACE into Cyber Lotus WILDs on win',
      'Progressive Cascade Multiplier Ribbon (x1–x5 Base / x2–x10 Free Spins)',
      'Neon Pond Free Spins with 100% Gold-Plated Center Reel 3 + KOI BOOST +25% Ante Bet',
      '2.5D Swimming Twin Cyber Koi MeshPlane, GLSL Water-Ripple Shader & 124/134 BPM Koto-Synthwave Audio',
    ],
    featuresTh: [
      'กระดาน 5×4 ระบบ 1,024 วิธีชนะบนเอนจิน PixiJS v8 GPU พร้อมไพ่นกกระจอกคีย์อาร์ต',
      'สัญลักษณ์กรอบทองบนรีล 2–4 ชนะแล้วไม่หาย แปลงร่างเป็น CYBER LOTUS WILD ทันที',
      'แถบตัวคูณคอมโบสะสม (x1–x5 รอบปกติ / x2–x10 รอบฟรีสปิน)',
      'ฟรีสปินบ่อน้ำนีออนการันตีรีล 3 กรอบทอง 100% พร้อมปุ่ม KOI BOOST +25% เพิ่มโอกาสเข้าโบนัส 2×',
      'ปลาคาร์ฟคู่โฮโลแกรม 2.5D ว่ายตามจังหวะ เชเดอร์คลื่นน้ำ GLSL และซาวด์โกโตะ-ซินธ์เวฟ 124/134 BPM',
    ],
    descriptionEn:
      'Dive into the midnight Neo-Kyoto Cyber Koi Sanctuary powered by PixiJS v8. Trigger 1,024-Ways cascades where Gold-Plated tiles on Reels 2–4 morph into Cyber Lotus Wilds, boost scatter odds with KOI BOOST +25%, and unlock 100% Gold Reel 3 in Neon Pond Free Spins.',
    descriptionTh:
      'ดำดิ่งสู่บ่อปลาคาร์ฟโฮโลแกรมนีโอเกียวโตบนเอนจิน PixiJS v8 ลุ้นคอมโบ 1,024 วิธีชนะที่ไพ่กรอบทองบนรีล 2–4 แปลงเป็น Cyber Lotus Wild ทันที พร้อมปุ่ม KOI BOOST +25% และรีล 3 กรอบทอง 100% ในรอบฟรีสปิน',
  },
  {
    id: 'bangkok-afterdark',
    code: 'PLS-009',
    status: 'live',
    category: 'racing',
    isWebgl3d: true,
    title: 'BANGKOK AFTERDARK',
    subtitle: 'Midnight Bangkok · Night Ride',
    subtitleTh: 'กรุงเทพยามดึก · ไนต์ไรด์',
    grid: '5×3',
    paylines: '20 Lines',
    maxMultiplier: '×10 Combo',
    accentColor: '#ff84b1',
    thumbnail: '/assets/thumbnails/bangkok-afterdark.jpg',
    routePath: '/play/bangkok-afterdark',
    rtp: 'Demo',
    volatility: 'Demo',
    volatilityTh: 'ทดลองเล่น',
    features: [
      '20 paylines and cascading multipliers up to ×5 or ×10 on free spins',
      'Three or more Scatter masks unlock five double-win free spins',
      'Collect six tuk-tuks to place a Wild in one of three lanes',
    ],
    featuresTh: [
      '20 เส้นจ่าย คอมโบสูงสุด ×5 และ ×10 ในฟรีสปิน',
      'ยักษ์สแกตเตอร์ 3 ตัวขึ้นไป เปิดฟรีสปิน 5 รอบ คูณสองทุกเส้น',
      'สะสมตุ๊กตุ๊ก 6 คันเพื่อเลือกวาง WILD ฟรีในหนึ่งในสามแถว',
    ],
    descriptionEn: 'Spin the reels under the neon lights of Bangkok. Find three masks for a Night Ride with doubled wins.',
    descriptionTh: 'หมุนรีลกลางแสงสีกรุงเทพฯ ตามหายักษ์ 3 ตัวเพื่อเข้าไนต์ไรด์และรับรางวัลสองเท่า',
  },
  {
    id: 'solaris-relic',
    code: 'PLS-004',
    status: 'live',
    category: 'fantasy',
    isWebgl3d: true,
    title: 'SOLARIS RELIC',
    subtitle: '3D Rigged Sun-God · 6×5 Pay-Anywhere ×500 Orbs',
    subtitleTh: 'สล็อตสุริยเทพ 3D · 6×5 แตกตรงไหนก็ได้ ลูกแก้วคูณ ×500',
    rtp: '96.6%',
    volatility: 'High',
    volatilityTh: 'สูง',
    grid: '6×5',
    paylines: 'Pay-Anywhere (8+)',
    maxMultiplier: '×500 Orbs',
    accentColor: '#FFB830',
    thumbnail: '/assets/thumbnails/solaris-relic.jpg',
    bpm: 124,
    routePath: '/play/solaris-relic',
    features: [
      '6×5 Pay-Anywhere (8+ matching anywhere) with Cascading Tumbles on PixiJS v8 GPU',
      'Live Three.js Rigged 3D Solaris Sun-God GLB slamming solar lightning onto the reels',
      'Celestial Multiplier Orbs (×2–×500) stacking permanently in 15 Eclipse Free Spins',
      'ElevenLabs Deity Voiceovers ("MULTIPLIER TIMES FIVE HUNDRED!") & Lyria Studio BGM',
      'SOLAR BOOST +25% Ante Bet, ECLIPSE PASS 100× Buy Feature & Slow-Mo Anticipation',
    ],
    featuresTh: [
      'กระดาน 6×5 แตกตรงไหนก็ได้ (8+ ช่อง) พร้อมคอมโบไหลต่อเนื่องบน PixiJS v8 GPU',
      'สุริยเทพ 3D Rigged โมเดลจริงลอยเหนือวิหาร ยิงสายฟ้าฟาดลงกระดานเมื่อลูกแก้วคูณแตก',
      'ลูกแก้วตัวคูณสุริยะ ×2 ถึง ×500 รวมตัวคูณสะสมถาวรไม่รีเซ็ตตลอด 15 ฟรีสปินสุริยุปราคา',
      'เสียงพากย์สุริยเทพ ElevenLabs จริง + เพลงสตูดิโอ Lyria 124 BPM + เอฟเฟกต์ฟ้าผ่าและเหรียญ',
      'ปุ่ม SOLAR BOOST +25% เพิ่มโอกาสฟรีสปิน 2×, ซื้อฟรีสปิน 100× และจังหวะสโลว์ลุ้นระทึก',
    ],
    descriptionEn:
      'Command the Astral Sun-Temple in SOLARIS RELIC — powered by a live rigged 3D Solaris Deity (Three.js GLB), PixiJS v8 6×5 Pay-Anywhere reels, ×2–×500 Celestial Multiplier Orbs, ElevenLabs voiceovers, and studio orchestral-EDM audio.',
    descriptionTh:
      'ปลุกพลังวิหารสุริยเทพใน SOLARIS RELIC มาพร้อมโมเดลสุริยเทพ 3D Rigged เคลื่อนไหวสด, กระดาน 6×5 แตกตรงไหนก็ได้บน PixiJS v8, ลูกแก้วตัวคูณสูงสุด ×500, เสียงพากย์ ElevenLabs และเพลงสตูดิโอจัดเต็ม',
  },
  {
    id: 'cosmic-vault',
    code: 'PLS-007',
    status: 'live',
    isWebgl3d: true,
    routePath: '/play/cosmic-vault',
    category: 'cyber',
    title: 'COSMIC LASER VAULT',
    subtitle: 'Zero-G Orbital Hold & Win Vault Module',
    subtitleTh: 'เกมโมดูลตู้เซฟเลเซอร์อวกาศระบบ Hold & Win',
    rtp: '96.4%',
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
      'Lock six star cores or land three keys to open the orbital vault. Every new lock restores three free respins.',
    descriptionTh:
      'สะสมแกนดาว 6 ดวงหรือกุญแจ 3 ดอกในรอบเดียวเพื่อเปิดตู้ ทุกครั้งที่ล็อกเพิ่มจะได้รีสปินฟรีกลับมา 3 ครั้ง',
  },
  {
    id: 'golden-trinity',
    code: 'PLS-008',
    status: 'live',
    category: 'fantasy',
    isWebgl3d: true,
    title: 'GOLDEN TRINITY FORTUNE',
    subtitle: 'PixiJS v8 · 3-Guardian Honest Collection · 243 Ways',
    subtitleTh: 'สล็อตไตรเทพทองคำ PixiJS v8 · สะสม 3 เทพโปร่งใส · 243 วิธีชนะ',
    rtp: '96.3%',
    volatility: 'Medium-High',
    volatilityTh: 'ปานกลาง-สูง',
    grid: '5×3',
    paylines: '243 Ways',
    maxMultiplier: '10,000× Max',
    accentColor: '#FFB830',
    thumbnail: '/assets/thumbnails/golden-trinity.jpg',
    bpm: 126,
    routePath: '/play/golden-trinity',
    features: [
      '3-Guardian Honest Fixed-Threshold Collection (Gold 15 · Jade 12 · Crimson 18) with Surplus Carryover',
      'Per-Bet Isolated Vault Persistence saving each Bet Level independently across reloads',
      'Dual Synergy & Triple Trinity Awakening combining Coin Vault, Expanding Jade Wilds & ×3–×15 Overdrive',
      '4-Tier Imperial Jackpots (MINI 20× · MINOR 50× · MAJOR 250× · GRAND 5,000×) up to 10,000× Cap',
      'PixiJS v8 Living 3-Guardian Arena, Quadratic Bezier Collection Trails, ElevenLabs VOs & 126/138 BPM Audio',
    ],
    featuresTh: [
      'ระบบสะสมพลัง 3 เทพเป้าหมายคงที่ (ทอง 15 · หยก 12 · ทับทิม 18) พร้อมทบแต้มส่วนเกินอย่างโปร่งใส',
      'แยกคลังสะสมตามระดับเดิมพันและบันทึกอัตโนมัติ ไม่สูญหายเมื่อสลับเบทหรือรีเฟรชหน้า',
      'โบนัสพลังประสานคู่และไตรเทพ (Triple Trinity) รวมคลังเหรียญทอง, ไวลด์ขยายหยก และตัวคูณ ×3–×15',
      'แจ็คพอตจักรพรรดิ 4 ระดับ (MINI 20× · MINOR 50× · MAJOR 250× · GRAND 5,000×) เพดานสูงสุด 10,000×',
      'เวที 3 เทพ PixiJS v8 เคลื่อนไหวสด พร้อมลำแสงโค้งสะสมพลัง เสียงพากย์ ElevenLabs และดนตรี 126/138 BPM',
    ],
    descriptionEn:
      'Awaken Aurelius, Jadeia, and Ignis in GOLDEN TRINITY FORTUNE — a 5×3 243-Ways PixiJS v8 flagship combining honest fixed-threshold per-bet collection, surplus carryover, Dual & Triple Trinity synergies, 4-tier imperial jackpots up to 5,000×, and studio ElevenLabs voiceovers.',
    descriptionTh:
      'ปลุกพลังสามเทพผู้พิทักษ์ใน GOLDEN TRINITY FORTUNE สล็อต 5×3 243 วิธีชนะบนเอนจิน PixiJS v8 ที่ผสานระบบสะสมเป้าหมายคงที่แยกตามระดับเดิมพัน ทบแต้มส่วนเกินอัตโนมัติ พลังประสานคู่และไตรเทพ แจ็คพอต 4 ระดับสูงสุด 5,000× และเสียงพากย์สตูดิโอ ElevenLabs',
  },
  {
    id: 'beanstalk-fortune',
    code: 'PLS-010',
    status: 'live',
    category: 'fantasy',
    isWebgl3d: true,
    title: 'BEANSTALK FORTUNE',
    subtitle: '2.5D Storybook 3-Pot Hold & Win · Grand Sky Wheel',
    subtitleTh: 'สล็อตนิทานต้นถั่ววิเศษ 2.5D · โบนัส 3 กระถาง & กงล้อแกรนด์สกาย',
    rtp: '96.5%',
    volatility: 'High',
    volatilityTh: 'สูง',
    grid: '5×3',
    paylines: '25 Storybook Lines',
    maxMultiplier: '5,000× Grand',
    accentColor: '#FFD25A',
    thumbnail: '/assets/thumbnails/beanstalk-fortune.jpg',
    bpm: 112,
    routePath: '/play/beanstalk-fortune',
    features: [
      '3 Evolving Storybook Pots (Sprout → Vine Cottage → Golden Cloud Castle) with silky 60fps 2.5D motion',
      'Stackable 3-Pot Powers: Gold ×2/×3 Boosts, Emerald 4-Respin Reset & Crimson Collector + Grand Sky Wheel',
      'Manual-Tap 15-Cell Hold & Win Bonus with final-life slow-mo suspense & 15/15 5,000× GRAND Jackpot',
      'Interactive 10-Wedge Manual Grand Sky Wheel awarding MINI / MINOR / MAJOR / SUPER / GRAND or ×2 ALL COINS',
      'Direct Bonus Buy Pass (80× Single-Pot / 200× Triple-Pot Super) & playful 112/126 BPM fairytale audio',
    ],
    featuresTh: [
      'กระถางต้นถั่ววิเศษเติบโต 3 ร่าง (ต้นอ่อน → บ้านเถาวัลย์ → ปราสาทเมฆทอง) แอนิเมชัน 2.5D ลื่น 60fps',
      'พลัง 3 กระถางซ้อนทับกันได้: ทองบูสต์ ×2/×3 · มรกตรีเซ็ต 4 รีสปิน · ทับทิมดูดเหรียญ + กงล้อแกรนด์สกาย',
      'โบนัส Manual Hold & Win 15 ช่อง กดหมุนลุ้นเองทุกตา พร้อมสโลว์ลุ้นระทึกและรางวัลใหญ่ 15/15 GRAND 5,000×',
      'วงล้อ Grand Sky Wheel 10 ช่อง กดหมุนด้วยมือลุ้น MINI / MINOR / MAJOR / SUPER / GRAND หรือ ×2 ทุกเหรียญ',
      'ซื้อโบนัสได้ทันที 2 ระดับ (80× พลังเดี่ยว / 200× ซุปเปอร์ 3 พลัง) พร้อมเพลงนิทานสุดสนุก 112/126 BPM',
    ],
    descriptionEn:
      'Climb into a sunlit fairytale meadow in BEANSTALK FORTUNE — a 2.5D hand-painted storybook 5×3 slot starring Jack, Pip, and Gilda with 3 evolving Magic Bean Pots, stackable Manual Hold & Win powers, an interactive manual-tap Grand Sky Wheel, and 5 sky jackpots up to 5,000× GRAND.',
    descriptionTh:
      'ผจญภัยกลางทุ่งหญ้านิทานแสนสดใสใน BEANSTALK FORTUNE สล็อต 2.5D 5×3 นำโดยแจ็ค พิพ และกิลดา พร้อมกระถางต้นถั่ววิเศษเติบโต 3 ร่าง โบนัส Manual Hold & Win กดหมุนลุ้นเอง กงล้อแกรนด์สกาย และแจ็คพอต 5 ระดับสูงสุด 5,000× GRAND',
  },
  {
    id: 'triple-rocket',
    code: 'PLS-011',
    status: 'live',
    category: 'festival',
    isWebgl3d: true,
    title: 'TRIPLE ROCKET FORTUNE',
    subtitle: '3-Color Rising Rockets · TRIPLE POP! Manual Hold & Win',
    subtitleTh: 'จรวดมหาโชค 3 สี · TRIPLE POP! กดหมุนลุ้น Hold & Win',
    rtp: '96.0%',
    volatility: 'High',
    volatilityTh: 'สูง',
    grid: '5×3',
    paylines: '25 Lines',
    maxMultiplier: '5,000× GRAND',
    accentColor: '#FFD24C',
    thumbnail: '/assets/thumbnails/triple-rocket.jpg',
    bpm: 130,
    routePath: '/play/triple-rocket',
    features: [
      '3 Sparkling Vertical Rockets (ULTRA SPINS · DOUBLE UP · EXTRA SPINS) with explosive 3-stage escalation',
      'Stackable TRIPLE POP! Powers: Purple ×2/×3 Boosts, Red Collector + Grand Firework Wheel & Green 4-Respin Reset',
      'Manual-Tap 15-Cell Pyro Hold & Win with slow-mo final-life suspense & 15/15 5,000× GRAND Jackpot',
      'Interactive 10-Wedge Manual Grand Firework Wheel awarding MINI / MINOR / MAJOR / SUPER / GRAND or ×2 ALL COINS',
      'Direct Bonus Buy Pass (80× Single Rocket / 200× TRIPLE POP!) & 130/140 BPM Imperial Taiko-Brass Audio',
    ],
    featuresTh: [
      'จรวด 3 สีพ่นประกายไฟ (ULTRA SPINS · DOUBLE UP · EXTRA SPINS) เติบโต 3 ระดับสุดอลังการ',
      'พลัง TRIPLE POP! ซ้อนทับได้: ม่วงบูสต์ ×2/×3 · แดงดูดเหรียญ + กงล้อดอกไม้ไฟ · เขียวรีเซ็ต 4 รีสปิน',
      'โบนัส Manual Hold & Win 15 ช่อง กดหมุนลุ้นเองทุกตา พร้อมสโลว์ลุ้นระทึกและ 15/15 GRAND 5,000×',
      'กงล้อ Grand Firework Wheel 10 ช่อง กดหมุนลุ้น MINI / MINOR / MAJOR / SUPER / GRAND หรือ ×2 ทุกเหรียญ',
      'ซื้อโบนัสได้ทันที (80× จรวดเดี่ยว / 200× TRIPLE POP!) พร้อมเพลงเทศกาลกลองไทโกะ-แตรทอง 130/140 BPM',
    ],
    descriptionEn:
      'Ignite the midnight imperial palace sky in TRIPLE ROCKET FORTUNE — a high-contrast 5×3 luxury Vegas 3-Rocket slot with nonstop sparkling fuses, stackable ULTRA SPINS / DOUBLE UP / EXTRA SPINS TRIPLE POP! Manual Hold & Win, an interactive Grand Firework Wheel, and 5 jackpots up to 5,000× GRAND.',
    descriptionTh:
      'จุดชนวนดอกไม้ไฟเหนือพระราชวังยามค่ำคืนใน TRIPLE ROCKET FORTUNE สล็อตจรวด 3 สีสุดอลังการ 5×3 มาพร้อมจรวดพ่นประกายไฟ โบนัส TRIPLE POP! รวมพลัง ULTRA SPINS + DOUBLE UP + EXTRA SPINS กดหมุนลุ้นเองทุกตา กงล้อดอกไม้ไฟแกรนด์ และแจ็คพอต 5 ระดับสูงสุด 5,000× GRAND',
  },
  {
    id: 'siam-bass',
    code: 'PLS-013',
    title: 'SIAM BASS',
    subtitle: 'Triple Drop · The Grand Siam',
    subtitleTh: 'ทริปเปิลดรอป · เวทีแกรนด์สยาม',
    status: 'live',
    category: 'festival',
    isWebgl3d: true,
    grid: '5×3',
    paylines: '25 Lines',
    maxMultiplier: '5,000× GRAND',
    volatility: 'High',
    volatilityTh: 'สูง',
    rtp: '96.0%',
    accentColor: '#ff6899',
    thumbnail: '/assets/thumbnails/siam-bass.jpg',
    routePath: '/play/siam-bass',
    features: ['Naga King ×2 / ×3 boosts', 'Fire Empress Collector & Bass Wheel', 'Thunder Giant 4-respin reset', 'Manual Hold & Win · 15 cells for GRAND'],
    featuresTh: ['พญานาคเพิ่มตัวคูณ ×2 / ×3', 'ราชินีเพลิงดูดเหรียญและเปิดกงล้อ', 'ยักษ์สายฟ้ารีเซ็ต 4 รีสปิน', 'กดหมุน Hold & Win เอง ครบ 15 ช่องรับ GRAND'],
    descriptionEn: 'Light up the Bangkok skyline. Collect three colors of vinyl to activate the performers and combine their powers in Triple Drop.',
    descriptionTh: 'ปลุกเวทีกรุงเทพฯ ด้วยแผ่นเสียงสามสี รวมพลังศิลปินทั้งสามในทริปเปิลดรอป',
  },
  {
    id: 'phantom-heist',
    code: 'PLS-012',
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

export const DRAGON_BASS_GAME: GameCatalogEntry = GAME_CATALOG[3];

export const CYBER_KOI_GAME: GameCatalogEntry = GAME_CATALOG[4];

export const SOLARIS_RELIC_GAME: GameCatalogEntry = GAME_CATALOG[6];

export const GOLDEN_TRINITY_GAME: GameCatalogEntry = GAME_CATALOG[8];

export const BEANSTALK_FORTUNE_GAME: GameCatalogEntry = GAME_CATALOG[9];

export const TRIPLE_ROCKET_GAME: GameCatalogEntry = GAME_CATALOG[10];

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
