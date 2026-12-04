import {
  MACHINES_CONFIG,
  MACHINE_MILESTONES,
  FOREST_LOTS,
  TREE_SPECIES,
  MANAGERS_CONFIG,
  WORKSHOP_HOUSES,
  SAWMILL_TIERS,
  CLIENT_COMPANIES,
  formatNumber,
} from '../data/gameData.js';
import { sound } from '../audio/soundEngine.js';

const SAVE_KEY = 'lumber_empire_pc_openworld_v2';

export class GameSimulation {
  constructor(particles) {
    this.particles = particles;
    this.onStateChange = null;
    this.onToast = null;
    this.onHotkeyAction = null;
    this.offlineReport = null;

    this.keys = {
      up: false,
      down: false,
      left: false,
      right: false,
      shift: false,
      rotLeft: false,
      rotRight: false,
    };

    this.state = this.createDefaultState();
    this.initRuntimeEntities();
    this.loadSave();
  }

  createDefaultState() {
    const machines = {};
    MACHINES_CONFIG.forEach((cfg) => {
      machines[cfg.id] = {
        unlocked: cfg.defaultUnlocked,
        level: 1,
        speedLevel: 1,
        progress: 0,
        working: false,
        sleeping: false,
        cyclesSinceWake: 0,
        outputBuffer: 0,
      };
    });

    const forests = {};
    FOREST_LOTS.forEach((lot) => {
      forests[lot.id] = {
        unlocked: lot.baseUnlocked,
        species: 'pine',
      };
    });

    const managers = {};
    MANAGERS_CONFIG.forEach((m) => {
      managers[m.id] = {
        id: m.id,
        name: m.name,
        emoji: m.emoji,
        unlocked: m.unlockedInit,
        level: 1,
        cards: m.cardsInit,
      };
    });

    const houses = {};
    WORKSHOP_HOUSES.forEach((h) => {
      houses[h.id] = {
        builtCount: 0,
        building: false,
        progress: 0,
      };
    });

    return {
      cameraMode: 'tractor', // 'tractor' | 'walk' | 'factory' — Default to breathtaking 3D Open-World Chase View!
      timeOfDay: 'day', // 'day' | 'sunset' | 'night'
      buyMultiplier: 1,
      cash: 450,
      bizPoints: 30,
      gems: 40,
      reputation: 0,
      nails: 8,
      paint: 6,
      xpStars: 0,
      playerLevel: 1,
      sawmillTier: 1,
      x2BoostRemaining: 0,
      freeChestCooldown: 0,
      chestsInventory: 1,
      lumberPassPoints: 0,
      lumberPassClaimed: [],

      lumberjackLevel: 1,
      planterCount: 2,
      planterLevel: 1,
      logTruckLevel: 1,
      forkliftLevel: 1,
      unlockedSpecies: ['pine'],

      arcade: {
        sawLevel: 1,
        regrowLevel: 1,
        helperLevel: 1,
        autoTractor: false,
        baseWoodPile: 8,
        sawBenchUnlocked: false,
        sawBenchPaid: 0,
        sawBenchBuffer: 0,
        totalDistributed: 0,
      },

      buffers: {
        forestLogs: 10,
        rawLogs: 12,
        peeledLogs: 0,
        cants: 0,
        roughPlanks: 0,
      },

      warehouse: {
        cants: 5,
        roughPlanks: 0,
        smoothLumber: 0,
      },

      machines,
      forests,
      managers,
      houses,
      orders: [],
      activeOrder: null,
      quests: [],
      stats: {
        treesCut: 0,
        logsProcessed: 0,
        ordersCompleted: 0,
        chestsOpened: 0,
      },
      lastSavedAt: Date.now(),
    };
  }

