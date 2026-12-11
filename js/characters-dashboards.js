/**
 * 未來科技全息展覽館 - 看展學生互動角色與 3D 即時動態數據儀表板系統
 */
(function () {
  const STUDENT_OUTFITS = [
    { jacket: 0x2563eb, shirt: 0xe2e8f0, pants: 0x1e293b, hair: 0x18181b, skin: 0xf6d5b8 },
    { jacket: 0x0d9488, shirt: 0xf8fafc, pants: 0x334155, hair: 0x29201b, skin: 0xf5cfa8 },
    { jacket: 0x7c3aed, shirt: 0xf1f5f9, pants: 0x1f2937, hair: 0x1c1917, skin: 0xf8d9be },
    { jacket: 0xe11d48, shirt: 0xffffff, pants: 0x1e293b, hair: 0x31231e, skin: 0xf6d2b2 },
    { jacket: 0x0284c7, shirt: 0xf8fafc, pants: 0x0f172a, hair: 0x171717, skin: 0xf3cca4 },
    { jacket: 0xd97706, shirt: 0xfef3c7, pants: 0x1e293b, hair: 0x271d18, skin: 0xf7d6b5 }
  ];

  const VISITOR_NAMES = [
    '看展同學 林宥辰',
    '看展同學 陳語彤',
    '看展同學 張哲瑋',
    '看展同學 許庭瑜',
    '看展同學 郭品妍',
    '看展同學 周宇翔',
    '看展同學 葉芷晴',
    '看展同學 吳承翰',
    '看展同學 謝采潔',
    '看展同學 蘇柏叡',
    '漫步同學 劉品希',
    '漫步同學 鄭宥廷',
    '漫步同學 黃詩雅',
    '漫步同學 蕭宇恩'
  ];

  const COMMENT_TEMPLATES = [
    (ex) => `我正在欣賞 ${ex.classCode} 班（座號 ${ex.seatNo}）${ex.studentName} 同學的作品！用全息懸浮螢幕看資訊圖表，配色跟圖表層次超清楚！`,
    (ex) => `你看這張 ${ex.year} 年度 ${ex.studentName} 同學做的統計視覺化，把原本複雜的數據整理成一眼就懂的圖表，設計得很用心耶！`,
    (ex) => `站在全息投影展台前看 ${ex.classCode} 班 ${ex.studentName} 的成果海報超有未來感！按底下的「高清檢視」還能放大看每個數據細節喔。`,
    (ex) => `這區是 ${ex.classCode} 班的展位，目前這幅是 ${ex.seatNo} 號 ${ex.studentName} 同學的資訊圖表，我覺得版面視覺動線安排得很棒！`,
    (ex) => `我剛剛一路逛過來，發現大家結合 SDGs 永續與社會議題做的視覺化圖表都好有創意，尤其是 ${ex.studentName} 同學這一幅！`
  ];

  class CharactersAndDashboards {
    constructor(world, exhibits) {
      this.world = world;
      this.scene = world.scene;
      this.exhibits = exhibits || [];

      this.students = [];
      this.dashboards = [];
      this.lastDashDraw = 0;
      this.currentFocusedExhibit = this.exhibits[0] || null;

      this.computeClassStats();
      this.buildStudents();
      this.buildDashboards();
    }

    computeClassStats() {
      const map = new Map();
      this.exhibits.forEach((ex) => {
        map.set(ex.classCode, (map.get(ex.classCode) || 0) + 1);
      });
      this.classStats = Array.from(map.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([code, count]) => ({ code, count }));
    }

    /**
     * 建立單一具關節（頭部、左右臂樞紐、左右腿樞紐、可選全息平板與 AR 眼鏡）的 3D 看展學生模型
     */
    createStudentRig(styleIdx, hasTablet, hasVisor) {
      const palette = STUDENT_OUTFITS[styleIdx % STUDENT_OUTFITS.length];
      const root = new THREE.Group();

      const skinMat = new THREE.MeshStandardMaterial({ color: palette.skin, roughness: 0.6 });
      const hairMat = new THREE.MeshStandardMaterial({ color: palette.hair, roughness: 0.75 });
      const jacketMat = new THREE.MeshStandardMaterial({
        color: palette.jacket,
        roughness: 0.42,
        metalness: 0.18
      });
      const pantsMat = new THREE.MeshStandardMaterial({ color: palette.pants, roughness: 0.65 });
      const shoeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 });
      const holoMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.85
      });

      // 腳下柔和全息站立光圈
      const footRing = new THREE.Mesh(
        new THREE.RingGeometry(0.28, 0.34, 24),
        new THREE.MeshBasicMaterial({
          color: 0x2dd4bf,
          transparent: true,
          opacity: 0.36,
          side: THREE.DoubleSide
        })
      );
      footRing.rotation.x = -Math.PI / 2;
      footRing.position.y = 0.02;
      root.add(footRing);

      // 左右腿樞紐（髖關節位於 y = 0.76）
      const leftLegPivot = new THREE.Group();
      leftLegPivot.position.set(-0.11, 0.76, 0);
      const leftLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.7, 12), pantsMat);
      leftLeg.position.y = -0.35;
      leftLegPivot.add(leftLeg);
      const leftShoe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.24), shoeMat);
      leftShoe.position.set(0, -0.71, 0.04);
      leftLegPivot.add(leftShoe);
      root.add(leftLegPivot);

      const rightLegPivot = new THREE.Group();
      rightLegPivot.position.set(0.11, 0.76, 0);
      const rightLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.7, 12), pantsMat);
      rightLeg.position.y = -0.35;
      rightLegPivot.add(rightLeg);
      const rightShoe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.24), shoeMat);
      rightShoe.position.set(0, -0.71, 0.04);
      rightLegPivot.add(rightShoe);
      root.add(rightLegPivot);

      // 軀幹外套與胸前科技識別條
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.62, 16), jacketMat);
      torso.position.y = 1.08;
      root.add(torso);

      const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.07), holoMat);
      badge.position.set(0.08, 1.2, 0.195);
      root.add(badge);

      // 輕巧科技背包
      const pack = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 0.34, 0.12),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.5 })
      );
      pack.position.set(0, 1.1, -0.2);
      root.add(pack);

      // 頭部樞紐（頸部 y = 1.44）
      const headPivot = new THREE.Group();
      headPivot.position.y = 1.44;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.165, 18, 16), skinMat);
      head.position.y = 0.14;
      headPivot.add(head);

      // 髮型半罩
      const hairCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.176, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
        hairMat
      );
      hairCap.position.y = 0.155;
      hairCap.rotation.x = -0.18;
      headPivot.add(hairCap);

      // 雙眼或未來 AR 全息導覽眼鏡
      if (hasVisor) {
        const arGlass = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.065, 0.08), holoMat);
        arGlass.position.set(0, 0.15, 0.145);
        headPivot.add(arGlass);
      } else {
        const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111827 });
        const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), eyeMat);
        eyeL.position.set(-0.055, 0.15, 0.152);
        const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), eyeMat);
        eyeR.position.set(0.055, 0.15, 0.152);
        headPivot.add(eyeL, eyeR);
      }
      root.add(headPivot);

      // 左右手臂樞紐（肩關節位於 y = 1.34）
      const leftArmPivot = new THREE.Group();
      leftArmPivot.position.set(-0.24, 1.34, 0);
      const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.52, 10), jacketMat);
      leftArm.position.y = -0.24;
      leftArmPivot.add(leftArm);
      const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 10), skinMat);
      leftHand.position.y = -0.52;
      leftArmPivot.add(leftHand);

      // 部分看展學生左手持發光全息平板做筆記
      if (hasTablet) {
        const tablet = new THREE.Mesh(
          new THREE.BoxGeometry(0.22, 0.02, 0.28),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.78 })
        );
        tablet.position.set(0.08, -0.52, 0.12);
        leftArmPivot.add(tablet);
      }
      root.add(leftArmPivot);

      const rightArmPivot = new THREE.Group();
      rightArmPivot.position.set(0.24, 1.34, 0);
      const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.52, 10), jacketMat);
      rightArm.position.y = -0.24;
      rightArmPivot.add(rightArm);
      const rightHand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 10), skinMat);
      rightHand.position.y = -0.52;
      rightArmPivot.add(rightHand);
      root.add(rightArmPivot);

      // 頭頂微小互動提示菱形晶體
      const marker = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.075, 0),
        new THREE.MeshBasicMaterial({ color: 0x2dd4bf })
      );
      marker.position.y = 1.92;
      root.add(marker);

      return {
        root,
        headPivot,
        leftArmPivot,
        rightArmPivot,
        leftLegPivot,
        rightLegPivot,
        marker
      };
    }

    /**
     * 建立 14 位看展學生（10 位在各展台前駐足欣賞討論 + 4 位沿著展道漫步看展）
     */
    buildStudents() {
      const stations = this.world.stationEntries;
      if (!stations.length) return;

      // 挑選 10 座分佈均勻的代表展台安排駐足看展學生
      const chosenStationIndices = [0, 2, 5, 8, 11, 14, 18, 21, 25, 29].filter(
        (i) => i < stations.length
      );

      chosenStationIndices.forEach((stIdx, i) => {
        const st = stations[stIdx];
        const rig = this.createStudentRig(i, i % 2 === 0, i % 3 === 0);

        // 站在展台正前方約 2.5m 處並微偏左或右，避免擋住正面鏡頭特寫
        const stPos = st.stationGroup.position.clone();
        const toCenter = new THREE.Vector3(-stPos.x, 0, -stPos.z).normalize();
        const sideVec = new THREE.Vector3(-toCenter.z, 0, toCenter.x);
        const sideOffset = (i % 2 === 0 ? 1 : -1) * 0.85;
        const standDist = 2.45;

        const pos = new THREE.Vector3(
          stPos.x + toCenter.x * standDist + sideVec.x * sideOffset,
          0,
          stPos.z + toCenter.z * standDist + sideVec.z * sideOffset
        );
        rig.root.position.copy(pos);
        rig.root.lookAt(stPos.x, 0, stPos.z);

        // 若持有平板則微抬左手
        if (i % 2 === 0) {
          rig.leftArmPivot.rotation.x = -0.68;
        }

        const hitBox = new THREE.Mesh(
          new THREE.CylinderGeometry(0.45, 0.45, 1.95, 10),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        hitBox.position.y = 0.98;
        hitBox.userData = {
          pickType: 'student',
          studentIndex: this.students.length
        };
        rig.root.add(hitBox);
        this.world.interactivePickables.push(hitBox);

        this.scene.add(rig.root);

        const defaultYaw = rig.root.rotation.y;
        this.students.push({
          ...rig,
          mode: 'watching',
          name: VISITOR_NAMES[i],
          stationIndex: stIdx,
          defaultYaw,
          greetUntil: 0,
          phase: i * 1.1
        });
      });

      // 建立 4 位沿著內外環走道漫步看展的學生
      for (let w = 0; w < 4; w++) {
        const idx = 10 + w;
        const rig = this.createStudentRig(idx, w % 2 === 1, w % 2 === 0);
        const walkRadius = w % 2 === 0 ? 18.6 : 22.1;
        const startAngle = (w / 4) * Math.PI * 2 + 0.8;

        const hitBox = new THREE.Mesh(
          new THREE.CylinderGeometry(0.48, 0.48, 1.95, 10),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        hitBox.position.y = 0.98;
        hitBox.userData = {
          pickType: 'student',
          studentIndex: this.students.length
        };
        rig.root.add(hitBox);
        this.world.interactivePickables.push(hitBox);

        this.scene.add(rig.root);
        this.students.push({
          ...rig,
          mode: 'walking',
          name: VISITOR_NAMES[idx],
          walkRadius,
          walkAngle: startAngle,
          walkDir: w % 2 === 0 ? 1 : -1,
          walkSpeed: 0.075 + w * 0.01,
          greetUntil: 0,
          phase: w * 1.7
        });
      }
    }

    /**
     * 當使用者點擊某位看展學生時，觸發轉向鏡頭揮手互動並回傳對話內容
     */
    interactWithStudent(studentIndex, cameraPos, elapsed) {
      const stu = this.students[studentIndex];
      if (!stu) return null;

      stu.greetUntil = elapsed + 5.0;
      // 讓學生面向使用者鏡頭水平位置
      const lookTarget = new THREE.Vector3(cameraPos.x, stu.root.position.y, cameraPos.z);
      stu.root.lookAt(lookTarget);

      // 找出離該學生最近的展台作品，組合成真實有意義的對話
      let targetExhibit = this.exhibits[0];
      if (typeof stu.stationIndex === 'number' && this.world.stationEntries[stu.stationIndex]) {
        targetExhibit = this.world.stationEntries[stu.stationIndex].exhibit;
      } else {
        let minDist = Infinity;
        this.world.stationEntries.forEach((st) => {
          const d = st.stationGroup.position.distanceToSquared(stu.root.position);
          if (d < minDist) {
            minDist = d;
            targetExhibit = st.exhibit;
          }
        });
      }

      const tpl = COMMENT_TEMPLATES[(studentIndex + targetExhibit.id) % COMMENT_TEMPLATES.length];
      return {
        role: stu.mode === 'walking' ? '漫步看展學生' : '駐足賞析學生',
        name: stu.name,
        message: tpl(targetExhibit),
        worldAnchor: stu.root.position.clone().add(new THREE.Vector3(0, 2.1, 0))
      };
    }

    /**
     * 建立 4 座大型立體 3D 即時動態數據儀表板與顯示器
     */
    buildDashboards() {
      const dashConfigs = [
        {
          pos: [-13.5, 0, -13.5],
          title: '參展班級作品分佈統計儀',
          type: 'classChart',
          desc: '即時統計 114 年度各班級參展資訊圖表數量（共 10 個班級、31 件作品），長條圖隨時動態掃描更新。'
        },
        {
          pos: [13.5, 0, -13.5],
          title: '反重力與全息光子流明監控台',
          type: 'waveTelemetry',
          desc: '即時監測展館中央反重力陀螺儀轉速、雙通道全息光波相位與 31 座懸浮螢幕的能量穩定度。'
        },
        {
          pos: [-13.5, 0, 13.5],
          title: '展館空間雷達與巡航追蹤面板',
          type: 'spatialRadar',
          desc: '即時追蹤展館上空 4 架自主巡航全息無人機與地面 3 台智慧導覽機器人的真實空間座標。'
        },
        {
          pos: [13.5, 0, 13.5],
          title: '當前主投影展品即時資訊看板',
          type: 'activeExhibit',
          desc: '同步連動中央全息主幕，即時顯示當前聚焦作品的年度、班級、座號、姓名與視覺化結構指標。'
        }
      ];

      const kioskMat = new THREE.MeshStandardMaterial({
        color: 0x10213a,
        roughness: 0.28,
        metalness: 0.85
      });
      const neonMat = this.world.createGlowMaterial(this.world.theme.secondary, 0.9, false);
      this.world.themeMaterials.secondary.push(neonMat);

      dashConfigs.forEach((cfg, idx) => {
        const group = new THREE.Group();
        group.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
        // 面向環形主步道交匯點
        group.lookAt(cfg.pos[0] * 1.45, 0, cfg.pos[2] * 1.45);

        // 立體科技控制台底座與斜置副操作盤
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.1, 0.26, 16), kioskMat);
        base.position.y = 0.13;
        group.add(base);

        const stand = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.9, 0.35), kioskMat);
        stand.position.y = 1.05;
        group.add(stand);

        // 斜面觸控副儀表台
        const subDesk = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.1, 0.65), kioskMat);
        subDesk.position.set(0, 1.12, 0.45);
        subDesk.rotation.x = 0.42;
        group.add(subDesk);

        const subScreen = new THREE.Mesh(
          new THREE.PlaneGeometry(1.28, 0.48),
          this.world.createGlowMaterial(this.world.theme.primary, 0.35, true)
        );
        subScreen.position.set(0, 1.18, 0.47);
        subScreen.rotation.x = -Math.PI / 2 + 0.42;
        group.add(subScreen);

        // 主顯示器外框與動態 Canvas 螢幕
        const screenBacking = new THREE.Mesh(new THREE.BoxGeometry(3.35, 2.08, 0.12), kioskMat);
        screenBacking.position.set(0, 2.55, 0);
        group.add(screenBacking);

        const borderStrip = new THREE.Mesh(new THREE.BoxGeometry(3.43, 0.06, 0.15), neonMat);
        borderStrip.position.set(0, 3.61, 0);
        group.add(borderStrip);

        const canvas = document.createElement('canvas');
        canvas.width = 768;
        canvas.height = 480;
        const tex = new THREE.CanvasTexture(canvas);
        tex.encoding = THREE.sRGBEncoding;
        tex.anisotropy = this.world.maxAnisotropy;

        const screenMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(3.2, 2.0),
          new THREE.MeshBasicMaterial({ map: tex })
        );
        screenMesh.position.set(0, 2.55, 0.07);
        screenMesh.userData = {
          pickType: 'dashboard',
          dashboardIndex: idx
        };
        group.add(screenMesh);
        this.world.interactivePickables.push(screenMesh);

        // 背面也加上同步螢幕，兩側走道都能觀看
        const backScreen = new THREE.Mesh(
          new THREE.PlaneGeometry(3.2, 2.0),
          new THREE.MeshBasicMaterial({ map: tex })
        );
        backScreen.rotation.y = Math.PI;
        backScreen.position.set(0, 2.55, -0.07);
        backScreen.userData = {
          pickType: 'dashboard',
          dashboardIndex: idx
        };
        group.add(backScreen);
        this.world.interactivePickables.push(backScreen);

        this.scene.add(group);
        this.dashboards.push({
          ...cfg,
          group,
          canvas,
          ctx: canvas.getContext('2d'),
          tex
        });
      });

      this.redrawDashboards(0);
    }

    setFocusedExhibit(exhibit) {
      this.currentFocusedExhibit = exhibit;
      this.redrawDashboards(performance.now() * 0.001);
    }

    /**
     * 即時重繪 4 座 3D 動態數據儀表板畫面
     */
    redrawDashboards(elapsed) {
      this.dashboards.forEach((d) => {
        const ctx = d.ctx;
        const w = d.canvas.width;
        const h = d.canvas.height;

        // 科技深海面板底色
        ctx.fillStyle = '#071326';
        ctx.fillRect(0, 0, w, h);

        // 網格背景
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
        ctx.lineWidth = 1;
        for (let x = 0; x < w; x += 32) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
          ctx.stroke();
        }
        for (let y = 0; y < h; y += 32) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }

        // 外框與標題列
        ctx.strokeStyle = 'rgba(45, 212, 191, 0.7)';
        ctx.lineWidth = 4;
        ctx.strokeRect(8, 8, w - 16, h - 16);

        ctx.fillStyle = 'rgba(14, 116, 174, 0.28)';
        ctx.fillRect(10, 10, w - 20, 58);

        ctx.fillStyle = '#eef6ff';
        ctx.font = '700 26px "Noto Sans TC", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(d.title, 28, 48);

        ctx.fillStyle = '#5eead4';
        ctx.font = '600 18px "JetBrains Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillText('LIVE TELEMETRY', w - 28, 46);

        if (d.type === 'classChart') {
          this.drawClassBarChart(ctx, w, h, elapsed);
        } else if (d.type === 'waveTelemetry') {
          this.drawWaveTelemetry(ctx, w, h, elapsed);
        } else if (d.type === 'spatialRadar') {
          this.drawSpatialRadar(ctx, w, h, elapsed);
        } else if (d.type === 'activeExhibit') {
          this.drawActiveExhibitBoard(ctx, w, h, elapsed);
        }

        d.tex.needsUpdate = true;
      });
    }

    drawClassBarChart(ctx, w, h, elapsed) {
      const stats = this.classStats;
      if (!stats.length) return;
      const maxVal = Math.max(...stats.map((s) => s.count), 1);
      const chartLeft = 56;
      const chartBottom = h - 64;
      const chartH = 290;
      const colW = (w - 110) / stats.length;
      const highlightIdx = Math.floor(elapsed * 1.6) % stats.length;

      stats.forEach((st, i) => {
        const x = chartLeft + i * colW + 10;
        const barW = colW - 20;
        const barH = (st.count / maxVal) * chartH;
        const y = chartBottom - barH;

        ctx.fillStyle = i === highlightIdx ? '#fbbf24' : '#38bdf8';
        ctx.fillRect(x, y, barW, barH);

        ctx.fillStyle = '#ffffff';
        ctx.font = '700 20px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(String(st.count), x + barW / 2, y - 10);

        ctx.fillStyle = '#93c5fd';
        ctx.font = '600 18px "JetBrains Mono", monospace';
        ctx.fillText(`${st.code}班`, x + barW / 2, chartBottom + 28);
      });
    }

    drawWaveTelemetry(ctx, w, h, elapsed) {
      // 左側雙通道正弦波光譜
      const boxX = 36;
      const boxY = 96;
      const boxW = 450;
      const boxH = 230;

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(boxX, boxY, boxW, boxH);

      const drawWave = (color, freq, amp, phaseSpeed) => {
        ctx.beginPath();
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        for (let px = 0; px <= boxW; px += 6) {
          const wy =
            boxY +
            boxH / 2 +
            Math.sin(px * freq + elapsed * phaseSpeed) * amp * Math.cos(elapsed * 0.7 + px * 0.005);
          if (px === 0) ctx.moveTo(boxX + px, wy);
          else ctx.lineTo(boxX + px, wy);
        }
        ctx.stroke();
      };
      drawWave('#38bdf8', 0.025, 68, 3.4);
      drawWave('#2dd4bf', 0.04, 45, -2.6);

      // 右側圓形穩定度儀表
      const cx = 615;
      const cy = 212;
      const r = 84;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(148, 184, 235, 0.2)';
      ctx.lineWidth = 14;
      ctx.stroke();

      const pct = 0.96 + Math.sin(elapsed * 1.3) * 0.025;
      ctx.beginPath();
      ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
      ctx.strokeStyle = '#2dd4bf';
      ctx.lineWidth = 14;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.font = '700 32px "JetBrains Mono", monospace';
      ctx.fillText(`${(pct * 100).toFixed(1)}%`, cx, cy + 8);
      ctx.fillStyle = '#93c5fd';
      ctx.font = '500 17px "Noto Sans TC", sans-serif';
      ctx.fillText('反重力場穩定率', cx, cy + 38);

      // 底部數據列
      ctx.textAlign = 'left';
      ctx.fillStyle = '#bae6fd';
      ctx.font = '600 20px "Noto Sans TC", monospace';
      const flux = (1240 + Math.sin(elapsed * 2.2) * 38).toFixed(0);
      ctx.fillText(`全息光通量：${flux} lm/m²   ｜   運行展台：31 / 31 座正常`, 36, h - 48);
    }

    drawSpatialRadar(ctx, w, h, elapsed) {
      const cx = 240;
      const cy = 268;
      const maxR = 165;

      [0.35, 0.68, 1.0].forEach((scale) => {
        ctx.beginPath();
        ctx.arc(cx, cy, maxR * scale, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(45, 212, 191, 0.32)';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      });

      // 旋轉雷達掃描線
      const sweep = elapsed * 1.8;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, maxR, sweep - 0.45, sweep);
      ctx.closePath();
      ctx.fillStyle = 'rgba(45, 212, 191, 0.22)';
      ctx.fill();

      // 繪製真實無人機與機器人位置點
      const scaleFactor = maxR / 32;
      this.world.drones.forEach((dr) => {
        const dx = cx + dr.group.position.x * scaleFactor;
        const dy = cy + dr.group.position.z * scaleFactor;
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(dx, dy, 6, 0, Math.PI * 2);
        ctx.fill();
      });
      this.world.robots.forEach((rb) => {
        const rx = cx + rb.group.position.x * scaleFactor;
        const ry = cy + rb.group.position.z * scaleFactor;
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(rx, ry, 6, 0, Math.PI * 2);
        ctx.fill();
      });

      // 右側狀態清單
      ctx.textAlign = 'left';
      ctx.fillStyle = '#eef6ff';
      ctx.font = '700 23px "Noto Sans TC", sans-serif';
      ctx.fillText('場內動態單位即時監控', 455, 130);

      const lines = [
        { c: '#38bdf8', t: '空中巡航無人機：4 架運作中' },
        { c: '#fbbf24', t: '地面智慧機器人：3 台巡邏中' },
        { c: '#2dd4bf', t: `在場看展學生：${this.students.length} 位互動中` },
        { c: '#c084fc', t: '全息地球衛星儀：2 座自轉中' }
      ];
      lines.forEach((ln, idx) => {
        const ly = 185 + idx * 54;
        ctx.fillStyle = ln.c;
        ctx.beginPath();
        ctx.arc(468, ly - 7, 7, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#dbeafe';
        ctx.font = '500 21px "Noto Sans TC", sans-serif';
        ctx.fillText(ln.t, 488, ly);
      });
    }

    drawActiveExhibitBoard(ctx, w, h, elapsed) {
      const ex = this.currentFocusedExhibit || this.exhibits[0];
      if (!ex) return;

      ctx.textAlign = 'left';
      ctx.fillStyle = '#7dd3fc';
      ctx.font = '600 23px "Noto Sans TC", monospace';
      ctx.fillText(`目前主舞台聚焦展品（編號 #${String(ex.id + 1).padStart(2, '0')} / 31）`, 42, 122);

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 56px "Noto Sans TC", sans-serif';
      ctx.fillText(ex.studentName, 42, 200);

      // 三枚資訊膠囊
      const chips = [
        { label: `年度：${ex.year} 年度`, bg: 'rgba(56, 189, 248, 0.22)', border: '#38bdf8' },
        { label: `班級：${ex.classCode} 班`, bg: 'rgba(45, 212, 191, 0.22)', border: '#2dd4bf' },
        { label: `座號：${ex.seatNo} 號`, bg: 'rgba(251, 191, 36, 0.22)', border: '#fbbf24' }
      ];
      chips.forEach((ch, idx) => {
        const cx = 42 + idx * 230;
        const cy = 236;
        ctx.fillStyle = ch.bg;
        ctx.fillRect(cx, cy, 210, 54);
        ctx.strokeStyle = ch.border;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(cx, cy, 210, 54);

        ctx.fillStyle = '#f8fafc';
        ctx.font = '700 22px "Noto Sans TC", sans-serif';
        ctx.fillText(ch.label, cx + 20, cy + 35);
      });

      // 動態掃描進度條
      const prog = ((Math.sin(elapsed * 1.5) + 1) * 0.5 * 0.2 + 0.8);
      ctx.fillStyle = '#93c5fd';
      ctx.font = '500 20px "Noto Sans TC", sans-serif';
      ctx.fillText('全息解析度：1575 × 2100 px (3:4 資訊圖表)', 42, 355);

      ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.fillRect(42, 378, w - 84, 22);
      ctx.fillStyle = '#2dd4bf';
      ctx.fillRect(42, 378, (w - 84) * prog, 22);
    }

    /**
     * 每幀更新看展學生肢體動畫與定期刷新 3D 動態儀表板
     */
    update(elapsed, delta) {
      for (let i = 0; i < this.students.length; i++) {
        const s = this.students[i];
        s.marker.rotation.y = elapsed * 2.2 + s.phase;
        s.marker.position.y = 1.92 + Math.sin(elapsed * 3 + s.phase) * 0.04;

        const isGreeting = elapsed < s.greetUntil;

        if (isGreeting) {
          // 熱情揮手與點頭回應使用者
          s.rightArmPivot.rotation.x = -2.35;
          s.rightArmPivot.rotation.z = 0.35 + Math.sin(elapsed * 9) * 0.32;
          s.headPivot.rotation.x = Math.sin(elapsed * 5) * 0.08;
          s.leftLegPivot.rotation.x = 0;
          s.rightLegPivot.rotation.x = 0;
        } else if (s.mode === 'watching') {
          // 恢復面向展台並自然欣賞、偶爾抬手指圖表
          s.root.rotation.y += (s.defaultYaw - s.root.rotation.y) * Math.min(1, delta * 4);
          s.headPivot.rotation.y = Math.sin(elapsed * 0.9 + s.phase) * 0.22;
          s.headPivot.rotation.x = -0.14 + Math.sin(elapsed * 1.3 + s.phase) * 0.06;

          const pointWave = Math.sin(elapsed * 0.8 + s.phase);
          s.rightArmPivot.rotation.z = 0;
          s.rightArmPivot.rotation.x = pointWave > 0.35 ? -0.95 - (pointWave - 0.35) * 0.5 : -0.12;
        } else if (s.mode === 'walking') {
          // 沿環形展道自然漫步看展
          s.walkAngle += s.walkDir * s.walkSpeed * delta;
          const nx = Math.cos(s.walkAngle) * s.walkRadius;
          const nz = Math.sin(s.walkAngle) * s.walkRadius;
          const aheadAngle = s.walkAngle + s.walkDir * 0.04;
          s.root.position.set(nx, 0, nz);
          s.root.lookAt(
            Math.cos(aheadAngle) * s.walkRadius,
            0,
            Math.sin(aheadAngle) * s.walkRadius
          );

          const stride = Math.sin(elapsed * 5.2 + s.phase) * 0.42;
          s.leftLegPivot.rotation.x = stride;
          s.rightLegPivot.rotation.x = -stride;
          s.leftArmPivot.rotation.x = -stride * 0.7;
          s.rightArmPivot.rotation.x = stride * 0.7;
          s.rightArmPivot.rotation.z = 0;
          s.headPivot.rotation.y = Math.sin(elapsed * 0.8 + s.phase) * 0.32;
        }
      }

      // 每 0.12 秒刷新一次 4 座 3D 儀表板貼圖（兼顧流暢動態與高 FPS 效能）
      if (elapsed - this.lastDashDraw > 0.12) {
        this.lastDashDraw = elapsed;
        this.redrawDashboards(elapsed);
      }
    }
  }

  window.CharactersAndDashboards = CharactersAndDashboards;
})();
