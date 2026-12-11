/**
 * 未來科技全息展覽館 - 3D 建築空間、全息展台與動態機械系統
 * 使用 Three.js 建立實際 3D 幾何模型、光源、全息投影與可運轉裝置
 */
(function () {
  const THEMES = [
    {
      name: '全息青光',
      primary: 0x38bdf8,
      secondary: 0x2dd4bf,
      accent: 0xfbbf24,
      ambient: 0x1e3a5f,
      fog: 0x050913,
      cssPrimary: '#38bdf8',
      cssSecondary: '#2dd4bf'
    },
    {
      name: '極光星紫',
      primary: 0xa855f7,
      secondary: 0x38bdf8,
      accent: 0xf472b6,
      ambient: 0x2b1c50,
      fog: 0x080514,
      cssPrimary: '#c084fc',
      cssSecondary: '#38bdf8'
    },
    {
      name: '永續翡翠',
      primary: 0x10b981,
      secondary: 0x38bdf8,
      accent: 0xfbbf24,
      ambient: 0x133b36,
      fog: 0x040d0c,
      cssPrimary: '#34d399',
      cssSecondary: '#38bdf8'
    }
  ];

  class HallWorld {
    constructor(container, exhibits) {
      this.container = container;
      this.exhibits = exhibits || [];
      this.themeIndex = 0;
      this.theme = THEMES[0];

      this.stationEntries = [];
      this.interactivePickables = []; // 所有可點擊的 3D 物件根或碰撞體
      this.themeMaterials = { primary: [], secondary: [], lights: [] };
      this.drones = [];
      this.robots = [];
      this.holoGlobes = [];
      this.gyroRings = [];
      this.hiResCache = new Map();

      this.initEngine();
      this.initLights();
      this.buildArchitecture();
      this.buildCentralNexus();
      this.buildExhibitStations();
      this.buildMovingDevices();
      this.buildStarParticles();
    }

    initEngine() {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(this.theme.fog);
      this.scene.fog = new THREE.FogExp2(this.theme.fog, 0.0082);

      const aspect = w / Math.max(h, 1);
      this.camera = new THREE.PerspectiveCamera(this.getResponsiveFov(aspect), aspect, 0.2, 260);
      // 初始高空全景機位（依裝置螢幕長寬比動態調整最佳俯瞰距離）
      this.panoramaView = this.computeResponsivePanorama(aspect);
      this.camera.position.copy(this.panoramaView.pos);

      this.renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance'
      });
      this.renderer.setSize(w, h);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.outputEncoding = THREE.sRGBEncoding;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.12;
      this.container.appendChild(this.renderer.domElement);

      this.maxAnisotropy = Math.min(this.renderer.capabilities.getMaxAnisotropy(), 8);

      // 桌面拖曳旋轉、滾輪縮放；手機單指旋轉、雙指縮放與平移
      this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
      this.controls.target.copy(this.panoramaView.target);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.065;
      this.controls.rotateSpeed = 0.72;
      this.controls.zoomSpeed = 0.95;
      this.controls.panSpeed = 0.75;
      this.controls.minDistance = 2.6;
      this.controls.maxDistance = 78;
      this.controls.maxPolarAngle = Math.PI * 0.492; // 防止視角穿入地板下方
      this.controls.touches = {
        ONE: THREE.TOUCH.ROTATE,
        TWO: THREE.TOUCH.DOLLY_PAN
      };
      this.controls.update();

      window.addEventListener('resize', () => this.onResize());
    }

    getResponsiveFov(aspect) {
      if (aspect < 0.65) return 64;
      if (aspect < 1.0) return 58;
      return 50;
    }

    computeResponsivePanorama(aspect) {
      // 手機直向或窄視窗時自動拉高拉遠全景基準點，確保雙環展廳左右完整入鏡不裁切
      const scale = aspect < 1.0 ? Math.min(1.42, 1 + (1 - aspect) * 0.72) : 1.0;
      return {
        pos: new THREE.Vector3(0, 17.2 * scale, 33.8 * scale),
        target: new THREE.Vector3(0, 3.4, -1.5)
      };
    }

    onResize() {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      const aspect = w / Math.max(h, 1);
      this.camera.aspect = aspect;
      this.camera.fov = this.getResponsiveFov(aspect);
      this.camera.updateProjectionMatrix();
      this.panoramaView = this.computeResponsivePanorama(aspect);
      this.renderer.setSize(w, h);
    }

    initLights() {
      this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x091326, 0.75);
      this.scene.add(this.hemiLight);

      this.ambientLight = new THREE.AmbientLight(this.theme.ambient, 0.65);
      this.scene.add(this.ambientLight);

      // 主穹頂方向光
      const dirLight = new THREE.DirectionalLight(0xe0f2fe, 0.85);
      dirLight.position.set(18, 36, 22);
      this.scene.add(dirLight);

      // 中央全息核心點光源
      this.corePointLight = new THREE.PointLight(this.theme.primary, 2.2, 42, 1.6);
      this.corePointLight.position.set(0, 6.5, 0);
      this.scene.add(this.corePointLight);
      this.themeMaterials.lights.push(this.corePointLight);

      // 四象限展廳補光燈
      const quadPositions = [
        [22, 11, 0],
        [-22, 11, 0],
        [0, 11, 22],
        [0, 11, -22]
      ];
      quadPositions.forEach(([x, y, z], idx) => {
        const pl = new THREE.PointLight(
          idx % 2 === 0 ? this.theme.primary : this.theme.secondary,
          1.05,
          36,
          1.8
        );
        pl.position.set(x, y, z);
        this.scene.add(pl);
        this.themeMaterials.lights.push(pl);
      });
    }

    createGlowMaterial(colorHex, opacity = 0.85, additive = false) {
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: opacity < 1 || additive,
        opacity,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        depthWrite: !additive,
        side: additive ? THREE.DoubleSide : THREE.FrontSide
      });
      return mat;
    }

    /**
     * 程序化繪製高解析度深曜石科技地板紋理
     */
    createTechFloorTexture() {
      const size = 2048;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      const cx = size / 2;
      const cy = size / 2;

      // 深海黑曜石底色
      const grad = ctx.createRadialGradient(cx, cy, 40, cx, cy, size * 0.5);
      grad.addColorStop(0, '#0c192e');
      grad.addColorStop(0.45, '#081120');
      grad.addColorStop(1, '#040811');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);

      // 精密微網格
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.065)';
      ctx.lineWidth = 1;
      const step = 32;
      for (let i = 0; i <= size; i += step) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, size);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(size, i);
        ctx.stroke();
      }

      // 同心導覽能量環（對應中央核心、內環展區、巡邏走道、外環展區）
      const rings = [
        { r: 155, w: 4, c: 'rgba(56, 189, 248, 0.55)' },
        { r: 350, w: 3, c: 'rgba(45, 212, 191, 0.36)' },
        { r: 460, w: 18, c: 'rgba(56, 189, 248, 0.08)' },
        { r: 460, w: 2, c: 'rgba(56, 189, 248, 0.35)' },
        { r: 585, w: 3, c: 'rgba(56, 189, 248, 0.38)' },
        { r: 780, w: 5, c: 'rgba(45, 212, 191, 0.3)' },
        { r: 920, w: 2, c: 'rgba(148, 184, 235, 0.18)' }
      ];
      rings.forEach((ring) => {
        ctx.beginPath();
        ctx.arc(cx, cy, ring.r, 0, Math.PI * 2);
        ctx.strokeStyle = ring.c;
        ctx.lineWidth = ring.w;
        ctx.stroke();
      });

      // 放射能量導軌線
      for (let i = 0; i < 24; i++) {
        const ang = (i / 24) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * 160, cy + Math.sin(ang) * 160);
        ctx.lineTo(cx + Math.cos(ang) * 930, cy + Math.sin(ang) * 930);
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(56, 189, 248, 0.16)' : 'rgba(56, 189, 248, 0.06)';
        ctx.lineWidth = i % 6 === 0 ? 3 : 1.2;
        ctx.stroke();
      }

      const tex = new THREE.CanvasTexture(canvas);
      tex.anisotropy = this.maxAnisotropy;
      tex.encoding = THREE.sRGBEncoding;
      return tex;
    }

    /**
     * 建立未來科技展覽館建築主體（地板、12 根流線拱柱、二層懸空環廊、天頂穹頂、迎賓全息拱門）
     */
    buildArchitecture() {
      const archGroup = new THREE.Group();
      this.scene.add(archGroup);

      // 1. 圓形科技主地板
      const floorGeo = new THREE.CircleGeometry(46, 96);
      const floorMat = new THREE.MeshStandardMaterial({
        map: this.createTechFloorTexture(),
        roughness: 0.26,
        metalness: 0.62
      });
      const floor = new THREE.Mesh(floorGeo, floorMat);
      floor.rotation.x = -Math.PI / 2;
      archGroup.add(floor);

      // 地面發光導引圓環幾何
      const guideRadii = [7.2, 15.5, 20.5, 26.0, 35.0];
      const ringPrimaryMat = this.createGlowMaterial(this.theme.primary, 0.55, true);
      const ringSecondaryMat = this.createGlowMaterial(this.theme.secondary, 0.42, true);
      this.themeMaterials.primary.push(ringPrimaryMat);
      this.themeMaterials.secondary.push(ringSecondaryMat);

      guideRadii.forEach((radius, idx) => {
        const rGeo = new THREE.RingGeometry(radius - 0.07, radius + 0.07, 96);
        const rMesh = new THREE.Mesh(rGeo, idx % 2 === 0 ? ringPrimaryMat : ringSecondaryMat);
        rMesh.rotation.x = -Math.PI / 2;
        rMesh.position.y = 0.025;
        archGroup.add(rMesh);
      });

      // 2. 建築結構材質
      const darkMetalMat = new THREE.MeshStandardMaterial({
        color: 0x0f1b2e,
        roughness: 0.35,
        metalness: 0.78
      });
      const silverAlloyMat = new THREE.MeshStandardMaterial({
        color: 0x243b5c,
        roughness: 0.28,
        metalness: 0.82
      });
      const glassRailMat = new THREE.MeshPhysicalMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.18,
        roughness: 0.1,
        metalness: 0.1
      });
      const neonPrimary = this.createGlowMaterial(this.theme.primary, 0.9, false);
      const neonSecondary = this.createGlowMaterial(this.theme.secondary, 0.85, false);
      this.themeMaterials.primary.push(neonPrimary);
      this.themeMaterials.secondary.push(neonSecondary);

      // 3. 12 組巨型流線弧形建築肋柱（環繞展館外圍延伸至穹頂天環）
      const ribCount = 12;
      const outerR = 36.2;
      for (let i = 0; i < ribCount; i++) {
        const angle = (i / ribCount) * Math.PI * 2 + Math.PI / 12;
        const ribHolder = new THREE.Group();
        ribHolder.rotation.y = angle;

        // 柱基座
        const baseMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(1.1, 1.45, 0.9, 8),
          darkMetalMat
        );
        baseMesh.position.set(0, 0.45, -outerR);
        ribHolder.add(baseMesh);

        const baseRing = new THREE.Mesh(
          new THREE.TorusGeometry(1.28, 0.05, 8, 24),
          neonPrimary
        );
        baseRing.rotation.x = Math.PI / 2;
        baseRing.position.set(0, 0.92, -outerR);
        ribHolder.add(baseRing);

        // 弧形肋梁（使用 CatmullRomCurve3 由外牆向上彎曲匯聚至穹頂天窗）
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0.8, -outerR),
          new THREE.Vector3(0, 10.5, -outerR - 0.6),
          new THREE.Vector3(0, 18.8, -26.5),
          new THREE.Vector3(0, 23.5, -11.5)
        ]);
        const ribGeo = new THREE.TubeGeometry(curve, 28, 0.42, 8, false);
        const ribMesh = new THREE.Mesh(ribGeo, silverAlloyMat);
        ribHolder.add(ribMesh);

        // 內側隨行發光導光條
        const glowCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 1.0, -outerR + 0.45),
          new THREE.Vector3(0, 10.4, -outerR - 0.1),
          new THREE.Vector3(0, 18.4, -26.1),
          new THREE.Vector3(0, 23.1, -11.5)
        ]);
        const glowGeo = new THREE.TubeGeometry(glowCurve, 28, 0.08, 6, false);
        const glowMesh = new THREE.Mesh(glowGeo, i % 2 === 0 ? neonPrimary : neonSecondary);
        ribHolder.add(glowMesh);

        archGroup.add(ribHolder);
      }

      // 4. 二層懸空環形觀景廊道（Upper Mezzanine Walkway）
      const mezzDeck = new THREE.Mesh(
        new THREE.RingGeometry(31.8, 35.8, 72),
        darkMetalMat
      );
      mezzDeck.rotation.x = -Math.PI / 2;
      mezzDeck.position.y = 10.6;
      archGroup.add(mezzDeck);

      const mezzGlass = new THREE.Mesh(
        new THREE.CylinderGeometry(31.85, 31.85, 1.25, 72, 1, true),
        glassRailMat
      );
      mezzGlass.position.y = 11.25;
      archGroup.add(mezzGlass);

      const mezzTopRail = new THREE.Mesh(
        new THREE.TorusGeometry(31.85, 0.07, 10, 96),
        neonPrimary
      );
      mezzTopRail.rotation.x = Math.PI / 2;
      mezzTopRail.position.y = 11.88;
      archGroup.add(mezzTopRail);

      // 5. 高空穹頂天環（Skylight Energy Crown）
      const crownHeights = [
        { r: 22.5, y: 20.2, mat: silverAlloyMat, tube: 0.25 },
        { r: 22.2, y: 20.0, mat: neonSecondary, tube: 0.08 },
        { r: 11.5, y: 23.5, mat: darkMetalMat, tube: 0.36 },
        { r: 11.2, y: 23.3, mat: neonPrimary, tube: 0.11 },
        { r: 4.8, y: 24.4, mat: neonSecondary, tube: 0.09 }
      ];
      crownHeights.forEach((c) => {
        const torus = new THREE.Mesh(
          new THREE.TorusGeometry(c.r, c.tube, 12, 72),
          c.mat
        );
        torus.rotation.x = Math.PI / 2;
        torus.position.y = c.y;
        archGroup.add(torus);
      });

      // 6. 南側迎賓科技拱門（Entrance Holo-Gate，位於 Z = +33.5）
      const gateGroup = new THREE.Group();
      gateGroup.position.set(0, 0, 33.5);
      [-5.6, 5.6].forEach((xPos) => {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 8.6, 0.9), darkMetalMat);
        pillar.position.set(xPos, 4.3, 0);
        gateGroup.add(pillar);

        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 8.2, 0.96), neonPrimary);
        strip.position.set(xPos > 0 ? xPos - 0.42 : xPos + 0.42, 4.3, 0);
        gateGroup.add(strip);
      });

      const lintel = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.7, 1.0), silverAlloyMat);
      lintel.position.set(0, 8.8, 0);
      gateGroup.add(lintel);

      // 拱門雙面全息館名橫幅
      const gateSignTex = this.createBannerTexture(
        '未來科技全息展覽館',
        '114年度 視覺化資訊統整 (IIV) 期末成果展'
      );
      const signMat = new THREE.MeshBasicMaterial({
        map: gateSignTex,
        transparent: true,
        side: THREE.DoubleSide
      });
      const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(9.8, 2.05), signMat);
      signMesh.position.set(0, 7.25, 0);
      gateGroup.add(signMesh);
      archGroup.add(gateGroup);

      // 7. 遠景未來科技城天際線光柱（營造展館玻璃穹頂外的深空都市感）
      const skylineGroup = new THREE.Group();
      for (let i = 0; i < 38; i++) {
        const ang = (i / 38) * Math.PI * 2;
        const dist = 62 + (i % 5) * 7;
        const bh = 10 + ((i * 17) % 28);
        const bw = 2.4 + (i % 3) * 1.1;
        const tower = new THREE.Mesh(
          new THREE.BoxGeometry(bw, bh, bw),
          new THREE.MeshBasicMaterial({
            color: 0x091528,
            transparent: true,
            opacity: 0.75
          })
        );
        tower.position.set(Math.cos(ang) * dist, bh / 2 - 2, Math.sin(ang) * dist);
        skylineGroup.add(tower);

        const beacon = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, bh * 0.85, 0.18),
          i % 2 === 0 ? ringPrimaryMat : ringSecondaryMat
        );
        beacon.position.set(Math.cos(ang) * (dist - 1.3), bh * 0.42, Math.sin(ang) * (dist - 1.3));
        skylineGroup.add(beacon);
      }
      this.scene.add(skylineGroup);
    }

    createBannerTexture(mainTitle, subTitle) {
      const canvas = document.createElement('canvas');
      canvas.width = 1024;
      canvas.height = 220;
      const ctx = canvas.getContext('2d');

      ctx.fillStyle = 'rgba(7, 17, 34, 0.86)';
      this.roundRect(ctx, 10, 10, 1004, 200, 26);
      ctx.fill();

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.lineWidth = 4;
      this.roundRect(ctx, 10, 10, 1004, 200, 26);
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#eef6ff';
      ctx.font = '900 58px "Noto Sans TC", sans-serif';
      ctx.fillText(mainTitle, 512, 105);

      ctx.fillStyle = '#5eead4';
      ctx.font = '600 28px "Noto Sans TC", sans-serif';
      ctx.fillText(subTitle, 512, 162);

      const tex = new THREE.CanvasTexture(canvas);
      tex.encoding = THREE.sRGBEncoding;
      tex.anisotropy = this.maxAnisotropy;
      return tex;
    }

    /**
     * 建立中央全息主核心舞台（反重力三軸陀螺儀 + 雙面中央巨幕 + 即時更新作者全息牌）
     */
    buildCentralNexus() {
      this.nexusGroup = new THREE.Group();
      this.scene.add(this.nexusGroup);

      const baseDark = new THREE.MeshStandardMaterial({
        color: 0x0d1b30,
        roughness: 0.3,
        metalness: 0.85
      });
      const neonPrimary = this.createGlowMaterial(this.theme.primary, 0.92, false);
      const beamMat = this.createGlowMaterial(this.theme.primary, 0.14, true);
      this.themeMaterials.primary.push(neonPrimary, beamMat);

      // 階梯圓形能量平台
      const steps = [
        { rTop: 5.8, rBot: 6.4, h: 0.35, y: 0.175 },
        { rTop: 4.3, rBot: 4.8, h: 0.35, y: 0.52 },
        { rTop: 2.9, rBot: 3.3, h: 0.4, y: 0.88 }
      ];
      steps.forEach((s) => {
        const cyl = new THREE.Mesh(
          new THREE.CylinderGeometry(s.rTop, s.rBot, s.h, 48),
          baseDark
        );
        cyl.position.y = s.y;
        this.nexusGroup.add(cyl);

        const edge = new THREE.Mesh(
          new THREE.TorusGeometry(s.rTop, 0.045, 8, 64),
          neonPrimary
        );
        edge.rotation.x = Math.PI / 2;
        edge.position.y = s.y + s.h * 0.5;
        this.nexusGroup.add(edge);
      });

      // 中央貫穿光束
      const coreBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(1.9, 2.7, 23, 36, 1, true),
        beamMat
      );
      coreBeam.position.y = 12.2;
      this.nexusGroup.add(coreBeam);

      // 三軸反重力旋轉能量環（可點擊互動切換主題或脈衝）
      const gyroSpecs = [
        { r: 4.35, tube: 0.065, speedX: 0.35, speedY: 0.5, speedZ: 0.1 },
        { r: 4.75, tube: 0.05, speedX: -0.25, speedY: 0.38, speedZ: 0.42 },
        { r: 5.15, tube: 0.04, speedX: 0.18, speedY: -0.45, speedZ: -0.28 }
      ];
      gyroSpecs.forEach((g, idx) => {
        const mat = idx === 1
          ? this.createGlowMaterial(this.theme.secondary, 0.72, true)
          : this.createGlowMaterial(this.theme.primary, 0.75, true);
        if (idx === 1) this.themeMaterials.secondary.push(mat);
        else this.themeMaterials.primary.push(mat);

        const ring = new THREE.Mesh(new THREE.TorusGeometry(g.r, g.tube, 10, 72), mat);
        ring.position.y = 6.2;
        this.nexusGroup.add(ring);
        this.gyroRings.push({ mesh: ring, ...g });
      });

      // 中央懸浮雙面全息主幕（3:4 直式黃金比例：寬 3.9m x 高 5.2m）
      this.centralFloatGroup = new THREE.Group();
      this.centralFloatGroup.position.y = 6.2;
      this.nexusGroup.add(this.centralFloatGroup);

      const frameMat = new THREE.MeshStandardMaterial({
        color: 0x172b4a,
        roughness: 0.25,
        metalness: 0.88
      });

      // 上下懸浮科技夾具
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(4.25, 0.22, 0.26), frameMat);
      topBar.position.y = 2.74;
      this.centralFloatGroup.add(topBar);

      const botBar = new THREE.Mesh(new THREE.BoxGeometry(4.25, 0.22, 0.26), frameMat);
      botBar.position.y = -2.74;
      this.centralFloatGroup.add(botBar);

      const topGlow = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.06, 0.3), neonPrimary);
      topGlow.position.y = 2.87;
      this.centralFloatGroup.add(topGlow);

      const botGlow = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.06, 0.3), neonPrimary);
      botGlow.position.y = -2.87;
      this.centralFloatGroup.add(botGlow);

      // 正反雙面主海報網格
      this.centralScreenMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const frontPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 5.2), this.centralScreenMat);
      frontPlane.position.z = 0.06;
      this.centralFloatGroup.add(frontPlane);

      const backPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 5.2), this.centralScreenMat);
      backPlane.rotation.y = Math.PI;
      backPlane.position.z = -0.06;
      this.centralFloatGroup.add(backPlane);

      // 中央主幕互動點擊碰撞盒
      frontPlane.userData = { pickType: 'centralScreen' };
      backPlane.userData = { pickType: 'centralScreen' };
      this.interactivePickables.push(frontPlane, backPlane);

      // 中央主幕下方雙面動態全息作者名牌
      this.centralLabelCanvas = document.createElement('canvas');
      this.centralLabelCanvas.width = 1024;
      this.centralLabelCanvas.height = 220;
      this.centralLabelTex = new THREE.CanvasTexture(this.centralLabelCanvas);
      this.centralLabelTex.encoding = THREE.sRGBEncoding;
      this.centralLabelTex.anisotropy = this.maxAnisotropy;

      const labelMat = new THREE.MeshBasicMaterial({
        map: this.centralLabelTex,
        transparent: true
      });
      const labelFront = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 0.92), labelMat);
      labelFront.position.set(0, -3.55, 0.14);
      this.centralFloatGroup.add(labelFront);

      const labelBack = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 0.92), labelMat);
      labelBack.rotation.y = Math.PI;
      labelBack.position.set(0, -3.55, -0.14);
      this.centralFloatGroup.add(labelBack);
    }

    /**
     * 更新中央全息主舞台顯示的作品與 3D 全息名牌
     */
    updateCentralDisplay(exhibit, texture) {
      if (!exhibit) return;
      if (texture) {
        this.centralScreenMat.map = texture;
        this.centralScreenMat.needsUpdate = true;
      }

      const ctx = this.centralLabelCanvas.getContext('2d');
      ctx.clearRect(0, 0, 1024, 220);

      ctx.fillStyle = 'rgba(7, 16, 32, 0.9)';
      this.roundRect(ctx, 12, 12, 1000, 196, 26);
      ctx.fill();

      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 4;
      this.roundRect(ctx, 12, 12, 1000, 196, 26);
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#7dd3fc';
      ctx.font = '600 30px "Noto Sans TC", monospace';
      ctx.fillText(
        `${exhibit.year}年度 ｜ ${exhibit.classCode} 班 ｜ 座號 ${exhibit.seatNo} ｜ 中央全息主投影`,
        512,
        74
      );

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 64px "Noto Sans TC", sans-serif';
      ctx.fillText(exhibit.studentName, 512, 158);

      this.centralLabelTex.needsUpdate = true;
    }

    /**
     * 建立全部 31 座懸浮全息螢幕展台（內環 13 座 + 外環 18 座）
     */
    buildExhibitStations() {
      const innerCount = 13;
      const total = this.exhibits.length;
      const outerCount = Math.max(total - innerCount, 1);

      const podBaseMat = new THREE.MeshStandardMaterial({
        color: 0x102038,
        roughness: 0.32,
        metalness: 0.82
      });
      const backPlateMat = new THREE.MeshStandardMaterial({
        color: 0x0b1628,
        roughness: 0.4,
        metalness: 0.75
      });

      const loader = new THREE.TextureLoader();

      this.exhibits.forEach((ex, idx) => {
        const isInner = idx < innerCount;
        let radius, angle;

        if (isInner) {
          // 內環半徑 15.2m，留出正南方迎賓走道小開口（跨越角度 300 度）
          radius = 15.2;
          const span = Math.PI * 1.72;
          const startAng = Math.PI * 0.5 + (Math.PI * 2 - span) * 0.5;
          angle = startAng + (idx / (innerCount - 1)) * span;
        } else {
          // 外環半徑 26.2m，留出正南方拱門入口（跨越角度 320 度）
          radius = 26.2;
          const oIdx = idx - innerCount;
          const span = Math.PI * 1.8;
          const startAng = Math.PI * 0.5 + (Math.PI * 2 - span) * 0.5;
          angle = startAng + (oIdx / Math.max(outerCount - 1, 1)) * span;
        }

        const posX = Math.cos(angle) * radius;
        const posZ = Math.sin(angle) * radius;

        const stationGroup = new THREE.Group();
        stationGroup.position.set(posX, 0, posZ);
        // 內環面向外環步道或中心？讓所有展台面向環形主參觀步道（半徑 20.5m）或中心，使用起來最自然：
        // 內環面向外側主走道（方便在內外環之間的寬敞環廊同時看兩側作品，也能從中央看）；
        // 等等：為了從中央全景一眼看到所有 31 張全息螢幕正面發光！讓內環與外環皆面向展館中心偏步道方向，
        // 尤其是都朝向 (0, y, 0) 時，站在全景或中央都能直接看清全部 31 幅彩色資訊圖表！
        stationGroup.lookAt(0, 0, 0);
        this.scene.add(stationGroup);

        // 1. 地面全息投影發射器底座
        const emitterBase = new THREE.Mesh(
          new THREE.CylinderGeometry(1.15, 1.42, 0.28, 24),
          podBaseMat
        );
        emitterBase.position.y = 0.14;
        stationGroup.add(emitterBase);

        const ringMat = this.createGlowMaterial(this.theme.primary, 0.88, false);
        const floorRing = new THREE.Mesh(
          new THREE.TorusGeometry(1.22, 0.045, 8, 36),
          ringMat
        );
        floorRing.rotation.x = Math.PI / 2;
        floorRing.position.y = 0.29;
        stationGroup.add(floorRing);

        // 2. 向上投射的全息光錐（Hologram Projection Cone）
        const coneMat = this.createGlowMaterial(this.theme.primary, 0.12, true);
        const holoCone = new THREE.Mesh(
          new THREE.CylinderGeometry(1.55, 0.55, 1.45, 24, 1, true),
          coneMat
        );
        holoCone.position.y = 0.98;
        stationGroup.add(holoCone);

        // 3. 懸浮螢幕艙（帶有反重力微幅上下浮動動畫）
        const screenRig = new THREE.Group();
        const baseHoverY = isInner ? 3.45 : 3.75;
        screenRig.position.y = baseHoverY;
        stationGroup.add(screenRig);

        const screenW = isInner ? 2.46 : 2.76;
        const screenH = screenW * (4 / 3); // 精準對應 1575x2100 (3:4) 比例

        // 載入貼圖（優先從內建快取瞬間顯示，避免跨域與黑屏）
        const cachedDataUrl =
          window.EXHIBITS_TEXTURES && window.EXHIBITS_TEXTURES[ex.filename]
            ? window.EXHIBITS_TEXTURES[ex.filename]
            : ex.rawPath;

        const tex = loader.load(cachedDataUrl);
        tex.encoding = THREE.sRGBEncoding;
        tex.anisotropy = this.maxAnisotropy;

        const posterMat = new THREE.MeshBasicMaterial({
          map: tex,
          color: 0xffffff
        });
        const posterMesh = new THREE.Mesh(new THREE.PlaneGeometry(screenW, screenH), posterMat);
        posterMesh.position.z = 0.058;
        screenRig.add(posterMesh);

        // 雙面全息懸浮玻璃設計：背面亦正向顯示高清資訊圖表，任何視角皆通透璀璨
        const backPosterMesh = new THREE.Mesh(new THREE.PlaneGeometry(screenW, screenH), posterMat);
        backPosterMesh.rotation.y = Math.PI;
        backPosterMesh.position.z = -0.058;
        screenRig.add(backPosterMesh);

        // 中央超薄科技懸浮夾層框架
        const backMesh = new THREE.Mesh(
          new THREE.BoxGeometry(screenW + 0.16, screenH + 0.16, 0.09),
          backPlateMat
        );
        screenRig.add(backMesh);

        // 兩側與上下全息呼吸邊框燈條
        const frameGlowMat = this.createGlowMaterial(this.theme.primary, 0.9, false);
        const leftBar = new THREE.Mesh(
          new THREE.BoxGeometry(0.065, screenH + 0.24, 0.14),
          frameGlowMat
        );
        leftBar.position.x = -(screenW * 0.5 + 0.1);
        screenRig.add(leftBar);

        const rightBar = new THREE.Mesh(
          new THREE.BoxGeometry(0.065, screenH + 0.24, 0.14),
          frameGlowMat
        );
        rightBar.position.x = screenW * 0.5 + 0.1;
        screenRig.add(rightBar);

        // 4. 頂部懸浮「年度・班級・座號」雙面全息徽章
        const topBadgeTex = this.createStationTopBadge(ex);
        const topBadgeMat = new THREE.MeshBasicMaterial({
          map: topBadgeTex,
          transparent: true
        });
        const topBadge = new THREE.Mesh(new THREE.PlaneGeometry(screenW * 0.92, 0.44), topBadgeMat);
        topBadge.position.set(0, screenH * 0.5 + 0.36, 0.07);
        screenRig.add(topBadge);

        const topBadgeBack = new THREE.Mesh(new THREE.PlaneGeometry(screenW * 0.92, 0.44), topBadgeMat);
        topBadgeBack.rotation.y = Math.PI;
        topBadgeBack.position.set(0, screenH * 0.5 + 0.36, -0.07);
        screenRig.add(topBadgeBack);

        // 5. 底部懸浮「學生姓名」雙面全息發光名牌
        const namePlateTex = this.createStationNamePlate(ex);
        const namePlateMat = new THREE.MeshBasicMaterial({
          map: namePlateTex,
          transparent: true
        });
        const namePlate = new THREE.Mesh(new THREE.PlaneGeometry(screenW * 0.88, 0.58), namePlateMat);
        namePlate.position.set(0, -(screenH * 0.5 + 0.42), 0.1);
        screenRig.add(namePlate);

        const namePlateBack = new THREE.Mesh(new THREE.PlaneGeometry(screenW * 0.88, 0.58), namePlateMat);
        namePlateBack.rotation.y = Math.PI;
        namePlateBack.position.set(0, -(screenH * 0.5 + 0.42), -0.1);
        screenRig.add(namePlateBack);

        // 註冊點擊互動資訊
        const pickMeta = { pickType: 'exhibit', exhibitId: ex.id };
        posterMesh.userData = pickMeta;
        backPosterMesh.userData = pickMeta;
        backMesh.userData = pickMeta;
        namePlate.userData = pickMeta;
        namePlateBack.userData = pickMeta;
        topBadge.userData = pickMeta;
        topBadgeBack.userData = pickMeta;
        this.interactivePickables.push(
          posterMesh,
          backPosterMesh,
          backMesh,
          namePlate,
          namePlateBack,
          topBadge,
          topBadgeBack
        );

        const entry = {
          exhibit: ex,
          isInner,
          angle,
          radius,
          stationGroup,
          screenRig,
          baseHoverY,
          phase: idx * 0.55,
          posterMat,
          texture: tex,
          ringMat,
          coneMat,
          frameGlowMat,
          screenH,
          isSelected: false
        };
        this.stationEntries.push(entry);
      });
    }

    createStationTopBadge(ex) {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 96;
      const ctx = canvas.getContext('2d');

      ctx.fillStyle = 'rgba(8, 22, 44, 0.86)';
      this.roundRect(ctx, 8, 8, 496, 80, 18);
      ctx.fill();

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.78)';
      ctx.lineWidth = 3;
      this.roundRect(ctx, 8, 8, 496, 80, 18);
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#7dd3fc';
      ctx.font = '700 32px "Noto Sans TC", monospace';
      ctx.fillText(`${ex.year}年度・${ex.classCode} 班・座號 ${ex.seatNo}`, 256, 60);

      const tex = new THREE.CanvasTexture(canvas);
      tex.encoding = THREE.sRGBEncoding;
      tex.anisotropy = this.maxAnisotropy;
      return tex;
    }

    createStationNamePlate(ex) {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 128;
      const ctx = canvas.getContext('2d');

      ctx.fillStyle = 'rgba(9, 19, 38, 0.92)';
      this.roundRect(ctx, 10, 10, 492, 108, 22);
      ctx.fill();

      ctx.strokeStyle = 'rgba(45, 212, 191, 0.85)';
      ctx.lineWidth = 3.5;
      this.roundRect(ctx, 10, 10, 492, 108, 22);
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 50px "Noto Sans TC", sans-serif';
      ctx.fillText(ex.studentName, 256, 78);

      const tex = new THREE.CanvasTexture(canvas);
      tex.encoding = THREE.sRGBEncoding;
      tex.anisotropy = this.maxAnisotropy;
      return tex;
    }

    /**
     * 高亮選中的展台，並在 HTTP 環境下自動無損升級至 1575x2100 原始 PNG 貼圖
     */
    selectExhibit(exhibitId) {
      const entry = this.stationEntries[exhibitId];
      if (!entry) return null;

      this.stationEntries.forEach((st) => {
        const active = st.exhibit.id === exhibitId;
        st.isSelected = active;
        const targetColor = active ? this.theme.accent : this.theme.primary;
        st.ringMat.color.setHex(targetColor);
        st.coneMat.color.setHex(targetColor);
        st.coneMat.opacity = active ? 0.26 : 0.12;
        st.frameGlowMat.color.setHex(targetColor);
      });

      this.updateCentralDisplay(entry.exhibit, entry.texture);

      // 若在 HTTP/HTTPS 伺服器環境下，自動非同步載入相片資料夾原始 1575x2100 高清 PNG
      if (window.location.protocol !== 'file:') {
        const key = entry.exhibit.filename;
        if (this.hiResCache.has(key)) {
          const hiTex = this.hiResCache.get(key);
          entry.posterMat.map = hiTex;
          entry.posterMat.needsUpdate = true;
          entry.texture = hiTex;
          this.updateCentralDisplay(entry.exhibit, hiTex);
        } else {
          const loader = new THREE.TextureLoader();
          loader.load(
            encodeURI(entry.exhibit.rawPath),
            (hiTex) => {
              hiTex.encoding = THREE.sRGBEncoding;
              hiTex.anisotropy = this.maxAnisotropy;
              this.hiResCache.set(key, hiTex);
              entry.posterMat.map = hiTex;
              entry.posterMat.needsUpdate = true;
              entry.texture = hiTex;
              if (entry.isSelected) {
                this.updateCentralDisplay(entry.exhibit, hiTex);
              }
            },
            undefined,
            () => {
              // 保留既有快取貼圖
            }
          );
        }
      }

      return entry;
    }

    /**
     * 計算飛往指定展台正面最佳觀賞點的鏡頭位置與視線目標
     */
    getStationViewPose(exhibitId) {
      const entry = this.stationEntries[exhibitId];
      if (!entry) return this.panoramaView;

      const worldPos = entry.stationGroup.position.clone();
      // 展台面向原點，依螢幕長寬比動態計算最佳觀賞距離，確保手機直向與桌面端皆不裁切邊框或遮擋 3D 名牌
      const toCenter = new THREE.Vector3(-worldPos.x, 0, -worldPos.z).normalize();
      const aspect = this.camera.aspect || 1;
      const portraitBoost = aspect < 1.0 ? Math.min(1.38, 1 + (1 - aspect) * 0.65) : 1.0;
      const dist = (entry.isInner ? 6.15 : 6.75) * portraitBoost;

      const camPos = new THREE.Vector3(
        worldPos.x + toCenter.x * dist,
        entry.baseHoverY - 0.12,
        worldPos.z + toCenter.z * dist
      );
      const target = new THREE.Vector3(worldPos.x, entry.baseHoverY - 0.12, worldPos.z);
      return { pos: camPos, target };
    }

    /**
     * 建立場景中能持續移動與運轉的科技物品（4 架全息無人機、3 台導覽機器人、2 座立體旋轉全息地球儀）
     */
    buildMovingDevices() {
      const bodyMat = new THREE.MeshStandardMaterial({
        color: 0x1e3557,
        roughness: 0.25,
        metalness: 0.85
      });
      const whiteArmorMat = new THREE.MeshStandardMaterial({
        color: 0xdbeafe,
        roughness: 0.22,
        metalness: 0.35
      });
      const glowCyan = this.createGlowMaterial(this.theme.primary, 0.92, false);
      const glowTeal = this.createGlowMaterial(this.theme.secondary, 0.88, false);
      const scanConeMat = this.createGlowMaterial(this.theme.secondary, 0.14, true);
      this.themeMaterials.primary.push(glowCyan);
      this.themeMaterials.secondary.push(glowTeal, scanConeMat);

      // 1. 4 架空中自主巡航全息無人機（Holo-Drones）
      const droneNames = ['天穹一號巡航機', '極光二號攝影機', '星軌三號導覽機', '光子四號監測機'];
      for (let i = 0; i < 4; i++) {
        const drone = new THREE.Group();

        const hull = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 14), whiteArmorMat);
        hull.scale.set(1.2, 0.55, 1.35);
        drone.add(hull);

        const bellyEye = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), glowCyan);
        bellyEye.position.set(0, -0.18, 0.22);
        drone.add(bellyEye);

        // 機腹掃描全息光錐
        const scanCone = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 1.35, 3.6, 20, 1, true),
          scanConeMat
        );
        scanCone.position.y = -1.95;
        drone.add(scanCone);

        const rotors = [];
        const offsets = [
          [-0.58, 0.08, -0.58],
          [0.58, 0.08, -0.58],
          [-0.58, 0.08, 0.58],
          [0.58, 0.08, 0.58]
        ];
        offsets.forEach(([ox, oy, oz]) => {
          const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.05, 0.07), bodyMat);
          arm.position.set(ox * 0.5, oy, oz * 0.5);
          arm.rotation.y = Math.atan2(oz, ox);
          drone.add(arm);

          const guard = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 6, 20), glowCyan);
          guard.rotation.x = Math.PI / 2;
          guard.position.set(ox, oy + 0.03, oz);
          drone.add(guard);

          const blade = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.015, 0.05), glowTeal);
          blade.position.set(ox, oy + 0.04, oz);
          drone.add(blade);
          rotors.push(blade);
        });

        hull.userData = {
          pickType: 'drone',
          droneIndex: i,
          name: droneNames[i]
        };
        this.interactivePickables.push(hull);

        this.scene.add(drone);
        this.drones.push({
          group: drone,
          rotors,
          orbitRadius: 17.5 + (i % 2) * 5.2,
          baseHeight: 8.4 + i * 0.85,
          speed: 0.16 + i * 0.025,
          phase: (i / 4) * Math.PI * 2,
          name: droneNames[i]
        });
      }

      // 2. 3 台地面智慧導覽機器人（Autonomous Service Robo-Guides）
      const botProfiles = [
        {
          name: '導覽機器人 A-01',
          msg: '歡迎蒞臨 114 年度視覺化資訊統整成果展！本館共展出 10 個班級、31 件學生原創資訊圖表，點擊任一懸浮螢幕即可飛近欣賞喔！'
        },
        {
          name: '數據機器人 B-02',
          msg: '即時統計播報：本次參展作品以 211 班（10 件）與 202 班（9 件）最為踴躍，主題涵蓋勞動權益、生態保育、SDGs 永續發展等多元議題！'
        },
        {
          name: '環境機器人 C-03',
          msg: '全息投影矩陣運作率 99.8%！您可以使用滑鼠滾輪或手機雙指自由縮放視角，也能開啟右上角「自動巡展」搭配背景輕音樂輕鬆看展。'
        }
      ];

      botProfiles.forEach((profile, idx) => {
        const bot = new THREE.Group();

        // 懸浮底座與滑行光環
        const chassis = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.24, 24), bodyMat);
        chassis.position.y = 0.14;
        bot.add(chassis);

        const hoverRing = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.035, 8, 28), glowTeal);
        hoverRing.rotation.x = Math.PI / 2;
        hoverRing.position.y = 0.06;
        bot.add(hoverRing);

        // 圓潤科技機身
        const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.82, 24), whiteArmorMat);
        torso.position.y = 0.68;
        bot.add(torso);

        // 胸前迷你狀態顯示幕
        const chestScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.24), glowCyan);
        chestScreen.position.set(0, 0.74, 0.39);
        bot.add(chestScreen);

        // 頭部與雙眼發光護目鏡
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 16), whiteArmorMat);
        head.position.y = 1.28;
        bot.add(head);

        const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.13, 0.22), bodyMat);
        visor.position.set(0, 1.29, 0.18);
        bot.add(visor);

        const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), glowTeal);
        leftEye.position.set(-0.1, 1.29, 0.3);
        bot.add(leftEye);

        const rightEye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), glowTeal);
        rightEye.position.set(0.1, 1.29, 0.3);
        bot.add(rightEye);

        // 頭頂旋轉光達天線
        const radarSpinner = new THREE.Group();
        radarSpinner.position.y = 1.62;
        const antenna = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.08), glowCyan);
        radarSpinner.add(antenna);
        bot.add(radarSpinner);

        // 透明點擊碰撞體，讓手指與滑鼠更容易點到機器人
        const hitMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.62, 0.62, 1.8, 12),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        hitMesh.position.y = 0.9;
        hitMesh.userData = {
          pickType: 'robot',
          robotIndex: idx
        };
        bot.add(hitMesh);
        this.interactivePickables.push(hitMesh);

        this.scene.add(bot);
        this.robots.push({
          group: bot,
          radarSpinner,
          angle: (idx / 3) * Math.PI * 2 + 0.4,
          radius: 20.4,
          speed: 0.11,
          pausedUntil: 0,
          ...profile
        });
      });

      // 3. 東西兩側全息旋轉地球與永續數據衛星台（X = ±10.2, Z = 0）
      const globePositions = [
        {
          x: -9.8,
          z: 0,
          title: '全球永續議題全息儀',
          msg: '此全息地球儀即時映射學生資訊圖表所探討的全球與台灣議題，包含國際工時比較、海洋與陸域生態保育、健康與社會平權！'
        },
        {
          x: 9.8,
          z: 0,
          title: '視覺化數據拓樸核心',
          msg: '資料視覺化能將複雜的統計表格轉化為直覺的折線圖、長條圖與比例圖。點擊任一展台再按「高清檢視」可放大細讀每張圖表！'
        }
      ];

      globePositions.forEach((gp, idx) => {
        const gGroup = new THREE.Group();
        gGroup.position.set(gp.x, 0, gp.z);

        const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.25, 0.9, 20), bodyMat);
        pedestal.position.y = 0.45;
        gGroup.add(pedestal);

        const pedRing = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.04, 8, 32), glowCyan);
        pedRing.rotation.x = Math.PI / 2;
        pedRing.position.y = 0.91;
        gGroup.add(pedRing);

        const wireGlobe = new THREE.Mesh(
          new THREE.IcosahedronGeometry(1.18, 2),
          new THREE.MeshBasicMaterial({
            color: idx === 0 ? this.theme.secondary : this.theme.primary,
            wireframe: true,
            transparent: true,
            opacity: 0.62
          })
        );
        wireGlobe.position.y = 2.45;
        gGroup.add(wireGlobe);

        const innerCore = new THREE.Mesh(
          new THREE.SphereGeometry(0.45, 16, 16),
          idx === 0 ? glowTeal : glowCyan
        );
        innerCore.position.y = 2.45;
        gGroup.add(innerCore);

        const orbitRing = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.03, 8, 48), glowTeal);
        orbitRing.position.y = 2.45;
        orbitRing.rotation.x = Math.PI * 0.35;
        gGroup.add(orbitRing);

        const hitSphere = new THREE.Mesh(
          new THREE.SphereGeometry(1.7, 12, 12),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        hitSphere.position.y = 2.4;
        hitSphere.userData = {
          pickType: 'globe',
          globeIndex: idx
        };
        gGroup.add(hitSphere);
        this.interactivePickables.push(hitSphere);

        this.scene.add(gGroup);
        this.holoGlobes.push({
          group: gGroup,
          wireGlobe,
          orbitRing,
          boost: 0,
          ...gp
        });
      });
    }

    /**
     * 建立展館空間懸浮光子微粒場
     */
    buildStarParticles() {
      const count = 1100;
      const positions = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        const r = 4 + Math.random() * 44;
        const theta = Math.random() * Math.PI * 2;
        positions[i * 3] = Math.cos(theta) * r;
        positions[i * 3 + 1] = 0.6 + Math.random() * 24;
        positions[i * 3 + 2] = Math.sin(theta) * r;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      this.particleMat = new THREE.PointsMaterial({
        color: this.theme.primary,
        size: 0.16,
        transparent: true,
        opacity: 0.68,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      this.particles = new THREE.Points(geo, this.particleMat);
      this.scene.add(this.particles);
    }

    /**
     * 切換展館燈光與全息材質色彩主題
     */
    cycleTheme() {
      this.themeIndex = (this.themeIndex + 1) % THEMES.length;
      this.theme = THEMES[this.themeIndex];

      this.scene.background.setHex(this.theme.fog);
      this.scene.fog.color.setHex(this.theme.fog);
      this.ambientLight.color.setHex(this.theme.ambient);
      this.particleMat.color.setHex(this.theme.primary);

      this.themeMaterials.primary.forEach((m) => m.color.setHex(this.theme.primary));
      this.themeMaterials.secondary.forEach((m) => m.color.setHex(this.theme.secondary));
      this.themeMaterials.lights.forEach((l, idx) => {
        l.color.setHex(idx % 2 === 0 ? this.theme.primary : this.theme.secondary);
      });

      this.stationEntries.forEach((st) => {
        const c = st.isSelected ? this.theme.accent : this.theme.primary;
        st.ringMat.color.setHex(c);
        st.coneMat.color.setHex(c);
        st.frameGlowMat.color.setHex(c);
      });

      document.documentElement.style.setProperty('--accent-cyan', this.theme.cssPrimary);
      document.documentElement.style.setProperty('--accent-teal', this.theme.cssSecondary);

      return this.theme;
    }

    /**
     * 每幀動畫更新（全息懸浮螢幕呼吸浮動、中央陀螺儀、無人機飛行、導覽機器人巡邏、全息地球自轉）
     */
    update(elapsed, delta) {
      // 1. 中央反重力陀螺儀與主幕微幅懸浮
      this.gyroRings.forEach((g) => {
        g.mesh.rotation.x += g.speedX * delta;
        g.mesh.rotation.y += g.speedY * delta;
        g.mesh.rotation.z += g.speedZ * delta;
      });
      if (this.centralFloatGroup) {
        this.centralFloatGroup.position.y = 6.2 + Math.sin(elapsed * 1.4) * 0.14;
        this.centralFloatGroup.rotation.y = Math.sin(elapsed * 0.28) * 0.18;
      }

      // 2. 31 座懸浮展台反重力微浮動
      for (let i = 0; i < this.stationEntries.length; i++) {
        const st = this.stationEntries[i];
        st.screenRig.position.y = st.baseHoverY + Math.sin(elapsed * 1.65 + st.phase) * 0.09;
      }

      // 3. 4 架巡航全息無人機立體軌道飛行與旋翼高速轉動
      this.drones.forEach((d, idx) => {
        const t = elapsed * d.speed + d.phase;
        const r = d.orbitRadius + Math.sin(t * 2.0) * 2.4;
        const x = Math.cos(t) * r;
        const z = Math.sin(t) * r;
        const y = d.baseHeight + Math.sin(elapsed * 1.5 + idx) * 0.65;

        const nextT = t + 0.03;
        const nr = d.orbitRadius + Math.sin(nextT * 2.0) * 2.4;
        d.group.position.set(x, y, z);
        d.group.lookAt(Math.cos(nextT) * nr, y, Math.sin(nextT) * nr);

        d.rotors.forEach((blade) => {
          blade.rotation.y += delta * 26;
        });
      });

      // 4. 3 台地面導覽機器人巡邏與雷達旋轉
      this.robots.forEach((bot) => {
        bot.radarSpinner.rotation.y += delta * 4.2;
        if (elapsed > bot.pausedUntil) {
          bot.angle += bot.speed * delta;
          const x = Math.cos(bot.angle) * bot.radius;
          const z = Math.sin(bot.angle) * bot.radius;
          const nextA = bot.angle + 0.05;
          bot.group.position.set(x, 0, z);
          bot.group.lookAt(
            Math.cos(nextA) * bot.radius,
            0,
            Math.sin(nextA) * bot.radius
          );
        }
      });

      // 5. 全息地球儀與衛星軌道自轉
      this.holoGlobes.forEach((g) => {
        const extra = g.boost > 0 ? g.boost : 0;
        if (g.boost > 0) g.boost = Math.max(0, g.boost - delta * 2.5);
        g.wireGlobe.rotation.y += delta * (0.45 + extra);
        g.orbitRing.rotation.z += delta * (0.7 + extra * 1.2);
      });

      // 6. 星塵微粒緩慢漂移
      if (this.particles) {
        this.particles.rotation.y = elapsed * 0.015;
      }

      this.controls.update();
    }

    roundRect(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }
  }

  window.HallWorld = HallWorld;
})();