  initRuntimeEntities() {
    // Hero Red Saw-Tractor facing North-East so the player sees Forest + Factory + Mountains + Bridges right on boot!
    this.tractor = {
      x: -22.5,
      z: 10.5,
      angle: -2.65,
      speed: 0,
      carrying: 0,
      nitro: 100,
      boosting: false,
      joystick: { x: 0, y: 0 },
    };

    // Dismountable Foreman Character ([F] mode)
    this.foreman = {
      x: -18.5,
      z: 10.5,
      angle: 0,
      moving: false,
    };

    this.nearbyPrompt = null; // { label, action }

    // Build 108 Open-World Harvestable Trees across 4 Distinct Scenic Biomes!
    this.arcadeTrees = [];
    const addBiomeCluster = (biome, valueMult, minX, maxX, minZ, maxZ, rows, cols) => {
      const stepX = (maxX - minX) / Math.max(1, cols - 1);
      const stepZ = (maxZ - minZ) / Math.max(1, rows - 1);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const jx = (((r * 13 + c * 7) % 7) - 3) * 0.65;
          const jz = (((r * 5 + c * 11) % 7) - 3) * 0.65;
          this.arcadeTrees.push({
            x: minX + c * stepX + jx,
            z: minZ + r * stepZ + jz,
            biome,
            valueMult,
            scale: 0.92 + ((r + c) % 4) * 0.12,
            state: 'mature',
            hp: biome === 'redwood' ? 1.8 : biome === 'golden' ? 2.2 : 1.0,
            maxHp: biome === 'redwood' ? 1.8 : biome === 'golden' ? 2.2 : 1.0,
            fallDir: 0,
            fallProgress: 0,
            growProgress: 1,
            regrowTimer: 0,
            shakeTimer: 0,
            shakeAmp: 0,
          });
        }
      }
    };

    // 1. Emerald Pine Valley (West of Sawmill) - 42 trees
    addBiomeCluster('pine', 1.0, -56, -22, -32, 6, 7, 6);
    // 2. Autumn Oak Hills (Across North Bridge, North-East) - 25 trees
    addBiomeCluster('oak', 2.2, 26, 62, -46, -14, 5, 5);
    // 3. Giant Redwood Ridge (Far North-West Highlands) - 25 trees
    addBiomeCluster('redwood', 4.5, -58, -22, -74, -44, 5, 5);
    // 4. Golden Mahogany Peninsula (South-East Lakeside across Town Bridge) - 16 trees
    addBiomeCluster('golden', 9.0, 30, 62, 38, 66, 4, 4);

    this.groundLogs = [];
    this.helpers = [];
    this.syncHelpersCount();

    this.pickupTruck = {
      loaded: 2,
      capacity: 10,
      state: 'parked',
      driveOffset: 0,
    };

    this.forestTrees = {};
    FOREST_LOTS.forEach((lot) => {
      this.forestTrees[lot.id] = Array.from({ length: 12 }, (_, idx) => ({
        stage: idx < 9 ? 'mature' : 'growing',
        growth: idx < 9 ? 1.0 : 0.4 + (idx % 3) * 0.2,
      }));
    });
    this.harvestAccum = 0;

    this.craneTruck = {
      x: -5.5,
      dir: 1,
      phase: 'loading',
      timer: 0,
      carrying: 0,
      capacity: 6,
    };

    this.forklifts = [
      { idx: 0, x: -2.25, z: 4.5, minZ: 3.5, maxZ: 10.5, dir: 1, carrying: 0 },
      { idx: 1, x: -0.75, z: 11.5, minZ: 10.5, maxZ: 17.5, dir: 1, carrying: 0 },
      { idx: 2, x: -2.25, z: 18.5, minZ: 17.5, maxZ: 24.5, dir: 1, carrying: 0 },
      { idx: 3, x: -0.75, z: 25.5, minZ: 10.5, maxZ: 30.2, dir: 1, carrying: 0 },
    ];

    this.deliveryTruck = { zOffset: 0, loadedVisual: 0 };
    this.vipOffer = { active: false, timer: 16, cashReward: 500 };

    this.generateOrders();
    this.ensureQuests();
    this.bindPCKeyboard();
  }

  bindPCKeyboard() {
    window.addEventListener('keydown', (e) => {
      if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
      const k = e.key.toLowerCase();

      if (k === 'w' || e.key === 'ArrowUp') this.keys.up = true;
      if (k === 's' || e.key === 'ArrowDown') this.keys.down = true;
      if (k === 'a' || e.key === 'ArrowLeft') this.keys.left = true;
      if (k === 'd' || e.key === 'ArrowRight') this.keys.right = true;
      if (k === 'q') this.keys.rotLeft = true;
      if (k === 'e' && !this.nearbyPrompt) this.keys.rotRight = true;
      if (e.key === 'Shift') this.keys.shift = true;

      if (!e.repeat) {
        if (e.key === 'Tab') {
          e.preventDefault();
          this.onHotkeyAction?.('cycleMode');
        } else if (k === 'f') {
          this.toggleWalkMode();
        } else if (k === 'c') {
          this.onHotkeyAction?.('toggleCabin');
        } else if (k === 'l') {
          this.cycleTimeOfDay();
        } else if (k === 'e' && this.nearbyPrompt) {
          this.nearbyPrompt.execute();
        } else if (e.key === ' ') {
          sound.playHorn();
        } else if (['1', '2', '3', '4', '5', '6', 'x'].includes(k)) {
          this.onHotkeyAction?.(`key_${k}`);
        } else if (e.key === 'Escape') {
          this.onHotkeyAction?.('escape');
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') this.keys.up = false;
      if (k === 's' || e.key === 'ArrowDown') this.keys.down = false;
      if (k === 'a' || e.key === 'ArrowLeft') this.keys.left = false;
      if (k === 'd' || e.key === 'ArrowRight') this.keys.right = false;
      if (k === 'q') this.keys.rotLeft = false;
      if (k === 'e') this.keys.rotRight = false;
      if (e.key === 'Shift') this.keys.shift = false;
    });
  }

  toggleWalkMode() {
    sound.playClick();
    if (this.state.cameraMode === 'walk') {
      this.state.cameraMode = 'tractor';
      this.toast('Đã lên ghế lái Máy Cày Khai Thác!');
    } else {
      this.foreman.x = this.tractor.x + 2.2;
      this.foreman.z = this.tractor.z + 0.8;
      this.foreman.angle = this.tractor.angle;
      this.state.cameraMode = 'walk';
      this.toast('Chế độ Đi Bộ Quản Đốc! Nhấn [F] để lên lại xe, [E] tương tác máy.');
    }
    this.notifyUI();
  }

  cycleTimeOfDay() {
    sound.playClick();
    const order = ['day', 'sunset', 'night'];
    const idx = order.indexOf(this.state.timeOfDay || 'day');
    this.state.timeOfDay = order[(idx + 1) % order.length];
    const labels = {
      day: 'Ban Ngày Nắng Đẹp',
      sunset: 'Hoàng Hôn Rực Rỡ',
      night: 'Đêm Trăng Sáng (Bật Đèn Pha!)',
    };
    this.toast(`Thời tiết & Ánh sáng: ${labels[this.state.timeOfDay]}`);
    this.notifyUI();
  }

  // River & Bridge Collision Guard so Wooden Bridges at Z = -8 and Z = +18 are real crossings!
  constrainOpenWorldPosition(oldX, oldZ, newX, newZ) {
    let x = Math.max(-92, Math.min(88, newX));
    let z = Math.max(-92, Math.min(88, newZ));

    const onNorthBridge = Math.abs(z - -8.0) < 3.6;
    const onTownBridge = Math.abs(z - 18.0) < 3.6;
    const inRiverBand = x > 11.4 && x < 21.6;
    const inSouthLake = Math.hypot(x - 18, z - 72) < 21.5;

    if ((inRiverBand && !onNorthBridge && !onTownBridge) || inSouthLake) {
      x = oldX;
      z = oldZ;
    }
    return { x, z };
  }

  syncHelpersCount() {
    const desired = Math.min(4, this.state.arcade.helperLevel);
    while (this.helpers.length < desired) {
      const idx = this.helpers.length;
      this.helpers.push({
        x: -25.5 + idx * 1.4,
        z: 13.5,
        angle: 0,
        carrying: 0,
        moving: false,
      });
    }
  }

  getGlobalIncomeMult() {
    let mult = SAWMILL_TIERS[this.state.sawmillTier - 1]?.globalMult || 1;
    WORKSHOP_HOUSES.forEach((hCfg) => {
      const hs = this.state.houses[hCfg.id];
      if (hs && hs.builtCount > 0) mult *= Math.pow(hCfg.incomeMult, hs.builtCount);
    });
    if (this.state.x2BoostRemaining > 0) mult *= 2;
    return mult;
  }

  getAverageSpeciesMult() {
    let sum = 0;
    let count = 0;
    FOREST_LOTS.forEach((lot) => {
      const fs = this.state.forests[lot.id];
      if (fs && fs.unlocked) {
        sum += TREE_SPECIES[fs.species]?.valueMult || 1;
        count++;
      }
    });
    return count > 0 ? sum / count : 1;
  }

  getMachineMilestoneInfo(level) {
    let totalMult = 1;
    let prevLevel = 1;
    let nextMilestone = MACHINE_MILESTONES[MACHINE_MILESTONES.length - 1];
    for (const ms of MACHINE_MILESTONES) {
      if (level >= ms.level) {
        totalMult *= ms.mult;
        prevLevel = ms.level;
      } else {
        nextMilestone = ms;
        break;
      }
    }
    return { totalMult, prevLevel, nextMilestone };
  }

  getManagerMultiplier(managerId) {
    const cfg = MANAGERS_CONFIG.find((m) => m.id === managerId);
    const st = this.state.managers[managerId];
    if (!cfg || !st || !st.unlocked) return 1;
    return Number((cfg.baseBonus * Math.pow(cfg.bonusPerLevel, st.level - 1)).toFixed(2));
  }

  getMachineStats(machineId) {
    const cfg = MACHINES_CONFIG.find((m) => m.id === machineId);
    const mst = this.state.machines[machineId];
    const msInfo = this.getMachineMilestoneInfo(mst.level);
    const mgrMult = this.getManagerMultiplier(cfg.managerId);
    const speciesMult = this.getAverageSpeciesMult();
    const globalMult = this.getGlobalIncomeMult();

    const rawIncome =
      cfg.baseIncome *
      mst.level *
      Math.pow(1.06, mst.level - 1) *
      msInfo.totalMult *
      mgrMult *
      speciesMult *
      globalMult;

    const logisticsBonus = this.state.managers.larry?.unlocked ? 1.15 : 1.0;
    const cycleSec = Math.max(
      0.45,
      cfg.baseCycleSec / ((1 + (mst.speedLevel - 1) * 0.22) * logisticsBonus)
    );
    const incomePerMin = (rawIncome * 60) / cycleSec;

    return { income: rawIncome, cycleSec, incomePerMin, mgrMult, msInfo };
  }

  getMachineUpgradeCost(machineId, count = 1) {
    const cfg = MACHINES_CONFIG.find((m) => m.id === machineId);
    const mst = this.state.machines[machineId];
    let total = 0;
    for (let i = 0; i < count; i++) {
      total += Math.floor(cfg.upgradeBaseCost * Math.pow(cfg.costGrowth, mst.level - 1 + i));
    }
    return total;
  }

  getMaxAffordableLevels(machineId) {
    const cfg = MACHINES_CONFIG.find((m) => m.id === machineId);
    const mst = this.state.machines[machineId];
    let count = 0;
    let total = 0;
    while (count < 50 && mst.level + count < 200) {
      const next = Math.floor(cfg.upgradeBaseCost * Math.pow(cfg.costGrowth, mst.level - 1 + count));
      if (this.state.cash >= total + next) {
        total += next;
        count++;
      } else break;
    }
    if (count === 0) return { count: 1, cost: this.getMachineUpgradeCost(machineId, 1), affordable: false };
    return { count, cost: total, affordable: true };
  }

  getMachineOptimizeCost(machineId) {
    const cfg = MACHINES_CONFIG.find((m) => m.id === machineId);
    const mst = this.state.machines[machineId];
    return Math.floor(cfg.optimizeBaseCost * Math.pow(cfg.speedGrowth, mst.speedLevel - 1));
  }

  getTotalIncomePerMin() {
    let sum = 0;
    MACHINES_CONFIG.forEach((cfg) => {
      if (this.state.machines[cfg.id]?.unlocked) sum += this.getMachineStats(cfg.id).incomePerMin;
    });
    return sum;
  }

  getInputBufferCount(type) {
    return this.state.buffers[type] || 0;
  }

  unlockMachine(machineId) {
    const cfg = MACHINES_CONFIG.find((m) => m.id === machineId);
    const mst = this.state.machines[machineId];
    if (!cfg || mst.unlocked || this.state.cash < cfg.unlockCost) return false;

    this.state.cash -= cfg.unlockCost;
    mst.unlocked = true;
    sound.playEvolution();
    this.particles?.spawnUpgradeBurst(cfg.pos, 0x40c057);
    this.particles?.spawnFloatingText(cfg.pos, `MỞ KHÓA ${cfg.viName}!`, '#ffd43b', 1.15);
    this.advanceQuest('unlock_machine', 1);
    this.generateOrders();
    this.notifyUI();
    return true;
  }

  upgradeMachineIncome(machineId) {
    const cfg = MACHINES_CONFIG.find((m) => m.id === machineId);
    const mst = this.state.machines[machineId];
    if (!cfg || !mst.unlocked || mst.level >= 200) return false;

    let levelsToAdd = 1;
    let cost = 0;
    if (this.state.buyMultiplier === 'MAX') {
      const res = this.getMaxAffordableLevels(machineId);
      if (!res.affordable) return false;
      levelsToAdd = res.count;
      cost = res.cost;
    } else {
      levelsToAdd = Math.min(Number(this.state.buyMultiplier) || 1, 200 - mst.level);
      cost = this.getMachineUpgradeCost(machineId, levelsToAdd);
      if (this.state.cash < cost) return false;
    }

    const oldLevel = mst.level;
    this.state.cash -= cost;
    mst.level += levelsToAdd;

    if (oldLevel < 25 && mst.level >= 25) {
      sound.playEvolution();
      this.particles?.spawnUpgradeBurst(cfg.pos, 0xff922b);
      this.toast(`${cfg.viName} đã TIẾN HÓA cơ khí tự động (x3 thu nhập)!`);
    } else {
      sound.playUpgrade();
      this.particles?.spawnUpgradeBurst(cfg.pos, 0x51cf66);
    }
    this.advanceQuest('upgrade_machine', levelsToAdd);
    this.addLumberPassXP(levelsToAdd * 3);
    this.notifyUI();
    return true;
  }

  optimizeMachineSpeed(machineId) {
    const cfg = MACHINES_CONFIG.find((m) => m.id === machineId);
    const mst = this.state.machines[machineId];
    if (!cfg || !mst.unlocked || mst.speedLevel >= 25) return false;
    const cost = this.getMachineOptimizeCost(machineId);
    if (this.state.cash < cost) return false;

    this.state.cash -= cost;
    mst.speedLevel += 1;
    sound.playUpgrade();
    this.particles?.spawnUpgradeBurst(cfg.pos, 0x339af0);
    this.advanceQuest('upgrade_machine', 1);
    this.notifyUI();
    return true;
  }

  wakeMachine(machineId) {
    const cfg = MACHINES_CONFIG.find((m) => m.id === machineId);
    const mst = this.state.machines[machineId];
    if (mst && mst.sleeping) {
      mst.sleeping = false;
      mst.cyclesSinceWake = 0;
      sound.playWakeUp();
      this.particles?.spawnFloatingText(cfg.pos, 'Đã thức dậy!', '#ffd43b', 1.05);
      this.notifyUI();
      return true;
    }
    return false;
  }

  getArcadeUpgradeCost(type) {
    const arc = this.state.arcade;
    if (type === 'saw') return Math.floor(120 * Math.pow(1.75, arc.sawLevel - 1));
    if (type === 'regrow') return Math.floor(100 * Math.pow(1.7, arc.regrowLevel - 1));
    if (type === 'helper') return Math.floor(180 * Math.pow(1.9, arc.helperLevel - 1));
    return 999;
  }

  buyArcadeUpgrade(type) {
    const cost = this.getArcadeUpgradeCost(type);
    if (this.state.cash < cost) return false;
    this.state.cash -= cost;

    if (type === 'saw') {
      this.state.arcade.sawLevel++;
      this.particles?.spawnUpgradeBurst({ x: this.tractor.x, z: this.tractor.z }, 0xffd43b);
      this.toast(`Nâng cấp Lưỡi Cưa Máy Cày Cấp ${this.state.arcade.sawLevel}!`);
    } else if (type === 'regrow') {
      this.state.arcade.regrowLevel++;
      this.toast(`Rừng Thế Giới Mở mọc nhanh hơn (Cấp ${this.state.arcade.regrowLevel})!`);
    } else if (type === 'helper') {
      this.state.arcade.helperLevel++;
      this.syncHelpersCount();
      this.toast(`Tăng đội Thợ Phụ & Sức chở Cấp ${this.state.arcade.helperLevel}!`);
    }
    sound.playUpgrade();
    this.notifyUI();
    return true;
  }

  unlockForestLot(lotId) {
    const lotCfg = FOREST_LOTS.find((l) => l.id === lotId);
    const fs = this.state.forests[lotId];
    if (!lotCfg || fs.unlocked || this.state.cash < lotCfg.unlockCost) return false;
    this.state.cash -= lotCfg.unlockCost;
    fs.unlocked = true;
    sound.playEvolution();
    this.toast(`Đã mở rộng khu lâm nghiệp ${lotCfg.name}!`);
    this.notifyUI();
    return true;
  }

  selectTreeSpecies(lotId, speciesId) {
    const sp = TREE_SPECIES[speciesId];
    const fs = this.state.forests[lotId];
    if (!sp || !fs || !fs.unlocked) return false;
    if (!this.state.unlockedSpecies.includes(speciesId)) {
      if (this.state.cash < sp.unlockCash) return false;
      this.state.cash -= sp.unlockCash;
      this.state.unlockedSpecies.push(speciesId);
    }
    fs.species = speciesId;
    sound.playUpgrade();
    this.notifyUI();
    return true;
  }

  upgradeWorkforce(kind) {
    const costs = {
      lumberjack: Math.floor(150 * Math.pow(1.65, this.state.lumberjackLevel - 1)),
      planter: Math.floor(140 * Math.pow(1.65, this.state.planterLevel - 1)),
      logTruck: Math.floor(220 * Math.pow(1.7, this.state.logTruckLevel - 1)),
      forklift: Math.floor(260 * Math.pow(1.7, this.state.forkliftLevel - 1)),
    };
    const cost = costs[kind];
    if (!cost || this.state.cash < cost) return false;
    this.state.cash -= cost;
    if (kind === 'lumberjack') this.state.lumberjackLevel++;
    if (kind === 'planter') {
      this.state.planterLevel++;
      this.state.planterCount = Math.min(8, 2 + Math.floor(this.state.planterLevel / 2));
    }
    if (kind === 'logTruck') this.state.logTruckLevel++;
    if (kind === 'forklift') this.state.forkliftLevel++;
    sound.playUpgrade();
    this.notifyUI();
    return true;
  }

  getManagerUpgradeCost(mgrId) {
    const st = this.state.managers[mgrId];
    if (!st) return { cardsReq: 2, bizReq: 20 };
    const cardsReq = st.unlocked ? st.level + 1 : 1;
    const bizReq = st.unlocked ? st.level * 18 : 10;
    return { cardsReq, bizReq };
  }

  upgradeManager(mgrId) {
    const st = this.state.managers[mgrId];
    if (!st) return false;
    const { cardsReq, bizReq } = this.getManagerUpgradeCost(mgrId);
    if (st.cards < cardsReq || this.state.bizPoints < bizReq) return false;

    st.cards -= cardsReq;
    this.state.bizPoints -= bizReq;
    if (!st.unlocked) {
      st.unlocked = true;
      st.level = 1;
      MACHINES_CONFIG.forEach((m) => {
        if (m.managerId === mgrId && this.state.machines[m.id]) {
          this.state.machines[m.id].sleeping = false;
        }
      });
      this.toast(`Đã tuyển Quản Lý ${st.name} - Tự động hóa 100%!`);
    } else {
      st.level++;
      this.toast(`Quản Lý ${st.name} đạt Cấp ${st.level}!`);
    }
    sound.playEvolution();
    this.advanceQuest('upgrade_manager', 1);
    this.notifyUI();
    return true;
  }

  openChest(type = 'standard') {
    if (type === 'free') {
      if (this.state.freeChestCooldown > 0 && this.state.chestsInventory <= 0) return null;
      if (this.state.chestsInventory > 0) this.state.chestsInventory--;
      else this.state.freeChestCooldown = 90;
    } else if (type === 'gemChest') {
      if (this.state.gems < 15) return null;
      this.state.gems -= 15;
    }

    const cardCount = type === 'gemChest' ? 5 : 3;
    const rewards = {
      cards: [],
      cash: Math.floor(Math.max(250, this.getTotalIncomePerMin() * (type === 'gemChest' ? 1.2 : 0.45))),
      bizPoints: type === 'gemChest' ? 35 : 14,
      gems: type === 'gemChest' ? 0 : 4,
    };

    for (let i = 0; i < cardCount; i++) {
      const pick = MANAGERS_CONFIG[Math.floor(Math.random() * MANAGERS_CONFIG.length)];
      this.state.managers[pick.id].cards += 1;
      const existing = rewards.cards.find((c) => c.id === pick.id);
      if (existing) existing.count++;
      else rewards.cards.push({ id: pick.id, name: pick.name, role: pick.role, count: 1 });
    }

    this.state.cash += rewards.cash;
    this.state.bizPoints += rewards.bizPoints;
    this.state.gems += rewards.gems;
    this.state.stats.chestsOpened++;
    sound.playChestOpen();
    this.advanceQuest('open_chest', 1);
    this.addLumberPassXP(15);
    this.notifyUI();
    return rewards;
  }

  generateOrders() {
    const hasSmooth = this.state.machines.sanding_1.unlocked || this.state.machines.sanding_2.unlocked;
    const hasRough = this.state.machines.resawing_1.unlocked || this.state.machines.resawing_2.unlocked;
    const itemPool = ['cants'];
    if (hasRough) itemPool.push('roughPlanks');
    if (hasSmooth) itemPool.push('smoothLumber');

    const baseRate = Math.max(140, this.getTotalIncomePerMin() * 0.45);
    this.state.orders = Array.from({ length: 3 }, (_, idx) => {
      const client = CLIENT_COMPANIES[(idx + this.state.stats.ordersCompleted) % CLIENT_COMPANIES.length];
      const itemType = itemPool[idx % itemPool.length];
      const qty = 4 + idx * 3;
      const tierFactor = itemType === 'smoothLumber' ? 2.4 : itemType === 'roughPlanks' ? 1.55 : 1.0;
      return {
        id: `ord_${Date.now()}_${idx}`,
        clientName: client.name,
        color: client.color,
        itemType,
        qty,
        cashReward: Math.floor(baseRate * tierFactor * (0.85 + idx * 0.25)),
        bizReward: 6 + idx * 4,
        nailsReward: 2 + (idx % 2) * 2,
        paintReward: 1 + idx,
      };
    });
  }

  acceptOrder(orderId) {
    if (this.state.activeOrder) return false;
    const ord = this.state.orders.find((o) => o.id === orderId);
    if (!ord || (this.state.warehouse[ord.itemType] || 0) < ord.qty) return false;

    this.state.warehouse[ord.itemType] -= ord.qty;
    this.state.activeOrder = { ...ord, progress: 0, duration: 4.0 };
    sound.playHorn();
    this.notifyUI();
    return true;
  }

  startHouseBuild(houseId) {
    const cfg = WORKSHOP_HOUSES.find((h) => h.id === houseId);
    const hs = this.state.houses[houseId];
    if (!cfg || !hs || hs.building) return false;

    const scale = Math.pow(1.35, hs.builtCount);
    const reqCants = Math.ceil(cfg.lumberCost.cants * scale);
    const reqRough = Math.ceil(cfg.lumberCost.roughPlanks * scale);
    const reqSmooth = Math.ceil(cfg.lumberCost.smoothLumber * scale);
    const reqNails = Math.ceil(cfg.nailsCost * scale);
    const reqPaint = Math.ceil(cfg.paintCost * scale);

    if (
      this.state.warehouse.cants < reqCants ||
      this.state.warehouse.roughPlanks < reqRough ||
      this.state.warehouse.smoothLumber < reqSmooth ||
      this.state.nails < reqNails ||
      this.state.paint < reqPaint
    ) {
      return false;
    }

    this.state.warehouse.cants -= reqCants;
    this.state.warehouse.roughPlanks -= reqRough;
    this.state.warehouse.smoothLumber -= reqSmooth;
    this.state.nails -= reqNails;
    this.state.paint -= reqPaint;

    hs.building = true;
    hs.progress = 0;
    sound.playUpgrade();
    this.toast(`Khởi công xây dựng ${cfg.name} tại Thị Trấn Gỗ!`);
    this.notifyUI();
    return true;
  }

  upgradeSawmillTier() {
    const nextTier = SAWMILL_TIERS[this.state.sawmillTier];
    if (!nextTier) return false;
    const unlockedCount = Object.values(this.state.machines).filter((m) => m.unlocked).length;
    if (
      unlockedCount < nextTier.reqMachines ||
      this.state.cash < nextTier.reqCash ||
      this.state.reputation < nextTier.reqRep
    ) {
      return false;
    }

    this.state.cash -= nextTier.reqCash;
    this.state.sawmillTier = nextTier.tier;
    this.state.gems += 25;
    this.state.chestsInventory += 2;
    sound.playEvolution();
    this.toast(`THĂNG CẤP ĐẾ CHẾ: ${nextTier.name} (Thu nhập x${nextTier.globalMult})!`);
    this.notifyUI();
    return true;
  }

  claimVipVan() {
    if (!this.vipOffer.active) return false;
    const reward = this.vipOffer.cashReward;
    this.state.cash += reward;
    this.state.x2BoostRemaining = Math.min(300, this.state.x2BoostRemaining + 45);
    this.vipOffer.active = false;
    this.vipOffer.timer = 38;
    sound.playCash();
    this.particles?.spawnFloatingText({ x: -11.8, z: 38.0 }, `+$${formatNumber(reward)} & +45s x2!`, '#ffd43b', 1.25);
    this.toast(`Nhà đầu tư VIP tặng +$${formatNumber(reward)} & +45s x2 Thu nhập!`);
    this.notifyUI();
    return true;
  }

  activateX2Boost() {
    this.state.x2BoostRemaining += 120;
    sound.playEvolution();
    this.toast('Đã kích hoạt x2 TOÀN BỘ DOANH THU trong 2 phút!');
    this.notifyUI();
    return true;
  }

  ensureQuests() {
    const templates = [
      { type: 'cut_trees', title: 'Đốn hạ 12 cây rừng mở', target: 12, rewardType: 'cash', amount: 500 },
      { type: 'upgrade_machine', title: 'Nâng cấp máy 5 lần', target: 5, rewardType: 'chest', amount: 1 },
      { type: 'complete_order', title: 'Xuất 1 chuyến Đơn Hàng', target: 1, rewardType: 'biz', amount: 22 },
      { type: 'open_chest', title: 'Mở 1 rương Quản Lý', target: 1, rewardType: 'gems', amount: 12 },
      { type: 'deliver_pickup', title: 'Giao đầy 1 Xe Bán Tải', target: 1, rewardType: 'cash', amount: 850 },
      { type: 'upgrade_manager', title: 'Nâng cấp 1 Quản Lý', target: 1, rewardType: 'gems', amount: 15 },
    ];

    while (this.state.quests.length < 3) {
      const pick = templates[(this.state.stats.treesCut + this.state.quests.length * 2) % templates.length];
      const scale = Math.max(1, Math.floor(this.getTotalIncomePerMin() * 0.45));
      this.state.quests.push({
        id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type: pick.type,
        title: pick.title,
        progress: 0,
        target: pick.target,
        rewardType: pick.rewardType,
        amount: pick.rewardType === 'cash' ? Math.max(pick.amount, scale) : pick.amount,
      });
    }
  }

  advanceQuest(type, delta = 1) {
    let changed = false;
    this.state.quests.forEach((q) => {
      if (q.type === type && q.progress < q.target) {
        q.progress = Math.min(q.target, q.progress + delta);
        changed = true;
      }
    });
    if (changed) this.notifyUI();
  }

  claimQuest(questId) {
    const idx = this.state.quests.findIndex((q) => q.id === questId);
    if (idx === -1) return false;
    const q = this.state.quests[idx];
    if (q.progress < q.target) return false;

    if (q.rewardType === 'cash') this.state.cash += q.amount;
    if (q.rewardType === 'biz') this.state.bizPoints += q.amount;
    if (q.rewardType === 'gems') this.state.gems += q.amount;
    if (q.rewardType === 'chest') this.state.chestsInventory += q.amount;

    sound.playCash();
    this.state.quests.splice(idx, 1);
    this.ensureQuests();
    this.addLumberPassXP(20);
    this.notifyUI();
    return true;
  }

  addLumberPassXP(pts) {
    this.state.lumberPassPoints += pts;
  }

  addPlayerXP(stars) {
    this.state.xpStars += stars;
    const needed = this.state.playerLevel * 25;
    if (this.state.xpStars >= needed) {
      this.state.xpStars -= needed;
      this.state.playerLevel++;
      this.state.gems += 8;
      sound.playEvolution();
      this.toast(`Thăng cấp Tycoon Lv.${this.state.playerLevel}! +8 Kim Cương!`);
    }
  }

  update(dt) {
    const clampedDt = Math.min(dt, 0.1);

    if (this.state.x2BoostRemaining > 0) {
      this.state.x2BoostRemaining = Math.max(0, this.state.x2BoostRemaining - clampedDt);
    }
    if (this.state.freeChestCooldown > 0) {
      this.state.freeChestCooldown = Math.max(0, this.state.freeChestCooldown - clampedDt);
    }

    this.updatePlayerAndOpenWorld(clampedDt);
    this.updateForestsAndTrucks(clampedDt);
    this.updateSawmillMachines(clampedDt);
    this.updateForklifts(clampedDt);
    this.updateOrdersAndHouses(clampedDt);
    this.updateVipTimer(clampedDt);
    this.detectNearbyInteractable();

    this._saveTimer = (this._saveTimer || 0) + clampedDt;
    if (this._saveTimer >= 6) {
      this._saveTimer = 0;
      this.saveGame();
    }
  }

  updatePlayerAndOpenWorld(dt) {
    const tr = this.tractor;
    const fm = this.foreman;
    const arc = this.state.arcade;
    const maxCarry = 16 + arc.helperLevel * 8;

    // 1. Foreman Walking Mode ([F])
    if (this.state.cameraMode === 'walk') {
      const moveFwd = (this.keys.up ? 1 : 0) - (this.keys.down ? 1 : 0);
      const moveTurn = (this.keys.left ? 1 : 0) - (this.keys.right ? 1 : 0);
      if (Math.abs(moveTurn) > 0.05) {
        fm.angle += moveTurn * 2.8 * dt;
      }
      if (Math.abs(moveFwd) > 0.05) {
        fm.moving = true;
        const walkSpd = (this.keys.shift ? 11.5 : 7.0) * moveFwd;
        const nx = fm.x + Math.sin(fm.angle) * walkSpd * dt;
        const nz = fm.z + Math.cos(fm.angle) * walkSpd * dt;
        const c = this.constrainOpenWorldPosition(fm.x, fm.z, nx, nz);
        fm.x = c.x;
        fm.z = c.z;
      } else {
        fm.moving = false;
      }
    }

    // 2. Red Harvester Tractor Driving (Manual in 'tractor' mode OR Auto-AI!)
    let steerInput = 0;
    let throttleInput = 0;
    let directMoveVec = null;

    if (this.state.cameraMode === 'tractor') {
      if (Math.hypot(tr.joystick.x, tr.joystick.y) > 0.08) {
        directMoveVec = { x: tr.joystick.x, z: tr.joystick.y };
      } else {
        throttleInput = (this.keys.up ? 1 : 0) - (this.keys.down ? 0.65 : 0);
        steerInput = (this.keys.left ? 1 : 0) - (this.keys.right ? 1 : 0);
      }
    } else if (arc.autoTractor) {
      let targetX = -32;
      let targetZ = -10;
      if (tr.carrying >= maxCarry) {
        targetX = -21.4;
        targetZ = 20.5;
      } else if (this.groundLogs.length > 3) {
        targetX = this.groundLogs[0].x;
        targetZ = this.groundLogs[0].z;
      } else {
        const matureTree = this.arcadeTrees.find((t) => t.state === 'mature' && t.x < 10);
        if (matureTree) {
          targetX = matureTree.x;
          targetZ = matureTree.z;
        }
      }
      const dx = targetX - tr.x;
      const dz = targetZ - tr.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.8) directMoveVec = { x: dx / d, z: dz / d };
    }

    // Nitro Boost ([Shift])
    if (this.state.cameraMode === 'tractor' && this.keys.shift && tr.nitro > 5 && Math.abs(throttleInput) > 0.1) {
      tr.boosting = true;
      tr.nitro = Math.max(0, tr.nitro - 28 * dt);
    } else {
      tr.boosting = false;
      tr.nitro = Math.min(100, tr.nitro + 16 * dt);
    }

    const boostFactor = tr.boosting ? 1.65 : 1.0;
    const baseMaxSpd = (10.5 + arc.sawLevel * 0.55) * boostFactor;

    if (directMoveVec) {
      const mag = Math.min(1, Math.hypot(directMoveVec.x, directMoveVec.z));
      tr.speed = baseMaxSpd * mag;
      const nx = tr.x + directMoveVec.x * tr.speed * dt;
      const nz = tr.z + directMoveVec.z * tr.speed * dt;
      const c = this.constrainOpenWorldPosition(tr.x, tr.z, nx, nz);
      tr.x = c.x;
      tr.z = c.z;

      const desiredAngle = Math.atan2(directMoveVec.x, directMoveVec.z);
      let diff = desiredAngle - tr.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      tr.angle += diff * Math.min(1, dt * 9);
    } else if (Math.abs(throttleInput) > 0.05 || Math.abs(steerInput) > 0.05) {
      const turnDir = throttleInput >= -0.05 ? 1 : -1;
      tr.angle += steerInput * 2.35 * turnDir * dt;
      if (Math.abs(throttleInput) > 0.05) {
        tr.speed = THREE_MathUtils_lerp(tr.speed, throttleInput * baseMaxSpd, Math.min(1, dt * 6));
      } else {
        tr.speed *= Math.max(0, 1 - dt * 5);
      }
      const nx = tr.x + Math.sin(tr.angle) * tr.speed * dt;
      const nz = tr.z + Math.cos(tr.angle) * tr.speed * dt;
      const c = this.constrainOpenWorldPosition(tr.x, tr.z, nx, nz);
      tr.x = c.x;
      tr.z = c.z;
    } else {
      tr.speed *= Math.max(0, 1 - dt * 7);
      if (Math.abs(tr.speed) < 0.08) tr.speed = 0;
    }

    // 3. Front Spinning Circular Saw Tree Harvesting across all 4 Biomes!
    const sawReach = 2.15;
    const sawX = tr.x + Math.sin(tr.angle) * sawReach;
    const sawZ = tr.z + Math.cos(tr.angle) * sawReach;
    const cutRadius = 1.85 + (arc.sawLevel - 1) * 0.25;
    const cutPower = (2.6 + arc.sawLevel * 1.1) * (tr.boosting ? 1.5 : 1.0);
    const regrowDuration = Math.max(4.0, 16.0 - (arc.regrowLevel - 1) * 1.5);

    for (const tree of this.arcadeTrees) {
      if (tree.state === 'mature') {
        const dist = Math.hypot(tree.x - sawX, tree.z - sawZ);
        if (dist <= cutRadius) {
          tree.hp -= cutPower * dt;
          tree.shakeTimer += dt;
          tree.shakeAmp = 0.16;
          sound.playSawCut();
          if (Math.random() < 0.35) {
            this.particles?.spawnWoodChips({ x: tree.x, y: 0.9, z: tree.z }, 3, true);
          }

          if (tree.hp <= 0) {
            tree.state = 'falling';
            tree.fallProgress = 0;
            tree.fallDir = tr.angle;
            tree.shakeAmp = 0;
            this.state.stats.treesCut++;
            sound.playTreeFall();
            this.particles?.spawnWoodChips({ x: tree.x, y: 1.2, z: tree.z }, 12, true);
            this.advanceQuest('cut_trees', 1);
            this.addPlayerXP(Math.ceil(2 * tree.valueMult));

            if (tree.valueMult > 1) {
              const bonusCash = Math.floor(28 * tree.valueMult * this.getGlobalIncomeMult());
              this.state.cash += bonusCash;
              this.particles?.spawnFloatingText(
                { x: tree.x, y: 2.5, z: tree.z },
                `+$${formatNumber(bonusCash)} (${tree.biome.toUpperCase()})`,
                '#ffd43b',
                1.1
              );
            }

            for (let k = 0; k < 3; k++) {
              if (this.groundLogs.length < 95) {
                this.groundLogs.push({
                  x: tree.x + (Math.random() - 0.5) * 2.4,
                  z: tree.z + (Math.random() - 0.5) * 2.4,
                  rotY: Math.random() * Math.PI,
                  bob: Math.random() * 6,
                  valueMult: tree.valueMult || 1,
                });
              }
            }
          }
        } else {
          tree.shakeAmp = Math.max(0, tree.shakeAmp - dt * 1.5);
        }
      } else if (tree.state === 'falling') {
        tree.fallProgress += dt * 3.2;
        if (tree.fallProgress >= 1) {
          tree.state = 'stump';
          tree.regrowTimer = regrowDuration;
        }
      } else if (tree.state === 'stump') {
        tree.regrowTimer -= dt;
        if (tree.regrowTimer <= 0) {
          tree.state = 'growing';
          tree.growProgress = 0.18;
        }
      } else if (tree.state === 'growing') {
        tree.growProgress += dt * 1.3;
        if (tree.growProgress >= 1) {
          tree.state = 'mature';
          tree.hp = tree.maxHp || 1.0;
          tree.growProgress = 1.0;
        }
      }
    }

    // Magnetic Log Pickup
    for (let i = this.groundLogs.length - 1; i >= 0; i--) {
      const gl = this.groundLogs[i];
      gl.bob += dt * 3;
      if (tr.carrying < maxCarry && Math.hypot(gl.x - tr.x, gl.z - tr.z) < 2.65) {
        tr.carrying++;
        this.groundLogs.splice(i, 1);
        sound.playStackPop(tr.carrying);
      }
    }

    // Unload at Factory Raw Log Yard (-1.5, 0.2) OR Fence Pad (-29.5, 14.5)
    if (
      tr.carrying > 0 &&
      (Math.hypot(tr.x - -29.5, tr.z - 14.5) < 3.0 || Math.hypot(tr.x - -1.5, tr.z - -1.5) < 3.8)
    ) {
      this._dropCd = (this._dropCd || 0) + dt;
      if (this._dropCd >= 0.08) {
        this._dropCd = 0;
        tr.carrying--;
        arc.baseWoodPile++;
        this.state.buffers.rawLogs = Math.min(120, this.state.buffers.rawLogs + 1);
        sound.playDropWood();
      }
    }

    // Saw Bench Unlock & Feed (-21.8, 13.8)
    if (Math.hypot(tr.x - -21.8, tr.z - 13.8) < 2.8) {
      if (!arc.sawBenchUnlocked && this.state.cash >= 10) {
        const pay = Math.min(this.state.cash, Math.ceil(260 * dt), 300 - arc.sawBenchPaid);
        if (pay > 0) {
          this.state.cash -= pay;
          arc.sawBenchPaid += pay;
          if (arc.sawBenchPaid >= 300) {
            arc.sawBenchUnlocked = true;
            sound.playEvolution();
            this.particles?.spawnUpgradeBurst({ x: -21.8, z: 13.8 }, 0x228be6);
            this.toast('Đã mở khóa Bàn Cưa Tròn! Tự động xẻ gỗ nhận tiền mặt!');
          }
        }
      } else if (arc.sawBenchUnlocked && tr.carrying > 0 && arc.sawBenchBuffer < 500) {
        this._benchDrop = (this._benchDrop || 0) + dt;
        if (this._benchDrop >= 0.08) {
          this._benchDrop = 0;
          tr.carrying--;
          arc.sawBenchBuffer++;
          sound.playDropWood();
        }
      }
    }

    if (arc.sawBenchUnlocked && arc.sawBenchBuffer > 0) {
      this._benchCutTimer = (this._benchCutTimer || 0) + dt;
      if (this._benchCutTimer >= 0.55) {
        this._benchCutTimer = 0;
        arc.sawBenchBuffer--;
        const payout = Math.floor(26 * this.getGlobalIncomeMult() * (1 + arc.sawLevel * 0.35));
        this.state.cash += payout;
        this.state.buffers.rawLogs = Math.min(120, this.state.buffers.rawLogs + 1);
        this.particles?.spawnWoodChips({ x: -21.8, y: 1.0, z: 13.8 }, 2, false);
        this.particles?.spawnFloatingText({ x: -21.8, y: 1.6, z: 13.8 }, `+$${formatNumber(payout)}`, '#51cf66', 0.92);
      }
    }

    // Red Pickup Truck Load Pad (-21.4, 20.5)
    const pk = this.pickupTruck;
    if (pk.state === 'parked' && tr.carrying > 0 && Math.hypot(tr.x - -21.4, tr.z - 20.5) < 2.9) {
      this._truckDrop = (this._truckDrop || 0) + dt;
      if (this._truckDrop >= 0.09) {
        this._truckDrop = 0;
        tr.carrying--;
        this.loadLogIntoPickup();
      }
    }

    if (pk.state === 'departing') {
      pk.driveOffset += dt * 13;
      if (pk.driveOffset >= 15) {
        pk.state = 'returning';
        pk.loaded = 0;
        const cashEarned = Math.floor(360 * this.getGlobalIncomeMult() * (1 + arc.sawLevel * 0.4));
        this.state.cash += cashEarned;
        this.addPlayerXP(6);
        arc.totalDistributed += 10;
        sound.playCash();
        this.particles?.spawnFloatingText({ x: -18, y: 2.3, z: 20.5 }, `+$${formatNumber(cashEarned)}!`, '#ffd43b', 1.25);
        this.advanceQuest('deliver_pickup', 1);
      }
    } else if (pk.state === 'returning') {
      pk.driveOffset = Math.max(0, pk.driveOffset - dt * 13);
      if (pk.driveOffset <= 0) {
        pk.driveOffset = 0;
        pk.state = 'parked';
      }
    }

    // Helper Workers AI (West side logs)
    const helperCap = 4 + arc.helperLevel * 2;
    const helperSpd = 5.0 + arc.helperLevel * 0.5;
    for (const h of this.helpers) {
      let tx = -25;
      let tz = 14;
      const westLogs = this.groundLogs.filter((g) => g.x < 10);

      if (h.carrying >= helperCap || (h.carrying > 0 && westLogs.length === 0)) {
        if (pk.state === 'parked' && pk.loaded < pk.capacity) {
          tx = -21.4;
          tz = 20.5;
        } else if (arc.sawBenchUnlocked && arc.sawBenchBuffer < 500) {
          tx = -21.8;
          tz = 13.8;
        } else {
          tx = -29.5;
          tz = 14.5;
        }
      } else if (westLogs.length > 0) {
        let best = westLogs[0];
        let bestDist = Infinity;
        for (const gl of westLogs) {
          const d = Math.hypot(gl.x - h.x, gl.z - h.z);
          if (d < bestDist) {
            bestDist = d;
            best = gl;
          }
        }
        tx = best.x;
        tz = best.z;
      }

      const dx = tx - h.x;
      const dz = tz - h.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.55) {
        h.moving = true;
        h.x += (dx / dist) * helperSpd * dt;
        h.z += (dz / dist) * helperSpd * dt;
        h.angle = Math.atan2(dx, dz);
      } else h.moving = false;

      if (h.carrying < helperCap) {
        for (let i = this.groundLogs.length - 1; i >= 0; i--) {
          if (Math.hypot(this.groundLogs[i].x - h.x, this.groundLogs[i].z - h.z) < 1.4) {
            h.carrying++;
            this.groundLogs.splice(i, 1);
            break;
          }
        }
      }

      if (h.carrying > 0) {
        if (pk.state === 'parked' && Math.hypot(h.x - -21.4, h.z - 20.5) < 1.7) {
          h.carrying--;
          this.loadLogIntoPickup();
        } else if (arc.sawBenchUnlocked && Math.hypot(h.x - -21.8, h.z - 13.8) < 1.7) {
          h.carrying--;
          arc.sawBenchBuffer++;
        } else if (Math.hypot(h.x - -29.5, h.z - 14.5) < 1.7) {
          h.carrying--;
          arc.baseWoodPile++;
          this.state.buffers.rawLogs = Math.min(120, this.state.buffers.rawLogs + 1);
        }
      }
    }
  }

  detectNearbyInteractable() {
    if (this.state.cameraMode === 'factory') {
      this.nearbyPrompt = null;
      return;
    }
    const px = this.state.cameraMode === 'walk' ? this.foreman.x : this.tractor.x;
    const pz = this.state.cameraMode === 'walk' ? this.foreman.z : this.tractor.z;

    for (const cfg of MACHINES_CONFIG) {
      if (Math.hypot(px - cfg.pos.x, pz - cfg.pos.z) < 4.6) {
        const mst = this.state.machines[cfg.id];
        this.nearbyPrompt = {
          label: mst.unlocked
            ? `[E] Quản lý ${cfg.viName} (Lv.${mst.level})`
            : `[E] Mở khóa ${cfg.viName} ($${formatNumber(cfg.unlockCost)})`,
          execute: () => this.onHotkeyAction?.({ interactType: 'machine', machineId: cfg.id }),
        };
        return;
      }
    }

    if (Math.hypot(px - -1.5, pz - 31.8) < 6.5) {
      this.nearbyPrompt = {
        label: '[E] Kho Đóng Gói & Xuất Đơn Hàng',
        execute: () => this.onHotkeyAction?.({ interactType: 'packaging' }),
      };
      return;
    }

    if (this.vipOffer.active && Math.hypot(px - -11.8, pz - 38.0) < 5.5) {
      this.nearbyPrompt = {
        label: `[E] Nhận Thưởng Nhà Đầu Tư VIP (+$${formatNumber(this.vipOffer.cashReward)})`,
        execute: () => this.claimVipVan(),
      };
      return;
    }

    if (Math.hypot(px - 33, pz - 18) < 11) {
      this.nearbyPrompt = {
        label: '[E] Xưởng Xây Nhà Thị Trấn Gỗ (Lumber Town)',
        execute: () => this.onHotkeyAction?.({ interactType: 'workshop' }),
      };
      return;
    }

    this.nearbyPrompt = null;
  }

  loadLogIntoPickup() {
    const pk = this.pickupTruck;
    if (pk.state !== 'parked') return;
    pk.loaded++;
    sound.playDropWood();
    if (pk.loaded >= pk.capacity) {
      pk.state = 'departing';
      sound.playHorn();
    }
  }

  updateForestsAndTrucks(dt) {
    let unlockedLots = 0;
    FOREST_LOTS.forEach((lotCfg) => {
      const fs = this.state.forests[lotCfg.id];
      if (!fs || !fs.unlocked) return;
      unlockedLots++;
      const sp = TREE_SPECIES[fs.species] || TREE_SPECIES.pine;
      const growRate = (1 / sp.growSeconds) * (1 + (this.state.planterLevel - 1) * 0.25);
      this.forestTrees[lotCfg.id].forEach((t) => {
        if (t.stage === 'stump' && this.state.planterCount > 0) {
          t.stage = 'growing';
          t.growth = 0.12;
        } else if (t.stage === 'growing') {
          t.growth += growRate * dt;
          if (t.growth >= 1) {
            t.growth = 1;
            t.stage = 'mature';
          }
        }
      });
    });

    const harvestSpeed = unlockedLots * (0.48 + (this.state.lumberjackLevel - 1) * 0.22);
    this.harvestAccum += harvestSpeed * dt;
    if (this.harvestAccum >= 1) {
      this.harvestAccum -= 1;
      for (const lotCfg of FOREST_LOTS) {
        if (!this.state.forests[lotCfg.id]?.unlocked) continue;
        const mature = this.forestTrees[lotCfg.id].find((t) => t.stage === 'mature');
        if (mature && this.state.buffers.forestLogs < 60) {
          mature.stage = 'stump';
          mature.growth = 0;
          this.state.buffers.forestLogs += 2;
          break;
        }
      }
    }

    const ct = this.craneTruck;
    const larryMult = this.getManagerMultiplier('larry');
    ct.capacity = 5 + this.state.logTruckLevel * 3;
    const truckSpeed = (4.0 + this.state.logTruckLevel * 0.65) * (larryMult > 1 ? 1.25 : 1);

    if (ct.phase === 'loading') {
      ct.timer += dt;
      if (ct.timer >= 0.7) {
        ct.timer = 0;
        const take = Math.min(ct.capacity - ct.carrying, this.state.buffers.forestLogs);
        ct.carrying += take;
        this.state.buffers.forestLogs -= take;
        if (ct.carrying > 0) {
          ct.phase = 'toFactory';
          ct.dir = 1;
        }
      }
    } else if (ct.phase === 'toFactory') {
      ct.x += truckSpeed * dt;
      if (ct.x >= -1.5) {
        ct.x = -1.5;
        ct.phase = 'unloading';
        ct.timer = 0;
      }
    } else if (ct.phase === 'unloading') {
      ct.timer += dt;
      if (ct.timer >= 0.65) {
        this.state.buffers.rawLogs = Math.min(120, this.state.buffers.rawLogs + ct.carrying);
        ct.carrying = 0;
        ct.phase = 'toForest';
        ct.dir = -1;
      }
    } else if (ct.phase === 'toForest') {
      ct.x -= truckSpeed * dt;
      if (ct.x <= -5.5) {
        ct.x = -5.5;
        ct.phase = 'loading';
        ct.timer = 0;
      }
    }
  }

  updateSawmillMachines(dt) {
    MACHINES_CONFIG.forEach((cfg) => {
      const mst = this.state.machines[cfg.id];
      if (!mst.unlocked || mst.sleeping) return;

      const stats = this.getMachineStats(cfg.id);
      if (!mst.working) {
        if ((this.state.buffers[cfg.inputType] || 0) >= 1 && (mst.outputBuffer || 0) < 20) {
          this.state.buffers[cfg.inputType] -= 1;
          mst.working = true;
          mst.progress = 0;
        }
      } else {
        mst.progress += dt / stats.cycleSec;
        if (mst.progress >= 1) {
          mst.progress = 0;
          mst.working = false;
          mst.outputBuffer = (mst.outputBuffer || 0) + 1;
          this.state.cash += stats.income;
          this.state.stats.logsProcessed++;

          this.particles?.spawnFloatingText(
            { x: cfg.pos.x, y: 2.2, z: cfg.pos.z },
            `+$${formatNumber(stats.income)}`,
            '#ffd43b',
            0.95
          );

          const mgr = this.state.managers[cfg.managerId];
          if (!mgr || !mgr.unlocked) {
            mst.cyclesSinceWake = (mst.cyclesSinceWake || 0) + 1;
            if (mst.cyclesSinceWake >= 7 && Math.random() < 0.35) mst.sleeping = true;
          }
        }
      }
    });
  }

  updateForklifts(dt) {
    const fkSpeed = 5.8 + this.state.forkliftLevel * 0.85;
    const fkCap = 2 + this.state.forkliftLevel;

    const stagePairs = [
      { fkIdx: 0, fromIds: ['debarker_1', 'debarker_2'], nextStageIds: ['canting_1', 'canting_2'], bufferKey: 'peeledLogs' },
      { fkIdx: 1, fromIds: ['canting_1', 'canting_2'], nextStageIds: ['resawing_1', 'resawing_2'], bufferKey: 'cants', warehouseKey: 'cants' },
      { fkIdx: 2, fromIds: ['resawing_1', 'resawing_2'], nextStageIds: ['sanding_1', 'sanding_2'], bufferKey: 'roughPlanks', warehouseKey: 'roughPlanks' },
      { fkIdx: 3, fromIds: ['sanding_1', 'sanding_2'], nextStageIds: [], bufferKey: null, warehouseKey: 'smoothLumber' },
    ];

    stagePairs.forEach((sp) => {
      const fk = this.forklifts[sp.fkIdx];
      fk.z += fk.dir * fkSpeed * dt;

      if (fk.z >= fk.maxZ) {
        fk.z = fk.maxZ;
        fk.dir = -1;
        if (fk.carrying > 0) {
          const anyNextUnlocked = sp.nextStageIds.some((id) => this.state.machines[id]?.unlocked);
          if (sp.bufferKey && anyNextUnlocked && this.state.buffers[sp.bufferKey] < 24) {
            this.state.buffers[sp.bufferKey] += fk.carrying;
            if (sp.warehouseKey && this.state.buffers[sp.bufferKey] > 10) {
              this.state.warehouse[sp.warehouseKey] += 1;
              this.state.buffers[sp.bufferKey] -= 1;
            }
          } else if (sp.warehouseKey) {
            this.state.warehouse[sp.warehouseKey] = Math.min(300, this.state.warehouse[sp.warehouseKey] + fk.carrying);
          } else {
            this.state.warehouse.cants = Math.min(300, this.state.warehouse.cants + fk.carrying);
          }
          fk.carrying = 0;
        }
      } else if (fk.z <= fk.minZ) {
        fk.z = fk.minZ;
        fk.dir = 1;
        let picked = 0;
        sp.fromIds.forEach((id) => {
          const mst = this.state.machines[id];
          if (mst && mst.outputBuffer > 0 && picked < fkCap) {
            const take = Math.min(fkCap - picked, mst.outputBuffer);
            mst.outputBuffer -= take;
            picked += take;
          }
        });
        fk.carrying = picked;
      }
    });
  }

  updateOrdersAndHouses(dt) {
    if (!this.state.activeOrder && this.state.managers.samuel?.unlocked) {
      const readyOrder = this.state.orders.find((o) => (this.state.warehouse[o.itemType] || 0) >= o.qty);
      if (readyOrder) this.acceptOrder(readyOrder.id);
    }

    if (this.state.activeOrder) {
      const ao = this.state.activeOrder;
      ao.progress += dt / ao.duration;
      this.deliveryTruck.loadedVisual = Math.ceil(ao.progress * 4);
      this.deliveryTruck.zOffset = ao.progress > 0.78 ? (ao.progress - 0.78) * 32 : 0;

      if (ao.progress >= 1) {
        const samuelMult = this.getManagerMultiplier('samuel');
        const cashGain = Math.floor(ao.cashReward * samuelMult);
        this.state.cash += cashGain;
        this.state.bizPoints += ao.bizReward;
        this.state.nails += ao.nailsReward;
        this.state.paint += ao.paintReward;
        this.state.stats.ordersCompleted++;
        this.state.activeOrder = null;
        this.deliveryTruck.zOffset = 0;
        this.deliveryTruck.loadedVisual = 0;

        sound.playCash();
        this.particles?.spawnFloatingText(
          { x: -1.5, y: 3.6, z: 33 },
          `+$${formatNumber(cashGain)} & +${ao.bizReward} Biz!`,
          '#51cf66',
          1.2
        );
        this.advanceQuest('complete_order', 1);
        this.addLumberPassXP(25);
        this.generateOrders();
        this.notifyUI();
      }
    }

    WORKSHOP_HOUSES.forEach((hCfg) => {
      const hs = this.state.houses[hCfg.id];
      if (hs && hs.building) {
        hs.progress += dt / hCfg.buildSec;
        if (hs.progress >= 1) {
          hs.building = false;
          hs.progress = 0;
          hs.builtCount++;
          this.state.reputation += hCfg.repReward;
          sound.playEvolution();
          this.toast(`Hoàn thành ${hCfg.name} (Cấp ${hs.builtCount}) tại Thị Trấn Gỗ!`);
          this.notifyUI();
        }
      }
    });
  }

  updateVipTimer(dt) {
    if (!this.vipOffer.active) {
      this.vipOffer.timer -= dt;
      if (this.vipOffer.timer <= 0) {
        this.vipOffer.active = true;
        this.vipOffer.timer = 28;
        this.vipOffer.cashReward = Math.floor(Math.max(450, this.getTotalIncomePerMin() * 0.75));
        sound.playHorn();
        this.notifyUI();
      }
    } else {
      this.vipOffer.timer -= dt;
      if (this.vipOffer.timer <= 0) {
        this.vipOffer.active = false;
        this.vipOffer.timer = 40;
        this.notifyUI();
      }
    }
  }

  saveGame() {
    try {
      this.state.lastSavedAt = Date.now();
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore quota
    }
  }

  loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return;

      this.state = {
        ...this.state,
        ...parsed,
        arcade: { ...this.state.arcade, ...(parsed.arcade || {}) },
        buffers: { ...this.state.buffers, ...(parsed.buffers || {}) },
        warehouse: { ...this.state.warehouse, ...(parsed.warehouse || {}) },
        machines: { ...this.state.machines, ...(parsed.machines || {}) },
        forests: { ...this.state.forests, ...(parsed.forests || {}) },
        managers: { ...this.state.managers, ...(parsed.managers || {}) },
        houses: { ...this.state.houses, ...(parsed.houses || {}) },
      };
      this.syncHelpersCount();
      this.ensureQuests();
      if (!this.state.orders || this.state.orders.length === 0) this.generateOrders();

      const elapsedSec = Math.floor((Date.now() - (parsed.lastSavedAt || Date.now())) / 1000);
      if (elapsedSec >= 30) {
        const cappedMin = Math.min(240, elapsedSec / 60);
        const offlineEarned = Math.floor(this.getTotalIncomePerMin() * cappedMin * 0.65);
        if (offlineEarned > 20) {
          this.state.cash += offlineEarned;
          this.offlineReport = { seconds: elapsedSec, earned: offlineEarned };
        }
      }
    } catch {
      // Fallback
    }
  }

  resetSave() {
    localStorage.removeItem(SAVE_KEY);
    window.location.reload();
  }

  notifyUI() {
    if (this.onStateChange) this.onStateChange();
  }

  toast(msg) {
    if (this.onToast) this.onToast(msg);
  }
}

function THREE_MathUtils_lerp(a, b, t) {
  return a + (b - a) * t;
}
