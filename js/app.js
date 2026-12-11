/**
 * 未來科技全息展覽館 - 主應用程式控制與跨裝置互動協調器
 */
(function () {
  const exhibits = Array.isArray(window.EXHIBITS_DATA) ? window.EXHIBITS_DATA : [];
  const container = document.getElementById('canvas-container');

  // 初始化 3D 世界、角色儀表板與 Tone.js 音訊引擎
  const world = new window.HallWorld(container, exhibits);
  const life = new window.CharactersAndDashboards(world, exhibits);
  const audio = new window.HallAudioEngine();

  // 狀態管理
  let currentIndex = 0;
  let isAutoTour = false;
  let autoTourTimer = null;
  let isDroneCam = false;
  let activeDroneIdx = 0;
  let activeClassFilter = 'ALL';
  let searchQuery = '';
  let zoomPercent = 100;

  // 3D 浮動對話氣泡錨點
  let bubbleWorldAnchor = null;
  let bubbleAutoHideTimer = null;

  // DOM 元件參照
  const elTotalCount = document.getElementById('stat-total-count');
  const btnPanorama = document.getElementById('btn-panorama');
  const btnCenterCore = document.getElementById('btn-center-core');
  const btnAutoTour = document.getElementById('btn-auto-tour');
  const labelAutoTour = document.getElementById('label-auto-tour');
  const btnDroneCam = document.getElementById('btn-drone-cam');
  const btnTheme = document.getElementById('btn-theme');
  const labelTheme = document.getElementById('label-theme');
  const btnMusic = document.getElementById('btn-music');
  const labelMusic = document.getElementById('label-music');
  const btnDirectory = document.getElementById('btn-directory');
  const btnInstallPwa = document.getElementById('btn-install-pwa');
  const offlineBadge = document.getElementById('offline-badge');

  const drawer = document.getElementById('directory-drawer');
  const btnCloseDrawer = document.getElementById('btn-close-drawer');
  const searchInput = document.getElementById('search-input');
  const classFilterBar = document.getElementById('class-filter-bar');
  const exhibitList = document.getElementById('exhibit-list');

  const dockYear = document.getElementById('dock-year');
  const dockClass = document.getElementById('dock-class');
  const dockSeat = document.getElementById('dock-seat');
  const dockIndex = document.getElementById('dock-index');
  const dockName = document.getElementById('dock-name');
  const dockZone = document.getElementById('dock-zone');
  const btnPrev = document.getElementById('btn-prev');
  const btnNext = document.getElementById('btn-next');
  const btnFocusCurrent = document.getElementById('btn-focus-current');
  const btnInspect = document.getElementById('btn-inspect');

  const speechBubble = document.getElementById('speech-bubble');
  const bubbleRole = document.getElementById('bubble-role');
  const bubbleName = document.getElementById('bubble-name');
  const bubbleText = document.getElementById('bubble-text');
  const bubbleClose = document.getElementById('bubble-close');

  const lightboxModal = document.getElementById('lightbox-modal');
  const lightboxBackdrop = document.getElementById('lightbox-backdrop');
  const lightboxImg = document.getElementById('lightbox-img');
  const lightboxTitle = document.getElementById('lightbox-title');
  const lbBadgeYear = document.getElementById('lb-badge-year');
  const lbBadgeClass = document.getElementById('lb-badge-class');
  const lbBadgeSeat = document.getElementById('lb-badge-seat');
  const lbZoomIn = document.getElementById('lb-zoom-in');
  const lbZoomOut = document.getElementById('lb-zoom-out');
  const lbZoomReset = document.getElementById('lb-zoom-reset');
  const lbZoomLabel = document.getElementById('lb-zoom-label');
  const lbPrev = document.getElementById('lb-prev');
  const lbNext = document.getElementById('lb-next');
  const lbClose = document.getElementById('lb-close');

  const welcomeOverlay = document.getElementById('welcome-overlay');
  const btnEnterWithMusic = document.getElementById('btn-enter-with-music');
  const btnEnterMuted = document.getElementById('btn-enter-muted');

  elTotalCount.textContent = String(exhibits.length);

  /**
   * GSAP 平滑鏡頭飛行過渡
   */
  function flyCameraTo(targetPos, lookAtPos, duration = 1.35) {
    exitDroneCam();
    gsap.killTweensOf(world.camera.position);
    gsap.killTweensOf(world.controls.target);

    gsap.to(world.camera.position, {
      x: targetPos.x,
      y: targetPos.y,
      z: targetPos.z,
      duration,
      ease: 'power2.inOut'
    });

    gsap.to(world.controls.target, {
      x: lookAtPos.x,
      y: lookAtPos.y,
      z: lookAtPos.z,
      duration,
      ease: 'power2.inOut',
      onUpdate: () => {
        world.controls.update();
      }
    });
  }

  /**
   * 切換並展示指定索引的學生作品
   */
  function activateExhibit(index, shouldFly = true, playSound = true) {
    if (!exhibits.length) return;
    currentIndex = ((index % exhibits.length) + exhibits.length) % exhibits.length;
    const ex = exhibits[currentIndex];

    const entry = world.selectExhibit(currentIndex);
    life.setFocusedExhibit(ex);

    // 更新底部全息導覽資訊艙
    dockYear.textContent = `${ex.year}年度`;
    dockClass.textContent = `${ex.classCode} 班`;
    dockSeat.textContent = `座號 ${ex.seatNo}`;
    dockIndex.textContent = `${String(currentIndex + 1).padStart(2, '0')} / ${String(
      exhibits.length
    ).padStart(2, '0')}`;
    dockName.textContent = ex.studentName;
    dockZone.textContent = entry && entry.isInner ? '內環全息展區' : '外環懸浮展艙';

    // 更新名冊列表高亮狀態
    document.querySelectorAll('.exhibit-card-item').forEach((card) => {
      card.classList.toggle('active', Number(card.dataset.id) === currentIndex);
    });

    if (shouldFly) {
      const pose = world.getStationViewPose(currentIndex);
      flyCameraTo(pose.pos, pose.target, 1.35);
    }

    if (playSound) {
      audio.playSelect();
    }

    // 若高清檢視燈箱正開啟中，同步更新燈箱圖片
    if (!lightboxModal.classList.contains('hidden')) {
      populateLightbox(ex);
    }
  }

  /**
   * 一鍵飛回展覽館高空全景
   */
  function goToPanorama() {
    stopAutoTour();
    hideSpeechBubble();
    flyCameraTo(world.panoramaView.pos, world.panoramaView.target, 1.5);
    audio.playSelect();
  }

  /**
   * 聚焦中央全息主投影舞台
   */
  function goToCentralCore() {
    stopAutoTour();
    hideSpeechBubble();
    flyCameraTo(new THREE.Vector3(0, 6.2, 10.6), new THREE.Vector3(0, 5.8, 0), 1.35);
    audio.playSelect();
  }

  /**
   * 自動巡展控制（自動依序飛往每一張學生的全息資訊圖表）
   */
  function startAutoTour() {
    exitDroneCam();
    isAutoTour = true;
    btnAutoTour.setAttribute('aria-pressed', 'true');
    btnAutoTour.classList.add('is-active');
    labelAutoTour.textContent = '巡展中（點擊暫停）';

    activateExhibit(currentIndex, true, true);
    clearInterval(autoTourTimer);
    autoTourTimer = setInterval(() => {
      if (!isAutoTour) return;
      activateExhibit(currentIndex + 1, true, true);
    }, 5200);
  }

  function stopAutoTour() {
    if (!isAutoTour) return;
    isAutoTour = false;
    clearInterval(autoTourTimer);
    autoTourTimer = null;
    btnAutoTour.setAttribute('aria-pressed', 'false');
    btnAutoTour.classList.remove('is-active');
    labelAutoTour.textContent = '自動巡展';
  }

  /**
   * 無人機動態空拍跟隨視角
   */
  function toggleDroneCam(droneIdx = 0) {
    if (isDroneCam) {
      exitDroneCam();
      goToPanorama();
      return;
    }
    stopAutoTour();
    activeDroneIdx = droneIdx % Math.max(world.drones.length, 1);
    isDroneCam = true;
    btnDroneCam.setAttribute('aria-pressed', 'true');
    btnDroneCam.classList.add('is-active');
    audio.playRobotBeep();
  }

  function exitDroneCam() {
    if (!isDroneCam) return;
    isDroneCam = false;
    btnDroneCam.setAttribute('aria-pressed', 'false');
    btnDroneCam.classList.remove('is-active');
  }

  /**
   * 顯示 3D 人物或機械互動全息對話氣泡
   */
  function showSpeechBubble(role, title, text, worldPos) {
    bubbleRole.textContent = role;
    bubbleName.textContent = title;
    bubbleText.textContent = text;
    bubbleWorldAnchor = worldPos.clone();
    speechBubble.classList.remove('hidden');
    updateSpeechBubblePosition();

    clearTimeout(bubbleAutoHideTimer);
    bubbleAutoHideTimer = setTimeout(() => {
      hideSpeechBubble();
    }, 7500);
  }

  function hideSpeechBubble() {
    speechBubble.classList.add('hidden');
    bubbleWorldAnchor = null;
  }

  function updateSpeechBubblePosition() {
    if (!bubbleWorldAnchor || speechBubble.classList.contains('hidden')) return;
    const projected = bubbleWorldAnchor.clone().project(world.camera);
    if (projected.z > 1) {
      speechBubble.style.opacity = '0';
      return;
    }
    speechBubble.style.opacity = '1';
    const x = (projected.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-projected.y * 0.5 + 0.5) * window.innerHeight;
    const clampedX = Math.max(155, Math.min(window.innerWidth - 155, x));
    const clampedY = Math.max(120, Math.min(window.innerHeight - 105, y));
    speechBubble.style.left = `${clampedX}px`;
    speechBubble.style.top = `${clampedY}px`;
  }

  /**
   * 建立右側參展作品名冊與班級篩選列
   */
  function initDirectoryDrawer() {
    const classes = Array.from(new Set(exhibits.map((e) => e.classCode))).sort();
    const allBtn = document.createElement('button');
    allBtn.className = 'filter-chip active';
    allBtn.textContent = `全部 (${exhibits.length})`;
    allBtn.addEventListener('click', () => {
      activeClassFilter = 'ALL';
      updateFilterChips(allBtn);
      renderExhibitList();
    });
    classFilterBar.appendChild(allBtn);

    classes.forEach((cls) => {
      const count = exhibits.filter((e) => e.classCode === cls).length;
      const chip = document.createElement('button');
      chip.className = 'filter-chip';
      chip.textContent = `${cls}班 (${count})`;
      chip.addEventListener('click', () => {
        activeClassFilter = cls;
        updateFilterChips(chip);
        renderExhibitList();
      });
      classFilterBar.appendChild(chip);
    });

    renderExhibitList();
  }

  function updateFilterChips(activeBtn) {
    classFilterBar.querySelectorAll('.filter-chip').forEach((b) => {
      b.classList.toggle('active', b === activeBtn);
    });
  }

  function renderExhibitList() {
    exhibitList.innerHTML = '';
    const q = searchQuery.trim().toLowerCase();

    const filtered = exhibits.filter((ex) => {
      const matchClass = activeClassFilter === 'ALL' || ex.classCode === activeClassFilter;
      const matchText =
        !q ||
        ex.studentName.toLowerCase().includes(q) ||
        ex.classCode.includes(q) ||
        ex.seatNo.includes(q) ||
        ex.filename.toLowerCase().includes(q);
      return matchClass && matchText;
    });

    if (!filtered.length) {
      const empty = document.createElement('p');
      empty.style.cssText = 'padding:18px;text-align:center;color:#93accf;font-size:0.84rem;';
      empty.textContent = '找不到符合條件的參展作品';
      exhibitList.appendChild(empty);
      return;
    }

    filtered.forEach((ex) => {
      const item = document.createElement('div');
      item.className = 'exhibit-card-item' + (ex.id === currentIndex ? ' active' : '');
      item.dataset.id = String(ex.id);
      item.setAttribute('role', 'listitem');

      const thumbSrc =
        window.EXHIBITS_TEXTURES && window.EXHIBITS_TEXTURES[ex.filename]
          ? window.EXHIBITS_TEXTURES[ex.filename]
          : encodeURI(ex.rawPath);

      item.innerHTML = `
        <div class="item-left">
          <img class="item-thumb" src="${thumbSrc}" alt="${ex.studentName} 資訊圖表縮圖" loading="lazy" />
          <div>
            <div class="item-name">${ex.studentName}</div>
            <div class="item-sub">${ex.year}年度・${ex.classCode}班・座號 ${ex.seatNo}</div>
          </div>
        </div>
        <span class="item-go">飛往展台</span>
      `;

      item.addEventListener('click', () => {
        stopAutoTour();
        activateExhibit(ex.id, true, true);
        if (window.innerWidth < 768) {
          toggleDrawer(false);
        }
      });

      exhibitList.appendChild(item);
    });
  }

  function toggleDrawer(force) {
    const shouldOpen = typeof force === 'boolean' ? force : drawer.classList.contains('hidden');
    drawer.classList.toggle('hidden', !shouldOpen);
    btnDirectory.setAttribute('aria-expanded', shouldOpen ? 'true' : 'false');
    btnDirectory.classList.toggle('is-active', shouldOpen);
  }

  /**
   * 高清原圖檢視燈箱（載入相片資料夾原始 1575x2100 PNG）
   */
  function openLightbox(exhibitId = currentIndex) {
    stopAutoTour();
    const ex = exhibits[exhibitId] || exhibits[0];
    if (!ex) return;
    zoomPercent = 100;
    applyLightboxZoom();
    populateLightbox(ex);
    lightboxModal.classList.remove('hidden');
    audio.playSelect();
  }

  function populateLightbox(ex) {
    lbBadgeYear.textContent = `${ex.year}年度`;
    lbBadgeClass.textContent = `${ex.classCode} 班`;
    lbBadgeSeat.textContent = `座號 ${ex.seatNo}`;
    lightboxTitle.textContent = ex.studentName;

    const fallbackSrc =
      window.EXHIBITS_TEXTURES && window.EXHIBITS_TEXTURES[ex.filename]
        ? window.EXHIBITS_TEXTURES[ex.filename]
        : '';

    lightboxImg.onerror = () => {
      if (fallbackSrc && lightboxImg.src !== fallbackSrc) {
        lightboxImg.src = fallbackSrc;
      }
    };
    lightboxImg.src = encodeURI(ex.rawPath);
  }

  function closeLightbox() {
    lightboxModal.classList.add('hidden');
  }

  function applyLightboxZoom() {
    lbZoomLabel.textContent = `${zoomPercent}%`;
    if (zoomPercent === 100) {
      lightboxImg.style.maxHeight = '100%';
      lightboxImg.style.maxWidth = '100%';
      lightboxImg.style.width = 'auto';
    } else {
      lightboxImg.style.maxHeight = 'none';
      lightboxImg.style.maxWidth = 'none';
      lightboxImg.style.width = `${zoomPercent}%`;
    }
  }

  /**
   * 3D 場景射線點擊互動（Raycasting，嚴格區分點擊與拖曳旋轉）
   */
  const raycaster = new THREE.Raycaster();
  const pointerNDC = new THREE.Vector2();
  let pointerDownPos = { x: 0, y: 0 };

  const domCanvas = world.renderer.domElement;

  domCanvas.addEventListener('pointerdown', (e) => {
    pointerDownPos.x = e.clientX;
    pointerDownPos.y = e.clientY;
    // 若使用者主動拖曳視角，自動結束無人機鎖定
    if (isDroneCam) {
      exitDroneCam();
    }
  });

  domCanvas.addEventListener('pointermove', (e) => {
    // 桌面滑鼠懸停於可互動物件上時變更游標提示
    if (e.pointerType === 'touch') return;
    const rect = domCanvas.getBoundingClientRect();
    pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNDC, world.camera);
    const hits = raycaster.intersectObjects(world.interactivePickables, false);
    domCanvas.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
  });

  domCanvas.addEventListener('pointerup', (e) => {
    const moveDist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
    if (moveDist > 6) return; // 屬於拖曳旋轉鏡頭，不觸發點擊

    const rect = domCanvas.getBoundingClientRect();
    pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNDC, world.camera);

    const hits = raycaster.intersectObjects(world.interactivePickables, false);
    if (!hits.length) return;

    const data = hits[0].object.userData || {};
    const nowSec = performance.now() * 0.001;

    if (data.pickType === 'exhibit') {
      stopAutoTour();
      hideSpeechBubble();
      const targetId = data.exhibitId;
      const pose = world.getStationViewPose(targetId);
      const distToPose = world.camera.position.distanceTo(pose.pos);

      // 若已在該展台正前方近距離，再次點擊直接打開高清原圖檢視
      if (targetId === currentIndex && distToPose < 2.2) {
        openLightbox(targetId);
      } else {
        activateExhibit(targetId, true, true);
      }
    } else if (data.pickType === 'centralScreen') {
      openLightbox(currentIndex);
    } else if (data.pickType === 'student') {
      const reply = life.interactWithStudent(data.studentIndex, world.camera.position, nowSec);
      if (reply) {
        showSpeechBubble(reply.role, reply.name, reply.message, reply.worldAnchor);
        audio.playStudentGreet();
      }
    } else if (data.pickType === 'robot') {
      const bot = world.robots[data.robotIndex];
      if (bot) {
        bot.pausedUntil = nowSec + 6.5;
        bot.group.lookAt(world.camera.position.x, 0, world.camera.position.z);
        showSpeechBubble(
          '智慧導覽機器人',
          bot.name,
          bot.msg,
          bot.group.position.clone().add(new THREE.Vector3(0, 1.9, 0))
        );
        audio.playRobotBeep();
      }
    } else if (data.pickType === 'drone') {
      const dr = world.drones[data.droneIndex];
      if (dr) {
        showSpeechBubble(
          '全息巡航無人機',
          dr.name,
          '正在高空執行全館 3D 光子掃描與環境巡航！點擊頂部「無人機視角」可切換至我的空中俯瞰鏡頭。',
          dr.group.position.clone().add(new THREE.Vector3(0, 0.8, 0))
        );
        audio.playRobotBeep();
      }
    } else if (data.pickType === 'globe') {
      const gl = world.holoGlobes[data.globeIndex];
      if (gl) {
        gl.boost = 4.5;
        showSpeechBubble(
          '立體全息裝置',
          gl.title,
          gl.msg,
          gl.group.position.clone().add(new THREE.Vector3(0, 3.8, 0))
        );
        audio.playSelect();
      }
    } else if (data.pickType === 'dashboard') {
      const db = life.dashboards[data.dashboardIndex];
      if (db) {
        stopAutoTour();
        const dir = db.group.position.clone().normalize();
        const camTarget = db.group.position.clone().add(new THREE.Vector3(0, 2.45, 0));
        const camPos = db.group.position
          .clone()
          .addScaledVector(dir, 4.4)
          .add(new THREE.Vector3(0, 2.5, 0));
        flyCameraTo(camPos, camTarget, 1.25);
        showSpeechBubble(
          '3D 動態儀表板',
          db.title,
          db.desc,
          db.group.position.clone().add(new THREE.Vector3(0, 3.9, 0))
        );
        audio.playSelect();
      }
    }
  });

  /**
   * 綁定所有 UI 按鈕與鍵盤快捷鍵事件
   */
  btnPanorama.addEventListener('click', goToPanorama);
  btnCenterCore.addEventListener('click', goToCentralCore);

  btnAutoTour.addEventListener('click', () => {
    if (isAutoTour) stopAutoTour();
    else startAutoTour();
  });

  btnDroneCam.addEventListener('click', () => toggleDroneCam(activeDroneIdx + 1));

  btnTheme.addEventListener('click', () => {
    const newTheme = world.cycleTheme();
    labelTheme.textContent = newTheme.name;
    audio.playThemeSwitch();
  });

  async function updateMusicState(force) {
    const playing = await audio.toggleMusic(force);
    btnMusic.setAttribute('aria-pressed', playing ? 'true' : 'false');
    btnMusic.classList.toggle('is-active', playing);
    labelMusic.textContent = playing ? '輕音樂：開' : '輕音樂：關';
  }

  btnMusic.addEventListener('click', () => updateMusicState());

  btnDirectory.addEventListener('click', () => toggleDrawer());
  btnCloseDrawer.addEventListener('click', () => toggleDrawer(false));

  searchInput.addEventListener('input', (e) => {
    searchQuery = e.target.value || '';
    renderExhibitList();
  });

  btnPrev.addEventListener('click', () => {
    stopAutoTour();
    activateExhibit(currentIndex - 1, true, true);
  });

  btnNext.addEventListener('click', () => {
    stopAutoTour();
    activateExhibit(currentIndex + 1, true, true);
  });

  btnFocusCurrent.addEventListener('click', () => {
    stopAutoTour();
    activateExhibit(currentIndex, true, true);
  });

  btnInspect.addEventListener('click', () => openLightbox(currentIndex));
  bubbleClose.addEventListener('click', hideSpeechBubble);

  // 高清燈箱控制
  lbClose.addEventListener('click', closeLightbox);
  lightboxBackdrop.addEventListener('click', closeLightbox);
  lbZoomIn.addEventListener('click', () => {
    zoomPercent = Math.min(260, zoomPercent + 25);
    applyLightboxZoom();
  });
  lbZoomOut.addEventListener('click', () => {
    zoomPercent = Math.max(50, zoomPercent - 25);
    applyLightboxZoom();
  });
  lbZoomReset.addEventListener('click', () => {
    zoomPercent = 100;
    applyLightboxZoom();
  });
  lbPrev.addEventListener('click', () => activateExhibit(currentIndex - 1, false, true));
  lbNext.addEventListener('click', () => activateExhibit(currentIndex + 1, false, true));

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!lightboxModal.classList.contains('hidden')) closeLightbox();
      else if (!drawer.classList.contains('hidden')) toggleDrawer(false);
      else hideSpeechBubble();
    } else if (e.key === 'ArrowRight' && !lightboxModal.classList.contains('hidden')) {
      activateExhibit(currentIndex + 1, false, true);
    } else if (e.key === 'ArrowLeft' && !lightboxModal.classList.contains('hidden')) {
      activateExhibit(currentIndex - 1, false, true);
    }
  });

  // 入場迎賓遮罩按鈕
  function enterHall(withMusic) {
    welcomeOverlay.style.opacity = '0';
    setTimeout(() => {
      welcomeOverlay.classList.add('hidden');
    }, 450);

    if (withMusic) {
      updateMusicState(true);
    }

    // 入場優雅推進鏡頭動畫：從高空遠景緩緩降落至全景黃金觀賞視角
    world.camera.position.set(0, 28, 52);
    flyCameraTo(world.panoramaView.pos, world.panoramaView.target, 2.1);
  }

  btnEnterWithMusic.addEventListener('click', () => enterHall(true));
  btnEnterMuted.addEventListener('click', () => enterHall(false));

  // 初始化名冊與第一幅預設主幕展品（不強制拉近鏡頭，保持宏偉全景）
  initDirectoryDrawer();
  activateExhibit(0, false, false);

  /**
   * PWA Service Worker 註冊、離線狀態偵測與「安裝應用」提示控制
   */
  let deferredInstallPrompt = null;

  function updateOnlineStatus() {
    if (!offlineBadge) return;
    offlineBadge.classList.toggle('hidden', navigator.onLine);
  }
  window.addEventListener('online', updateOnlineStatus);
  window.addEventListener('offline', updateOnlineStatus);
  updateOnlineStatus();

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (btnInstallPwa) {
      btnInstallPwa.classList.remove('hidden');
    }
  });

  if (btnInstallPwa) {
    btnInstallPwa.addEventListener('click', async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      btnInstallPwa.classList.add('hidden');
    });
  }

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    if (btnInstallPwa) {
      btnInstallPwa.classList.add('hidden');
    }
  });

  if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { scope: './' }).catch((err) => {
        console.warn('PWA Service Worker 註冊略過：', err);
      });
    });
  }

  /**
   * 主渲染迴圈
   */
  const clock = new THREE.Clock();

  function animate() {
    requestAnimationFrame(animate);
    const delta = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.getElapsedTime();

    world.update(elapsed, delta);
    life.update(elapsed, delta);

    // 若處於無人機空拍視角，讓鏡頭平順跟隨巡航無人機俯瞰展館
    if (isDroneCam && world.drones[activeDroneIdx]) {
      const dr = world.drones[activeDroneIdx];
      const desiredPos = dr.group.position.clone().add(new THREE.Vector3(0, 1.35, 0));
      world.camera.position.lerp(desiredPos, 0.08);
      world.controls.target.lerp(new THREE.Vector3(0, 3.2, 0), 0.08);
      world.controls.update();
    }

    updateSpeechBubblePosition();
    world.renderer.render(world.scene, world.camera);
  }

  animate();
})();
