import {
  MACHINES_CONFIG,
  FOREST_LOTS,
  TREE_SPECIES,
  MANAGERS_CONFIG,
  WORKSHOP_HOUSES,
  SAWMILL_TIERS,
  formatNumber,
} from '../data/gameData.js';
import { sound } from '../audio/soundEngine.js';
import { icon } from './icons.js';

const ITEM_NAMES = {
  rawLogs: 'Gỗ Tròn Thô',
  peeledLogs: 'Gỗ Bóc Vỏ',
  cants: 'Phôi Vuông (Cants)',
  roughPlanks: 'Ván Xẻ Thô',
  smoothLumber: 'Gỗ Nhám Mịn',
};

const ITEM_SVG = {
  rawLogs: icon('log'),
  peeledLogs: icon('peeled'),
  cants: icon('cant'),
  roughPlanks: icon('plank'),
  smoothLumber: icon('smooth'),
};

export class GameHUD {
  constructor(sim, world, hudEl, modalEl, toastEl) {
    this.sim = sim;
    this.world = world;
    this.hudEl = hudEl;
    this.modalEl = modalEl;
    this.toastEl = toastEl;

    this.activeModal = null;
    this.forestTab = 'forests';
    this.lastChestRewards = null;

    this.buildPCHUD();
    this.bindHotkeys();

    this.sim.onStateChange = () => {
      this.refreshHUD();
      if (this.activeModal) this.renderModal();
    };
    this.sim.onToast = (msg) => this.showToast(msg);

    this.refreshHUD();
    if (this.sim.offlineReport) {
      this.openModal('offline');
    }
  }

  bindHotkeys() {
    this.sim.onHotkeyAction = (act) => {
      if (typeof act === 'object' && act.interactType) {
        this.handleWorldInteract(act);
        return;
      }
      if (act === 'cycleMode') {
        const next = this.sim.state.cameraMode === 'tractor' ? 'factory' : 'tractor';
        this.switchMode(next);
      } else if (act === 'toggleCabin') {
        if (this.sim.state.cameraMode !== 'tractor') this.switchMode('tractor');
        this.world.cabinView = !this.world.cabinView;
        this.showToast(
          this.world.cabinView ? 'Góc nhìn Cabin Lái Xe (Nhấn [C] để đổi lại)' : 'Góc nhìn Thứ 3 Thế Giới Mở'
        );
        this.refreshHUD();
      } else if (act === 'escape') {
        this.closeModal();
      } else if (act === 'key_1') this.openModal('forests');
      else if (act === 'key_2') this.openModal('orders');
      else if (act === 'key_3') this.openModal('managers');
      else if (act === 'key_4') this.openModal('chests');
      else if (act === 'key_5') this.openModal('workshop');
      else if (act === 'key_6') this.openModal('empire');
      else if (act === 'key_x') this.openModal('boost');
    };
  }

  buildPCHUD() {
    this.hudEl.innerHTML = `
      <!-- TOP-LEFT: Open-World Radar Minimap & Controls Guide -->
      <div class="pc-top-left">
        <div class="minimap-card" title="Nhấp vào bản đồ để di chuyển Camera tới vị trí đó!">
          <canvas id="minimap-canvas" width="176" height="176"></canvas>
          <div class="minimap-footer">
            <span id="ui-biome-label">Thung Lũng Thông Xanh</span>
          </div>
        </div>
        <div class="pc-keyhints">
          <div><kbd>WASD</kbd> Lái / Di chuyển</div>
          <div><kbd>Shift</kbd> Turbo Nitro</div>
          <div><kbd>Chuột</kbd> Xoay 3D &amp; Zoom</div>
          <div><kbd>F</kbd> Xuống đi bộ • <kbd>C</kbd> Cabin</div>
          <div><kbd>Tab</kbd> Đổi Camera • <kbd>L</kbd> Ngày/Đêm</div>
        </div>
      </div>

      <!-- TOP-CENTER: Sleek PC Widescreen Resource Bar & Camera Mode Switcher -->
      <div class="pc-top-center">
        <div class="pc-res-bar">
          <button class="pc-tier-badge" id="btn-empire-tier" title="Cấp độ Đế Chế Xưởng Gỗ">
            ${icon('crown')}
            <div class="ptb-info">
              <span class="ptb-lvl" id="ui-player-lvl">Tycoon Lv.1</span>
              <strong id="ui-tier-name">Xưởng Gỗ Nhỏ</strong>
            </div>
          </button>

          <div class="pc-res-item" title="Tiền Vàng & Tốc độ thu nhập">
            ${icon('coin')}
            <div class="pri-stack">
              <strong id="ui-cash">0</strong>
              <small id="ui-income-rate">+0/phút</small>
            </div>
          </div>

          <div class="pc-res-item" title="BizPoints (Dùng nâng cấp Quản Lý)">
            ${icon('biz')}
            <strong id="ui-biz">0</strong>
          </div>

          <div class="pc-res-item clickable" id="btn-top-shop" title="Kim Cương">
            ${icon('gem')}
            <strong id="ui-gems">0</strong>
          </div>

          <div class="pc-res-item clickable" id="btn-top-village" title="Vật liệu Xây Thị Trấn Gỗ">
            ${icon('nails')} <strong id="ui-nails">0</strong>
            <span class="sep">|</span>
            ${icon('paint')} <strong id="ui-paint">0</strong>
          </div>

          <div class="pc-util-btns">
            <button class="pc-icon-btn" id="btn-time-day" title="Đổi Ánh Sáng Ngày / Hoàng Hôn / Đêm [L]">☀️</button>
            <button class="pc-icon-btn" id="btn-auto-tractor" title="Bật/Tắt AI Tự Lái Máy Cày">🤖</button>
            <button class="pc-icon-btn" id="btn-sound" title="Bật/Tắt Âm thanh">🔊</button>
          </div>
        </div>

        <div class="pc-mode-strip">
          <div class="pc-mode-group">
            <button class="pcm-btn active" id="mode-tractor">${icon('tractor')} LÁI MÁY CÀY 3D <kbd>Tab</kbd></button>
            <button class="pcm-btn" id="mode-walk">${icon('walk')} ĐI BỘ QUẢN ĐỐC <kbd>F</kbd></button>
            <button class="pcm-btn" id="mode-factory">${icon('factory')} CAMERA RTS 360° <kbd>Tab</kbd></button>
          </div>

          <div class="pc-cam-jumps" id="ui-cam-jumps">
            <button data-jump="mill">Xưởng Xẻ</button>
            <button data-jump="forest">Lâm Trường</button>
            <button data-jump="town">Thị Trấn Gỗ</button>
            <button data-jump="oak">Đồi Sồi Thu</button>
            <button data-jump="golden">Đảo Hoàng Kim</button>
          </div>
        </div>
      </div>

      <!-- TOP-RIGHT: Quest Tracker, VIP Investor & Lumber Pass -->
      <div class="pc-top-right">
        <div class="pc-quest-panel">
          <div class="pqp-header">
            <span>NHIỆM VỤ ĐẾ CHẾ</span>
            <button class="pass-mini-btn" id="btn-open-pass">Lumber Pass</button>
          </div>
          <div class="pqp-list" id="ui-quest-strip"></div>
        </div>

        <button class="vip-banner-btn" id="btn-side-vip" style="display:none">
          ${icon('crown')} NHÀ ĐẦU Tư VIP ĐANG ĐỢI! NHẬN THƯỞNG NGAY!
        </button>
      </div>

      <!-- BOTTOM-LEFT: Vehicle Telemetry, Speedometer, Nitro & Harvester Upgrades -->
      <div class="pc-bottom-left" id="pc-vehicle-hud">
        <div class="telemetry-card">
          <div class="tele-row">
            <div class="speed-box">
              <span class="spd-num" id="ui-speed-kmh">0</span>
              <span class="spd-unit">KM/H</span>
            </div>
            <div class="tele-bars">
              <div class="tbar-line">
                <span>NITRO <kbd>Shift</kbd></span>
                <div class="tbar-track"><div class="tbar-fill nitro" id="ui-nitro-fill"></div></div>
              </div>
              <div class="tbar-line">
                <span id="ui-carry-txt">Gỗ chở: 0/24</span>
                <div class="tbar-track"><div class="tbar-fill wood" id="ui-carry-fill"></div></div>
              </div>
              <div class="tbar-line">
                <span id="ui-pickup-txt">Xe Bán Tải: 2/10</span>
                <div class="tbar-track"><div class="tbar-fill dist" id="ui-dist-fill"></div></div>
              </div>
            </div>
          </div>

          <div class="harvester-upg-strip">
            <button class="hupg-btn" id="btn-arc-base" title="Đưa Máy Cày về Trạm Xưởng Chính">
              <span>Về Trạm</span>
              <strong>BASE</strong>
            </button>
            <button class="hupg-btn" id="btn-cabin-cam" title="Đổi góc nhìn Cabin / Thứ 3 [C]">
              <span>Góc Nhìn</span>
              <strong id="ui-cam-pov">Thứ 3 [C]</strong>
            </button>
            <button class="hupg-btn upg" id="btn-upg-saw">
              <span id="arc-saw-lvl">Lưỡi Cưa Lv.1</span>
              <strong id="arc-saw-cost">$120</strong>
            </button>
            <button class="hupg-btn upg" id="btn-upg-regrow">
              <span id="arc-regrow-lvl">Mọc Rừng Lv.1</span>
              <strong id="arc-regrow-cost">$100</strong>
            </button>
            <button class="hupg-btn upg" id="btn-upg-helper">
              <span id="arc-helper-lvl">Thợ Phụ Lv.1</span>
              <strong id="arc-helper-cost">$180</strong>
            </button>
          </div>
        </div>
      </div>

      <!-- CONTEXT INTERACTION PROMPT ([E]) -->
      <button class="interact-prompt" id="ui-interact-prompt" style="display:none"></button>

      <!-- BOTTOM-CENTER: PC Action Hotbar [1]-[6] & [X] -->
      <div class="pc-bottom-hotbar">
        <button class="hotbar-slot" id="bnav-forests">
          <kbd>1</kbd>
          ${icon('tree')}
          <span>Lâm Nghiệp</span>
        </button>
        <button class="hotbar-slot" id="bnav-orders">
          <kbd>2</kbd>
          ${icon('truck')}
          <span id="ui-order-lbl">Đơn Hàng</span>
          <i class="notif-dot" id="dot-orders" style="display:none"></i>
        </button>
        <button class="hotbar-slot" id="bnav-managers">
          <kbd>3</kbd>
          ${icon('manager')}
          <span>Quản Lý</span>
          <i class="notif-dot" id="dot-managers" style="display:none"></i>
        </button>
        <button class="hotbar-slot" id="bnav-chests">
          <kbd>4</kbd>
          ${icon('chest')}
          <span id="ui-chest-lbl">Mở Rương</span>
          <i class="notif-dot" id="dot-chest" style="display:none"></i>
        </button>
        <button class="hotbar-slot" id="bnav-village">
          <kbd>5</kbd>
          ${icon('house')}
          <span>Thị Trấn Gỗ</span>
        </button>
        <button class="hotbar-slot" id="bnav-empire">
          <kbd>6</kbd>
          ${icon('factory')}
          <span>Đế Chế &amp; Kho</span>
        </button>
        <button class="hotbar-slot boost" id="bnav-x2">
          <kbd>X</kbd>
          ${icon('bolt')}
          <span id="ui-x2-txt">x2 Tiền</span>
        </button>
      </div>
    `;

    this.minimapCanvas = this.hudEl.querySelector('#minimap-canvas');
    this.minimapCtx = this.minimapCanvas.getContext('2d');

    // Click on Minimap -> Jump RTS Camera to that Open-World spot!
    this.minimapCanvas.addEventListener('click', (e) => {
      const rect = this.minimapCanvas.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width;
      const nz = (e.clientY - rect.top) / rect.height;
      const worldX = (nx - 0.5) * 180;
      const worldZ = (nz - 0.5) * 180;
      this.switchMode('factory');
      this.world.focusPosition(worldX, worldZ, 38);
    });

    // Camera Mode Buttons
    this.hudEl.querySelector('#mode-tractor').addEventListener('click', () => this.switchMode('tractor'));
    this.hudEl.querySelector('#mode-walk').addEventListener('click', () => this.sim.toggleWalkMode());
    this.hudEl.querySelector('#mode-factory').addEventListener('click', () => this.switchMode('factory'));

    this.hudEl.querySelectorAll('[data-jump]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sound.playClick();
        this.switchMode('factory');
        const j = btn.dataset.jump;
        if (j === 'mill') this.world.focusPosition(-1.5, 16, 36);
        if (j === 'forest') this.world.focusPosition(-28, -18, 42);
        if (j === 'town') this.world.focusPosition(32, 18, 34);
        if (j === 'oak') this.world.focusPosition(42, -28, 42);
        if (j === 'golden') this.world.focusPosition(44, 52, 42);
      });
    });

    this.hudEl.querySelector('#btn-time-day').addEventListener('click', () => this.sim.cycleTimeOfDay());
    this.hudEl.querySelector('#btn-auto-tractor').addEventListener('click', () => {
      sound.playClick();
      this.sim.state.arcade.autoTractor = !this.sim.state.arcade.autoTractor;
      this.showToast(
        this.sim.state.arcade.autoTractor
          ? 'Đã BẬT AI Tự Lái Máy Cày!'
          : 'Đã TẮT AI Tự Lái Máy Cày.'
      );
      this.refreshHUD();
    });
    this.hudEl.querySelector('#btn-sound').addEventListener('click', (e) => {
      const on = sound.toggle();
      e.currentTarget.textContent = on ? '🔊' : '🔇';
    });

    // Vehicle & Harvester Controls
    this.hudEl.querySelector('#btn-arc-base').addEventListener('click', () => {
      sound.playClick();
      this.sim.tractor.x = -22.2;
      this.sim.tractor.z = 17.5;
      this.sim.tractor.angle = Math.PI / 2;
      this.showToast('Đã đưa Máy Cày về Trạm Xuất Gỗ!');
    });
    this.hudEl.querySelector('#btn-cabin-cam').addEventListener('click', () => {
      this.sim.onHotkeyAction('toggleCabin');
    });
    this.hudEl.querySelector('#btn-upg-saw').addEventListener('click', () => this.sim.buyArcadeUpgrade('saw'));
    this.hudEl.querySelector('#btn-upg-regrow').addEventListener('click', () => this.sim.buyArcadeUpgrade('regrow'));
    this.hudEl.querySelector('#btn-upg-helper').addEventListener('click', () => this.sim.buyArcadeUpgrade('helper'));

    this.hudEl.querySelector('#ui-interact-prompt').addEventListener('click', () => {
      if (this.sim.nearbyPrompt) this.sim.nearbyPrompt.execute();
    });

    // Hotbar & Top Modals
    this.hudEl.querySelector('#bnav-forests').addEventListener('click', () => this.openModal('forests'));
    this.hudEl.querySelector('#bnav-orders').addEventListener('click', () => this.openModal('orders'));
    this.hudEl.querySelector('#bnav-managers').addEventListener('click', () => this.openModal('managers'));
    this.hudEl.querySelector('#bnav-chests').addEventListener('click', () => this.openModal('chests'));
    this.hudEl.querySelector('#bnav-village').addEventListener('click', () => this.openModal('workshop'));
    this.hudEl.querySelector('#bnav-empire').addEventListener('click', () => this.openModal('empire'));
    this.hudEl.querySelector('#bnav-x2').addEventListener('click', () => this.openModal('boost'));

    this.hudEl.querySelector('#btn-empire-tier').addEventListener('click', () => this.openModal('empire'));
    this.hudEl.querySelector('#btn-top-shop').addEventListener('click', () => this.openModal('shop'));
    this.hudEl.querySelector('#btn-top-village').addEventListener('click', () => this.openModal('workshop'));
    this.hudEl.querySelector('#btn-open-pass').addEventListener('click', () => this.openModal('pass'));
    this.hudEl.querySelector('#btn-side-vip').addEventListener('click', () => this.sim.claimVipVan());
  }

  switchMode(mode) {
    sound.playClick();
    this.sim.state.cameraMode = mode;
    this.refreshHUD();
  }

  handleWorldInteract(data) {
    if (!data) return;
    sound.init();
    if (data.interactType === 'tractor') {
      this.switchMode('tractor');
      return;
    }
    if (data.interactType === 'machine') {
      const mst = this.sim.state.machines[data.machineId];
      if (!mst.unlocked) {
        if (!this.sim.unlockMachine(data.machineId)) {
          const cfg = MACHINES_CONFIG.find((m) => m.id === data.machineId);
          this.showToast(`Cần $${formatNumber(cfg.unlockCost)} Vàng để mở khóa ${cfg.viName}!`);
        }
        return;
      }
      if (mst.sleeping) {
        this.sim.wakeMachine(data.machineId);
        return;
      }
      this.openModal('machine', data.machineId);
    } else if (data.interactType === 'forest') {
      this.openModal('forests');
    } else if (data.interactType === 'packaging') {
      this.openModal('orders');
    } else if (data.interactType === 'vipVan') {
      this.sim.claimVipVan();
    } else if (data.interactType === 'workshop') {
      this.openModal('workshop');
    }
  }

  getBiomeNameAt(x, z) {
    if (x >= -14 && x <= 11 && z >= -2 && z <= 36) return 'Khu Công Nghiệp Xưởng Xẻ';
    if (x > 21 && z >= 4 && z <= 32) return 'Thị Trấn Gỗ Ven Sông';
    if (x > 21 && z < -8) return 'Đồi Sồi Mùa Thu (Gỗ x2.2)';
    if (x > 21 && z > 32) return 'Bán Đảo Hoàng Kim (Gỗ x9)';
    if (x < -15 && z < -40) return 'Đỉnh Tùng Đỏ Đại Ngàn (Gỗ x4.5)';
    return 'Thung Lũng Thông Xanh';
  }

  drawMinimap() {
    const ctx = this.minimapCtx;
    if (!ctx) return;
    const w = 176;
    const h = 176;
    const mapCoord = (wx, wz) => [(wx / 180 + 0.5) * w, (wz / 180 + 0.5) * h];

    // Grass base
    ctx.fillStyle = '#2d5a27';
    ctx.fillRect(0, 0, w, h);

    // River & Lake
    const [rx] = mapCoord(16.5, 0);
    ctx.fillStyle = '#1c7ed6';
    ctx.fillRect(rx - 5, 0, 10, h);
    const [lx, lz] = mapCoord(18, 72);
    ctx.beginPath();
    ctx.arc(lx, lz, 20, 0, Math.PI * 2);
    ctx.fill();

    // Two Wooden Bridges
    ctx.fillStyle = '#d99b52';
    for (const bz of [-8, 18]) {
      const [, py] = mapCoord(16.5, bz);
      ctx.fillRect(rx - 8, py - 4, 16, 8);
    }

    // Factory compound
    const [fx, fz] = mapCoord(-1.5, 17);
    ctx.fillStyle = '#868e96';
    ctx.fillRect(fx - 11, fz - 18, 22, 36);

    // Lumber Town plots
    const [tx, tz] = mapCoord(33, 18);
    ctx.fillStyle = '#c97a3e';
    ctx.fillRect(tx - 9, tz - 10, 18, 20);

    // Open-World Trees color-coded by Biome
    for (const t of this.sim.arcadeTrees) {
      if (t.state !== 'mature') continue;
      const [px, pz] = mapCoord(t.x, t.z);
      ctx.fillStyle =
        t.biome === 'oak'
          ? '#ff922b'
          : t.biome === 'redwood'
          ? '#20c997'
          : t.biome === 'golden'
          ? '#ffd43b'
          : '#51cf66';
      ctx.fillRect(px - 1.5, pz - 1.5, 3, 3);
    }

    // Tractor marker & heading arrow
    const pxPos =
      this.sim.state.cameraMode === 'walk' ? this.sim.foreman : this.sim.tractor;
    const [px, pz] = mapCoord(pxPos.x, pxPos.z);
    ctx.save();
    ctx.translate(px, pz);
    ctx.rotate(-pxPos.angle + Math.PI);
    ctx.fillStyle = '#ff4d4f';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(5, 5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  refreshHUD() {
    const st = this.sim.state;
    const mode = st.cameraMode;

    this.hudEl.querySelector('#mode-tractor').classList.toggle('active', mode === 'tractor');
    this.hudEl.querySelector('#mode-walk').classList.toggle('active', mode === 'walk');
    this.hudEl.querySelector('#mode-factory').classList.toggle('active', mode === 'factory');

    // Resources
    const curTier = SAWMILL_TIERS[st.sawmillTier - 1];
    this.hudEl.querySelector('#ui-player-lvl').textContent = `Tycoon Lv.${st.playerLevel}`;
    this.hudEl.querySelector('#ui-tier-name').textContent = curTier.name.split('(')[0].trim();
    this.hudEl.querySelector('#ui-cash').textContent = `$${formatNumber(st.cash)}`;
    this.hudEl.querySelector('#ui-income-rate').textContent = `+$${formatNumber(this.sim.getTotalIncomePerMin())}/phút`;
    this.hudEl.querySelector('#ui-biz').textContent = formatNumber(st.bizPoints);
    this.hudEl.querySelector('#ui-gems').textContent = formatNumber(st.gems);
    this.hudEl.querySelector('#ui-nails').textContent = formatNumber(st.nails);
    this.hudEl.querySelector('#ui-paint').textContent = formatNumber(st.paint);

    const todIcon = st.timeOfDay === 'sunset' ? '🌅' : st.timeOfDay === 'night' ? '🌙' : '☀️';
    this.hudEl.querySelector('#btn-time-day').textContent = todIcon;
    this.hudEl.querySelector('#btn-auto-tractor').classList.toggle('active-glow', st.arcade.autoTractor);

    // Biome & Minimap
    const refPos = mode === 'walk' ? this.sim.foreman : mode === 'tractor' ? this.sim.tractor : this.world.rtsTarget;
    this.hudEl.querySelector('#ui-biome-label').textContent = this.getBiomeNameAt(refPos.x, refPos.z);
    this.drawMinimap();

    // Quests
    const qStrip = this.hudEl.querySelector('#ui-quest-strip');
    qStrip.innerHTML = st.quests
      .map((q) => {
        const done = q.progress >= q.target;
        const rLabel =
          q.rewardType === 'cash'
            ? `$${formatNumber(q.amount)}`
            : q.rewardType === 'biz'
            ? `${q.amount} Biz`
            : q.rewardType === 'gems'
            ? `${q.amount} Gem`
            : `${q.amount} Rương`;
        if (done) {
          return `<button class="pqp-item ready" data-claim="${q.id}">
            <span>NHẬN THƯỞNG: +${rLabel}</span>
          </button>`;
        }
        const pct = Math.round((q.progress / q.target) * 100);
        return `<div class="pqp-item">
          <div class="pqpi-top"><span>${q.title}</span><strong>${q.progress}/${q.target}</strong></div>
          <div class="pqpi-bar"><div class="pqpi-fill" style="width:${pct}%"></div></div>
        </div>`;
      })
      .join('');
    qStrip.querySelectorAll('[data-claim]').forEach((btn) => {
      btn.addEventListener('click', () => this.sim.claimQuest(btn.dataset.claim));
    });

    this.hudEl.querySelector('#btn-side-vip').style.display = this.sim.vipOffer.active ? 'flex' : 'none';

    // Vehicle Telemetry Card
    const tr = this.sim.tractor;
    const pk = this.sim.pickupTruck;
    const maxCarry = 16 + st.arcade.helperLevel * 8;
    const kmh = Math.round(Math.abs(tr.speed) * 3.8);
    this.hudEl.querySelector('#ui-speed-kmh').textContent = kmh;
    this.hudEl.querySelector('#ui-nitro-fill').style.width = `${Math.round(tr.nitro)}%`;
    this.hudEl.querySelector('#ui-carry-txt').textContent = `Gỗ chở: ${tr.carrying}/${maxCarry}`;
    this.hudEl.querySelector('#ui-carry-fill').style.width = `${Math.min(100, Math.round((tr.carrying / maxCarry) * 100))}%`;
    this.hudEl.querySelector('#ui-pickup-txt').textContent = `Xe Bán Tải: ${pk.loaded}/${pk.capacity}`;
    this.hudEl.querySelector('#ui-dist-fill').style.width = `${Math.round((pk.loaded / pk.capacity) * 100)}%`;
    this.hudEl.querySelector('#ui-cam-pov').textContent = this.world.cabinView ? 'Cabin [C]' : 'Thứ 3 [C]';

    this.hudEl.querySelector('#arc-saw-lvl').textContent = `Lưỡi Cưa Lv.${st.arcade.sawLevel}`;
    this.hudEl.querySelector('#arc-saw-cost').textContent = `$${formatNumber(this.sim.getArcadeUpgradeCost('saw'))}`;
    this.hudEl.querySelector('#arc-regrow-lvl').textContent = `Mọc Rừng Lv.${st.arcade.regrowLevel}`;
    this.hudEl.querySelector('#arc-regrow-cost').textContent = `$${formatNumber(this.sim.getArcadeUpgradeCost('regrow'))}`;
    this.hudEl.querySelector('#arc-helper-lvl').textContent = `Thợ Phụ Lv.${st.arcade.helperLevel}`;
    this.hudEl.querySelector('#arc-helper-cost').textContent = `$${formatNumber(this.sim.getArcadeUpgradeCost('helper'))}`;

    // Nearby [E] Prompt
    const promptEl = this.hudEl.querySelector('#ui-interact-prompt');
    if (this.sim.nearbyPrompt) {
      promptEl.style.display = 'block';
      promptEl.textContent = this.sim.nearbyPrompt.label;
    } else {
      promptEl.style.display = 'none';
    }

    // Hotbar notifications
    const chestReady = st.chestsInventory > 0 || st.freeChestCooldown <= 0;
    this.hudEl.querySelector('#dot-chest').style.display = chestReady ? 'block' : 'none';
    this.hudEl.querySelector('#ui-chest-lbl').textContent =
      st.chestsInventory > 0 ? `Rương (${st.chestsInventory})` : 'Mở Rương';

    const anyOrderReady = !st.activeOrder && st.orders.some((o) => (st.warehouse[o.itemType] || 0) >= o.qty);
    this.hudEl.querySelector('#dot-orders').style.display = anyOrderReady ? 'block' : 'none';
    this.hudEl.querySelector('#ui-order-lbl').textContent = st.activeOrder
      ? `Bốc ${Math.round(st.activeOrder.progress * 100)}%`
      : 'Đơn Hàng';

    const anyMgrUpgradable = MANAGERS_CONFIG.some((m) => {
      const ms = st.managers[m.id];
      const req = this.sim.getManagerUpgradeCost(m.id);
      return ms.cards >= req.cardsReq && st.bizPoints >= req.bizReq;
    });
    this.hudEl.querySelector('#dot-managers').style.display = anyMgrUpgradable ? 'block' : 'none';

    this.hudEl.querySelector('#ui-x2-txt').textContent =
      st.x2BoostRemaining > 0 ? `x2 (${Math.ceil(st.x2BoostRemaining)}s)` : 'x2 Tiền';
  }

  openModal(type, id = null) {
    sound.playClick();
    this.activeModal = { type, id };
    this.renderModal();
  }

  closeModal() {
    this.activeModal = null;
    this.modalEl.innerHTML = '';
    this.modalEl.className = '';
  }

  renderModal() {
    if (!this.activeModal) return;
    const { type, id } = this.activeModal;

    if (type === 'machine') {
      this.renderMachineInspector(id);
      return;
    }

    this.modalEl.className = 'modal-backdrop';
    let contentHTML = '';
    if (type === 'forests') contentHTML = this.buildForestsModalHTML();
    else if (type === 'orders') contentHTML = this.buildOrdersModalHTML();
    else if (type === 'managers') contentHTML = this.buildManagersModalHTML();
    else if (type === 'chests') contentHTML = this.buildChestsModalHTML();
    else if (type === 'workshop') contentHTML = this.buildWorkshopModalHTML();
    else if (type === 'boost') contentHTML = this.buildBoostModalHTML();
    else if (type === 'empire') contentHTML = this.buildEmpireModalHTML();
    else if (type === 'pass') contentHTML = this.buildPassModalHTML();
    else if (type === 'shop') contentHTML = this.buildShopModalHTML();
    else if (type === 'offline') contentHTML = this.buildOfflineModalHTML();

    this.modalEl.innerHTML = contentHTML;
    this.bindModalActions();
  }

  // Sleek PC Right-Side Inspector Drawer so 3D Factory stays completely visible!
  renderMachineInspector(machineId) {
    const cfg = MACHINES_CONFIG.find((m) => m.id === machineId) || MACHINES_CONFIG[0];
    const mst = this.sim.state.machines[cfg.id];
    const stats = this.sim.getMachineStats(cfg.id);
    const mgrCfg = MANAGERS_CONFIG.find((m) => m.id === cfg.managerId);
    const mgrSt = this.sim.state.managers[cfg.managerId];
    const mgrReq = this.sim.getManagerUpgradeCost(cfg.managerId);

    const buyMult = this.sim.state.buyMultiplier;
    let upgLevels = 1;
    let upgCost = 0;
    if (buyMult === 'MAX') {
      const mRes = this.sim.getMaxAffordableLevels(cfg.id);
      upgLevels = mRes.count;
      upgCost = mRes.cost;
    } else {
      upgLevels = Math.min(Number(buyMult) || 1, 200 - mst.level);
      upgCost = this.sim.getMachineUpgradeCost(cfg.id, Math.max(1, upgLevels));
    }
    const optCost = this.sim.getMachineOptimizeCost(cfg.id);

    const ms = stats.msInfo;
    const msProgress = Math.min(
      100,
      Math.max(5, Math.round(((mst.level - ms.prevLevel) / Math.max(1, ms.nextMilestone.level - ms.prevLevel)) * 100))
    );
    const spdPct = Math.round((mst.speedLevel / 25) * 100);

    this.modalEl.className = 'pc-drawer-wrap';
    this.modalEl.innerHTML = `
      <div class="machine-sheet pc-drawer">
        <div class="ms-header">
          <button class="ms-nav-arrow" data-cycle-machine="-1">◀</button>
          <div class="ms-title">${cfg.name} • ${cfg.viName}</div>
          <button class="ms-nav-arrow" data-cycle-machine="1">▶</button>
          <button class="ms-close" data-close-modal>✖</button>
        </div>

        <div class="ms-body">
          <div class="ms-top-grid">
            <div class="ms-info-card">
              <div class="msi-row">
                <span>Chu kỳ xử lý:</span>
                <strong class="inline-svg">${ITEM_SVG[cfg.inputType]} ➜ ${ITEM_SVG[cfg.outputType]} ${stats.cycleSec.toFixed(1)}s</strong>
              </div>
              <div class="msi-row">
                <span>Doanh thu:</span>
                <strong class="gold-txt">$${formatNumber(stats.incomePerMin)}/phút</strong>
              </div>
              <div class="msi-bonus">
                HỆ SỐ NHÂN: <strong>x${(stats.mgrMult * ms.totalMult).toFixed(1)}</strong>
                ${mst.level >= 25 ? '<span class="evo-chip">ĐÃ TIẾN HÓA CƠ KHÍ</span>' : '<span class="evo-hint">Lv.25 Tiến hóa tự động!</span>'}
              </div>
            </div>

            <div class="ms-mgr-card ${mgrSt.unlocked ? 'unlocked' : 'locked'}" data-upg-mgr="${cfg.managerId}">
              <div class="msm-avatar">${icon('manager')}</div>
              <div class="msm-name">${mgrCfg.name} ${mgrSt.unlocked ? `Lv.${mgrSt.level}` : '(Chưa thuê)'}</div>
              <div class="msm-sub">
                ${
                  mgrSt.cards >= mgrReq.cardsReq && this.sim.state.bizPoints >= mgrReq.bizReq
                    ? `<span class="msm-ready">⬆ Nâng (${mgrReq.bizReq} B)</span>`
                    : `Thẻ ${mgrSt.cards}/${mgrReq.cardsReq} | ${mgrReq.bizReq} B`
                }
              </div>
            </div>
          </div>

          <div class="ms-mult-bar">
            <span>Bội số nâng cấp:</span>
            ${[1, 10, 'MAX']
              .map(
                (m) =>
                  `<button class="mult-chip ${buyMult === m ? 'active' : ''}" data-set-mult="${m}">${
                    m === 'MAX' ? 'MAX' : `x${m}`
                  }</button>`
              )
              .join('')}
          </div>

          <div class="ms-upg-row">
            <div class="msu-icon">${mst.level >= 25 ? icon('factory') : icon('saw')}</div>
            <div class="msu-mid">
              <div class="msu-bar-top">
                <span>Cấp ${mst.level}</span>
                <span class="msu-ms-badge">${ms.nextMilestone.label}</span>
                <span>Mốc ${ms.nextMilestone.level}</span>
              </div>
              <div class="msu-track"><div class="msu-fill orange" style="width:${msProgress}%"></div></div>
              <div class="msu-title">Nâng Thu Nhập ${upgLevels > 1 ? `(+${upgLevels} Cấp)` : ''}</div>
              <div class="msu-desc">Tăng giá trị xuất xưởng mỗi kiện gỗ</div>
            </div>
            <button class="msu-btn ${this.sim.state.cash >= upgCost && mst.level < 200 ? '' : 'disabled'}" id="btn-do-upgrade">
              <span>UPGRADE</span>
              <strong>$${mst.level >= 200 ? 'MAX' : formatNumber(upgCost)}</strong>
            </button>
          </div>

          <div class="ms-upg-row">
            <div class="msu-icon">${icon('bolt')}</div>
            <div class="msu-mid">
              <div class="msu-bar-top">
                <span>Tốc độ Lv.${mst.speedLevel}</span>
                <span>Tối đa 25</span>
              </div>
              <div class="msu-track"><div class="msu-fill blue" style="width:${spdPct}%"></div></div>
              <div class="msu-title">Tối Ưu Tốc Độ Máy</div>
              <div class="msu-desc">Rút ngắn thời gian cưa &amp; chế biến</div>
            </div>
            <button class="msu-btn ${this.sim.state.cash >= optCost && mst.speedLevel < 25 ? '' : 'disabled'}" id="btn-do-optimize">
              <span>OPTIMIZE</span>
              <strong>$${mst.speedLevel >= 25 ? 'MAX' : formatNumber(optCost)}</strong>
            </button>
          </div>
        </div>
      </div>
    `;

    this.bindModalActions(cfg.id);
  }

  buildForestsModalHTML() {
    const st = this.sim.state;
    const ljCost = Math.floor(150 * Math.pow(1.65, st.lumberjackLevel - 1));
    const plCost = Math.floor(140 * Math.pow(1.65, st.planterLevel - 1));
    const trkCost = Math.floor(220 * Math.pow(1.7, st.logTruckLevel - 1));
    const fkCost = Math.floor(260 * Math.pow(1.7, st.forkliftLevel - 1));

    let body = '';
    if (this.forestTab === 'forests') {
      body = FOREST_LOTS.map((lot) => {
        const fs = st.forests[lot.id];
        if (!fs.unlocked) {
          return `<div class="list-card locked">
            <div class="lc-ico">${icon('tree')}</div>
            <div class="lc-info">
              <div class="lc-title">${lot.name} (${lot.area})</div>
              <div class="lc-sub">Mở rộng lô lâm trường tự động cung cấp gỗ cho Xưởng Xẻ</div>
            </div>
            <button class="green-act-btn ${st.cash >= lot.unlockCost ? '' : 'disabled'}" data-unlock-lot="${lot.id}">
              MỞ RỘNG ($${formatNumber(lot.unlockCost)})
            </button>
          </div>`;
        }
        return `<div class="list-card">
          <div class="lc-ico">${icon('tree')}</div>
          <div class="lc-info">
            <div class="lc-title">${lot.name} • Diện tích ${lot.area}</div>
            <div class="lc-sub">Chọn giống cây lâm nghiệp (nhân giá trị toàn xưởng):</div>
            <div class="species-chips">
              ${Object.values(TREE_SPECIES)
                .map((sp) => {
                  const owned = st.unlockedSpecies.includes(sp.id);
                  const active = fs.species === sp.id;
                  return `<button class="sp-chip ${active ? 'active' : ''}" data-lot="${lot.id}" data-species="${sp.id}">
                    ${sp.name.split('(')[0].trim()} (x${sp.valueMult}) ${!owned ? `[$${formatNumber(sp.unlockCash)}]` : ''}
                  </button>`;
                })
                .join('')}
            </div>
          </div>
        </div>`;
      }).join('');
    } else if (this.forestTab === 'workers') {
      body = `
        <div class="list-card">
          <div class="lc-ico">${icon('saw')}</div>
          <div class="lc-info">
            <div class="lc-title">Đội Tiều Phu Lâm Trường (Lv.${st.lumberjackLevel})</div>
            <div class="lc-sub">Tăng sản lượng đốn hạ cây tự động mỗi phút</div>
          </div>
          <button class="green-act-btn ${st.cash >= ljCost ? '' : 'disabled'}" data-workforce="lumberjack">
            NÂNG CẤP ($${formatNumber(ljCost)})
          </button>
        </div>
        <div class="list-card">
          <div class="lc-ico">${icon('tree')}</div>
          <div class="lc-info">
            <div class="lc-title">Đội Trồng Rừng (${st.planterCount} Người • Lv.${st.planterLevel})</div>
            <div class="lc-sub">Trồng mới &amp; rút ngắn chu kỳ sinh trưởng rừng</div>
          </div>
          <button class="green-act-btn ${st.cash >= plCost ? '' : 'disabled'}" data-workforce="planter">
            NÂNG CẤP ($${formatNumber(plCost)})
          </button>
        </div>
      `;
    } else {
      body = `
        <div class="list-card">
          <div class="lc-ico">${icon('truck')}</div>
          <div class="lc-info">
            <div class="lc-title">Xe Tải Cần Cẩu (Lv.${st.logTruckLevel})</div>
            <div class="lc-sub">Sức chở: ${5 + st.logTruckLevel * 3} khúc/chuyến • Gỗ bãi rừng: ${st.buffers.forestLogs}</div>
          </div>
          <button class="green-act-btn ${st.cash >= trkCost ? '' : 'disabled'}" data-workforce="logTruck">
            NÂNG CẤP ($${formatNumber(trkCost)})
          </button>
        </div>
        <div class="list-card">
          <div class="lc-ico">${icon('tractor')}</div>
          <div class="lc-info">
            <div class="lc-title">Đội Xe Nâng Dây Chuyền (Lv.${st.forkliftLevel})</div>
            <div class="lc-sub">Tăng tốc vận chuyển phôi giữa 8 trạm máy và Kho Đóng Gói</div>
          </div>
          <button class="green-act-btn ${st.cash >= fkCost ? '' : 'disabled'}" data-workforce="forklift">
            NÂNG CẤP ($${formatNumber(fkCost)})
          </button>
        </div>
      `;
    }

    return `
      <div class="game-modal pc-wide-modal">
        <div class="gm-header orange">
          <span>QUẢN LÝ LÂM NGHIỆP &amp; ĐỘI XE VẬN TẢI</span>
          <button class="gm-close" data-close-modal>✖</button>
        </div>
        <div class="gm-tabs">
          <button class="${this.forestTab === 'forests' ? 'active' : ''}" data-ftab="forests">Lô Rừng I–IV</button>
          <button class="${this.forestTab === 'workers' ? 'active' : ''}" data-ftab="workers">Nhân Công Rừng</button>
          <button class="${this.forestTab === 'vehicles' ? 'active' : ''}" data-ftab="vehicles">Xe Cẩu &amp; Xe Nâng</button>
        </div>
        <div class="gm-body">${body}</div>
      </div>
    `;
  }

  buildOrdersModalHTML() {
    const st = this.sim.state;
    const wh = st.warehouse;
    return `
      <div class="game-modal pc-wide-modal">
        <div class="gm-header blue">
          <span>KHO ĐÓNG GÓI (PACKAGING) &amp; ĐƠN HÀNG XUẤT KHẨU</span>
          <button class="gm-close" data-close-modal>✖</button>
        </div>
        <div class="gm-body">
          <div class="stock-banner">
            <div class="inline-svg">${icon('cant')} Phôi Cants: <strong>${wh.cants}</strong></div>
            <div class="inline-svg">${icon('plank')} Ván Thô: <strong>${wh.roughPlanks}</strong></div>
            <div class="inline-svg">${icon('smooth')} Gỗ Mịn: <strong>${wh.smoothLumber}</strong></div>
          </div>

          ${
            st.activeOrder
              ? `<div class="active-order-box">
                  <div>Đang bốc hàng lên xe tải cho đối tác <strong>${st.activeOrder.clientName}</strong>...</div>
                  <div class="ao-track"><div class="ao-fill" style="width:${Math.round(st.activeOrder.progress * 100)}%"></div></div>
                </div>`
              : ''
          }

          ${st.orders
            .map((ord) => {
              const have = wh[ord.itemType] || 0;
              const ready = have >= ord.qty && !st.activeOrder;
              return `<div class="list-card">
                <div class="lc-ico">${ITEM_SVG[ord.itemType]}</div>
                <div class="lc-info">
                  <div class="lc-title">${ord.clientName}</div>
                  <div class="lc-sub">Yêu cầu: <strong>${have}/${ord.qty}</strong> ${ITEM_NAMES[ord.itemType]}</div>
                  <div class="lc-rewards">
                    Thưởng: $${formatNumber(ord.cashReward)} • +${ord.bizReward} BizPoints • +${ord.nailsReward} Đinh • +${ord.paintReward} Sơn
                  </div>
                </div>
                <button class="green-act-btn ${ready ? '' : 'disabled'}" data-accept-order="${ord.id}">
                  XUẤT ĐƠN
                </button>
              </div>`;
            })
            .join('')}

          <div class="modal-tip">
            Mẹo: Mở khóa Quản lý cấp cao <strong>Samuel</strong> để tự động ký kết và xuất đơn hàng liên tục!
          </div>
        </div>
      </div>
    `;
  }

  buildManagersModalHTML() {
    const st = this.sim.state;
    return `
      <div class="game-modal pc-wide-modal">
        <div class="gm-header orange">
          <span>HỘI ĐỒNG QUẢN LÝ NHÀ MÁY (MANAGERS)</span>
          <button class="gm-close" data-close-modal>✖</button>
        </div>
        <div class="gm-body">
          <div class="stock-banner">
            <div class="inline-svg">${icon('biz')} BizPoints hiện có: <strong>${formatNumber(st.bizPoints)}</strong></div>
            <button class="mini-link-btn" data-open-modal="chests">Mở thêm Rương Thẻ</button>
          </div>
          <div class="mgr-grid pc-three-col">
            ${MANAGERS_CONFIG.map((cfg) => {
              const ms = st.managers[cfg.id];
              const req = this.sim.getManagerUpgradeCost(cfg.id);
              const mult = this.sim.getManagerMultiplier(cfg.id);
              const canUpg = ms.cards >= req.cardsReq && st.bizPoints >= req.bizReq;
              return `<div class="mgr-card ${ms.unlocked ? '' : 'locked'}">
                <div class="mc-top" style="background:${cfg.hatColor}22">
                  <div class="mc-svg">${icon('manager')}</div>
                  <span class="mc-lvl">${ms.unlocked ? `Lv.${ms.level}` : 'Chưa tuyển'}</span>
                </div>
                <div class="mc-name">${cfg.name}</div>
                <div class="mc-role">${cfg.role}</div>
                <div class="mc-bonus">Hệ số: <strong>x${ms.unlocked ? mult : cfg.baseBonus}</strong></div>
                <div class="mc-cards-bar">
                  <div class="mcb-fill" style="width:${Math.min(100, (ms.cards / req.cardsReq) * 100)}%"></div>
                  <span>Thẻ ${ms.cards}/${req.cardsReq}</span>
                </div>
                <button class="green-act-btn full ${canUpg ? '' : 'disabled'}" data-upg-mgr="${cfg.id}">
                  ${ms.unlocked ? 'NÂNG CẤP' : 'TUYỂN DỤNG'} (${req.bizReq} B)
                </button>
              </div>`;
            }).join('')}
          </div>
        </div>
      </div>
    `;
  }

  buildChestsModalHTML() {
    const st = this.sim.state;
    const canFree = st.chestsInventory > 0 || st.freeChestCooldown <= 0;
    return `
      <div class="game-modal pc-wide-modal">
        <div class="gm-header purple">
          <span>RƯƠNG THẺ QUẢN LÝ &amp; TÀI NGUYÊN</span>
          <button class="gm-close" data-close-modal>✖</button>
        </div>
        <div class="gm-body">
          ${
            this.lastChestRewards
              ? `<div class="chest-reward-reveal">
                  <div class="crr-title">VẬT PHẨM VỪA MỞ ĐƯỢC!</div>
                  <div class="crr-items">
                    <span>+$${formatNumber(this.lastChestRewards.cash)} Vàng</span>
                    <span>+${this.lastChestRewards.bizPoints} BizPoints</span>
                    ${this.lastChestRewards.gems > 0 ? `<span>+${this.lastChestRewards.gems} Kim Cương</span>` : ''}
                  </div>
                  <div class="crr-cards">
                    ${this.lastChestRewards.cards
                      .map((c) => `<div class="crr-card">${c.name} (${c.role}) <strong>+${c.count}</strong></div>`)
                      .join('')}
                  </div>
                </div>`
              : ''
          }

          <div class="list-card">
            <div class="lc-ico">${icon('chest')}</div>
            <div class="lc-info">
              <div class="lc-title">Rương Gỗ Tiêu Chuẩn ${st.chestsInventory > 0 ? `(Đang có: ${st.chestsInventory})` : ''}</div>
              <div class="lc-sub">Nhận 3 Thẻ Quản Lý ngẫu nhiên + Vàng + BizPoints + Kim Cương</div>
            </div>
            <button class="green-act-btn ${canFree ? '' : 'disabled'}" data-open-chest="free">
              ${
                st.chestsInventory > 0
                  ? 'MỞ NGAY'
                  : st.freeChestCooldown <= 0
                  ? 'MỞ MIỄN PHÍ'
                  : `Đợi ${Math.ceil(st.freeChestCooldown)}s`
              }
            </button>
          </div>

          <div class="list-card">
            <div class="lc-ico">${icon('crown')}</div>
            <div class="lc-info">
              <div class="lc-title">Siêu Rương Hoàng Gia (VIP Chest)</div>
              <div class="lc-sub">Nhận 5 Thẻ Quản Lý cao cấp + Lượng lớn Vàng &amp; 35 BizPoints</div>
            </div>
            <button class="green-act-btn ${st.gems >= 15 ? '' : 'disabled'}" data-open-chest="gemChest">
              MỞ (15 Gem)
            </button>
          </div>
        </div>
      </div>
    `;
  }

  buildWorkshopModalHTML() {
    const st = this.sim.state;
    return `
      <div class="game-modal pc-wide-modal">
        <div class="gm-header green">
          <span>QUY HOẠCH THỊ TRẤN GỖ VEN SÔNG (LUMBER TOWN)</span>
          <button class="gm-close" data-close-modal>✖</button>
        </div>
        <div class="gm-body">
          <div class="stock-banner">
            <div class="inline-svg">${icon('nails')} Đinh: <strong>${st.nails}</strong></div>
            <div class="inline-svg">${icon('paint')} Sơn: <strong>${st.paint}</strong></div>
            <div class="inline-svg">${icon('crown')} Danh Tiếng: <strong>${st.reputation}</strong></div>
          </div>
          ${WORKSHOP_HOUSES.map((cfg) => {
            const hs = st.houses[cfg.id];
            const scale = Math.pow(1.35, hs.builtCount);
            const rC = Math.ceil(cfg.lumberCost.cants * scale);
            const rR = Math.ceil(cfg.lumberCost.roughPlanks * scale);
            const rS = Math.ceil(cfg.lumberCost.smoothLumber * scale);
            const rN = Math.ceil(cfg.nailsCost * scale);
            const rP = Math.ceil(cfg.paintCost * scale);
            const canBuild =
              !hs.building &&
              st.warehouse.cants >= rC &&
              st.warehouse.roughPlanks >= rR &&
              st.warehouse.smoothLumber >= rS &&
              st.nails >= rN &&
              st.paint >= rP;

            return `<div class="list-card">
              <div class="lc-ico">${icon('house')}</div>
              <div class="lc-info">
                <div class="lc-title">${cfg.name} ${hs.builtCount > 0 ? `(Cấp ${hs.builtCount})` : ''}</div>
                <div class="lc-sub">Hiệu ứng vĩnh viễn: Nhân <strong>x${cfg.incomeMult}</strong> thu nhập toàn Đế Chế • +${cfg.repReward} Danh Tiếng</div>
                <div class="lc-rewards">
                  Vật tư: ${rC > 0 ? `Cants ${st.warehouse.cants}/${rC} • ` : ''}${rR > 0 ? `Ván ${st.warehouse.roughPlanks}/${rR} • ` : ''}${
              rS > 0 ? `Gỗ mịn ${st.warehouse.smoothLumber}/${rS} • ` : ''
            }Đinh ${st.nails}/${rN} • Sơn ${st.paint}/${rP}
                </div>
              </div>
              <button class="green-act-btn ${canBuild ? '' : 'disabled'}" data-build-house="${cfg.id}">
                ${hs.building ? `Đang xây ${Math.round(hs.progress * 100)}%` : 'KHỞI CÔNG'}
              </button>
            </div>`;
          }).join('')}
        </div>
      </div>
    `;
  }

  buildEmpireModalHTML() {
    const st = this.sim.state;
    const cur = SAWMILL_TIERS[st.sawmillTier - 1];
    const next = SAWMILL_TIERS[st.sawmillTier];
    const unlockedCount = Object.values(st.machines).filter((m) => m.unlocked).length;
    const canAdvance =
      next && unlockedCount >= next.reqMachines && st.cash >= next.reqCash && st.reputation >= next.reqRep;

    return `
      <div class="game-modal pc-wide-modal">
        <div class="gm-header gold">
          <span>ĐẾ CHẾ CÔNG NGHIỆP &amp; THỐNG KÊ DÂY CHUYỀN</span>
          <button class="gm-close" data-close-modal>✖</button>
        </div>
        <div class="gm-body">
          <div class="stat-hero">
            Quy mô hiện tại: <strong>${cur.name}</strong> (Hệ số Đế Chế x${cur.globalMult} • Tổng nhân x${this.sim
      .getGlobalIncomeMult()
      .toFixed(2)})
            <div>Tổng doanh thu dây chuyền: <strong>$${formatNumber(this.sim.getTotalIncomePerMin())}/phút</strong></div>
          </div>

          <div class="stock-banner">
            <div>Gỗ thô bãi xưởng: <strong>${st.buffers.rawLogs}</strong></div>
            <div>Gỗ bóc vỏ: <strong>${st.buffers.peeledLogs}</strong></div>
            <div>Phôi Cants: <strong>${st.buffers.cants}</strong></div>
            <div>Ván thô: <strong>${st.buffers.roughPlanks}</strong></div>
          </div>

          ${
            next
              ? `<div class="list-card">
                  <div class="lc-ico">${icon('factory')}</div>
                  <div class="lc-info">
                    <div class="lc-title">Nâng cấp quy mô lên: ${next.name}</div>
                    <div class="lc-sub">Tăng hệ số Đế Chế lên <strong>x${next.globalMult}</strong> + Thưởng 25 Kim Cương &amp; 2 Rương!</div>
                    <div class="lc-rewards">
                      Điều kiện: Máy mở khóa ${unlockedCount}/${next.reqMachines} • Vàng $${formatNumber(st.cash)}/$${formatNumber(
                  next.reqCash
                )} • Danh tiếng ${st.reputation}/${next.reqRep}
                    </div>
                  </div>
                  <button class="green-act-btn ${canAdvance ? '' : 'disabled'}" id="btn-upgrade-empire">THĂNG CẤP</button>
                </div>`
              : `<div class="stat-hero">Bạn đã đạt cấp độ tối đa Đế Chế Gỗ Toàn Cầu!</div>`
          }

          <div class="stats-list">
            <div>Cây thế giới mở đã đốn hạ: <strong>${st.stats.treesCut}</strong></div>
            <div>Khúc gỗ đã chế biến qua xưởng: <strong>${st.stats.logsProcessed}</strong></div>
            <div>Chuyến xe đơn hàng đã xuất: <strong>${st.stats.ordersCompleted}</strong></div>
            <div>Đặt lại tiến trình chơi mới: <button class="red-act-btn" id="btn-reset-save">Chơi Lại Từ Đầu</button></div>
          </div>
        </div>
      </div>
    `;
  }

  buildBoostModalHTML() {
    const st = this.sim.state;
    return `
      <div class="game-modal">
        <div class="gm-header orange">
          <span>CHIẾN DỊCH TĂNG TỐC DOANH THU x2</span>
          <button class="gm-close" data-close-modal>✖</button>
        </div>
        <div class="gm-body">
          <div class="stat-hero">
            Trạng thái hiện tại: <strong>${
              st.x2BoostRemaining > 0 ? `Đang nhân đôi (${Math.ceil(st.x2BoostRemaining)}s)` : 'Chưa kích hoạt'
            }</strong>
          </div>
          <div class="list-card">
            <div class="lc-ico">${icon('bolt')}</div>
            <div class="lc-info">
              <div class="lc-title">Kích Hoạt Tăng Tốc Toàn Xưởng Miễn Phí</div>
              <div class="lc-sub">Nhân đôi 100% doanh thu máy móc và đơn hàng trong 2 phút!</div>
            </div>
            <button class="green-act-btn" id="btn-free-x2">KÍCH HOẠT NGAY</button>
          </div>
        </div>
      </div>
    `;
  }

  buildPassModalHTML() {
    const st = this.sim.state;
    const tiers = [
      { id: 'lp1', pts: 30, label: '+$500 Vàng & +15 BizPoints' },
      { id: 'lp2', pts: 80, label: '+2 Rương Quản Lý' },
      { id: 'lp3', pts: 160, label: '+30 Kim Cương & +10 Đinh/Sơn' },
      { id: 'lp4', pts: 300, label: '+$10,000 Vàng & +60 BizPoints' },
    ];
    return `
      <div class="game-modal">
        <div class="gm-header gold">
          <span>LUMBER PASS (${st.lumberPassPoints} XP)</span>
          <button class="gm-close" data-close-modal>✖</button>
        </div>
        <div class="gm-body">
          ${tiers
            .map((t) => {
              const claimed = st.lumberPassClaimed.includes(t.id);
              const ready = !claimed && st.lumberPassPoints >= t.pts;
              return `<div class="list-card">
                <div class="lc-ico">${icon('crown')}</div>
                <div class="lc-info">
                  <div class="lc-title">Mốc ${t.pts} XP</div>
                  <div class="lc-sub">${t.label}</div>
                </div>
                <button class="green-act-btn ${ready ? '' : 'disabled'}" data-claim-pass="${t.id}">
                  ${claimed ? 'ĐÃ NHẬN' : ready ? 'NHẬN QUÀ' : `${st.lumberPassPoints}/${t.pts}`}
                </button>
              </div>`;
            })
            .join('')}
        </div>
      </div>
    `;
  }

  buildShopModalHTML() {
    const st = this.sim.state;
    return `
      <div class="game-modal">
        <div class="gm-header purple">
          <span>NGÂN HÀNG TÀI NGUYÊN ĐẾ CHẾ</span>
          <button class="gm-close" data-close-modal>✖</button>
        </div>
        <div class="gm-body">
          <div class="list-card">
            <div class="lc-ico">${icon('coin')}</div>
            <div class="lc-info">
              <div class="lc-title">Gói Vốn Cấp Tốc (3 phút doanh thu)</div>
              <div class="lc-sub">Nhận ngay +$${formatNumber(Math.max(1000, this.sim.getTotalIncomePerMin() * 3))} Vàng</div>
            </div>
            <button class="green-act-btn ${st.gems >= 10 ? '' : 'disabled'}" id="btn-buy-cash-pack">10 Gem</button>
          </div>
          <div class="list-card">
            <div class="lc-ico">${icon('biz')}</div>
            <div class="lc-info">
              <div class="lc-title">Gói Đào Tạo Quản Lý</div>
              <div class="lc-sub">Nhận ngay +50 BizPoints</div>
            </div>
            <button class="green-act-btn ${st.gems >= 12 ? '' : 'disabled'}" id="btn-buy-biz-pack">12 Gem</button>
          </div>
        </div>
      </div>
    `;
  }

  buildOfflineModalHTML() {
    const rep = this.sim.offlineReport || { seconds: 60, earned: 100 };
    return `
      <div class="game-modal">
        <div class="gm-header gold">
          <span>CHÀO MỪNG QUAY TRỞ LẠI ĐẾ CHẾ GỖ!</span>
          <button class="gm-close" data-close-modal>✖</button>
        </div>
        <div class="gm-body">
          <div class="stat-hero">
            Trong thời gian bạn vắng mặt (${Math.floor(rep.seconds / 60)} phút ${rep.seconds % 60} giây), dây chuyền nhà máy đã thu về:
            <div class="big-offline-gold">+$${formatNumber(rep.earned)}</div>
          </div>
          <button class="green-act-btn full" data-close-modal>TIẾP TỤC ĐIỀU HÀNH</button>
        </div>
      </div>
    `;
  }

  bindModalActions(currentMachineId = null) {
    this.modalEl.querySelectorAll('[data-close-modal]').forEach((el) => {
      el.addEventListener('click', () => {
        sound.playClick();
        this.sim.offlineReport = null;
        this.closeModal();
      });
    });

    if (this.modalEl.classList.contains('modal-backdrop')) {
      this.modalEl.onclick = (e) => {
        if (e.target === this.modalEl) this.closeModal();
      };
    } else {
      this.modalEl.onclick = null;
    }

    if (currentMachineId) {
      this.modalEl.querySelectorAll('[data-cycle-machine]').forEach((btn) => {
        btn.addEventListener('click', () => {
          sound.playClick();
          const dir = Number(btn.dataset.cycleMachine);
          const unlockedList = MACHINES_CONFIG.filter((m) => this.sim.state.machines[m.id]?.unlocked);
          const curIdx = unlockedList.findIndex((m) => m.id === currentMachineId);
          const next = unlockedList[(curIdx + dir + unlockedList.length) % unlockedList.length];
          if (next) this.openModal('machine', next.id);
        });
      });

      this.modalEl.querySelectorAll('[data-set-mult]').forEach((btn) => {
        btn.addEventListener('click', () => {
          sound.playClick();
          const val = btn.dataset.setMult;
          this.sim.state.buyMultiplier = val === 'MAX' ? 'MAX' : Number(val);
          this.renderMachineInspector(currentMachineId);
        });
      });

      this.modalEl.querySelector('#btn-do-upgrade')?.addEventListener('click', () => {
        this.sim.upgradeMachineIncome(currentMachineId);
      });
      this.modalEl.querySelector('#btn-do-optimize')?.addEventListener('click', () => {
        this.sim.optimizeMachineSpeed(currentMachineId);
      });
    }

    this.modalEl.querySelectorAll('[data-ftab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sound.playClick();
        this.forestTab = btn.dataset.ftab;
        this.renderModal();
      });
    });

    this.modalEl.querySelectorAll('[data-unlock-lot]').forEach((btn) => {
      btn.addEventListener('click', () => this.sim.unlockForestLot(btn.dataset.unlockLot));
    });
    this.modalEl.querySelectorAll('[data-species]').forEach((btn) => {
      btn.addEventListener('click', () => this.sim.selectTreeSpecies(btn.dataset.lot, btn.dataset.species));
    });
    this.modalEl.querySelectorAll('[data-workforce]').forEach((btn) => {
      btn.addEventListener('click', () => this.sim.upgradeWorkforce(btn.dataset.workforce));
    });
    this.modalEl.querySelectorAll('[data-accept-order]').forEach((btn) => {
      btn.addEventListener('click', () => this.sim.acceptOrder(btn.dataset.acceptOrder));
    });
    this.modalEl.querySelectorAll('[data-upg-mgr]').forEach((btn) => {
      btn.addEventListener('click', () => this.sim.upgradeManager(btn.dataset.upgMgr));
    });
    this.modalEl.querySelectorAll('[data-open-modal]').forEach((btn) => {
      btn.addEventListener('click', () => this.openModal(btn.dataset.openModal));
    });

    this.modalEl.querySelectorAll('[data-open-chest]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = this.sim.openChest(btn.dataset.openChest);
        if (res) {
          this.lastChestRewards = res;
          this.renderModal();
        }
      });
    });

    this.modalEl.querySelectorAll('[data-build-house]').forEach((btn) => {
      btn.addEventListener('click', () => this.sim.startHouseBuild(btn.dataset.buildHouse));
    });

    this.modalEl.querySelector('#btn-free-x2')?.addEventListener('click', () => {
      this.sim.activateX2Boost();
      this.closeModal();
    });
    this.modalEl.querySelector('#btn-upgrade-empire')?.addEventListener('click', () => {
      this.sim.upgradeSawmillTier();
    });

    this.modalEl.querySelectorAll('[data-claim-pass]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.claimPass;
        if (this.sim.state.lumberPassClaimed.includes(id)) return;
        const map = {
          lp1: { pts: 30, cash: 500, biz: 15 },
          lp2: { pts: 80, chests: 2 },
          lp3: { pts: 160, gems: 30, nails: 10, paint: 10 },
          lp4: { pts: 300, cash: 10000, biz: 60 },
        };
        const r = map[id];
        if (!r || this.sim.state.lumberPassPoints < r.pts) return;
        this.sim.state.lumberPassClaimed.push(id);
        if (r.cash) this.sim.state.cash += r.cash;
        if (r.biz) this.sim.state.bizPoints += r.biz;
        if (r.gems) this.sim.state.gems += r.gems;
        if (r.chests) this.sim.state.chestsInventory += r.chests;
        if (r.nails) this.sim.state.nails += r.nails;
        if (r.paint) this.sim.state.paint += r.paint;
        sound.playCash();
        this.sim.notifyUI();
      });
    });

    this.modalEl.querySelector('#btn-buy-cash-pack')?.addEventListener('click', () => {
      if (this.sim.state.gems >= 10) {
        this.sim.state.gems -= 10;
        this.sim.state.cash += Math.floor(Math.max(1000, this.sim.getTotalIncomePerMin() * 3));
        sound.playCash();
        this.sim.notifyUI();
      }
    });
    this.modalEl.querySelector('#btn-buy-biz-pack')?.addEventListener('click', () => {
      if (this.sim.state.gems >= 12) {
        this.sim.state.gems -= 12;
        this.sim.state.bizPoints += 50;
        sound.playCash();
        this.sim.notifyUI();
      }
    });

    this.modalEl.querySelector('#btn-reset-save')?.addEventListener('click', () => {
      if (window.confirm('Bạn có chắc muốn đặt lại dữ liệu để chơi từ đầu?')) {
        this.sim.resetSave();
      }
    });
  }

  showToast(message) {
    const item = document.createElement('div');
    item.className = 'game-toast';
    item.textContent = message;
    this.toastEl.appendChild(item);
    setTimeout(() => {
      item.classList.add('fade-out');
      setTimeout(() => item.remove(), 350);
    }, 2800);
  }
}
