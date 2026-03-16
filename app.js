// app.js - スキルツリー

(() => {
  'use strict';

  // ============================================================
  // 定数
  // ============================================================
  const NODES_KEY = 'skill-tree-nodes';
  const VIEWPORT_KEY = 'skill-tree-viewport';

  const CATEGORIES = {
    tech:     { label: '技術',         icon: '💻', color: '#58a6ff' },
    language: { label: '言語',         icon: '🌐', color: '#bc8cff' },
    cert:     { label: '資格',         icon: '📜', color: '#f0c040' },
    business: { label: 'ビジネス',     icon: '💼', color: '#3b82f6' },
    creative: { label: 'クリエイティブ', icon: '🎨', color: '#f472b6' },
    physical: { label: '体力',         icon: '💪', color: '#34d399' },
    culture:  { label: '教養',         icon: '📚', color: '#fb923c' },
    other:    { label: 'その他',       icon: '⭐', color: '#8b949e' },
  };

  // ============================================================
  // データ管理
  // ============================================================
  function loadNodes() {
    try { return JSON.parse(localStorage.getItem(NODES_KEY)) || []; }
    catch { return []; }
  }

  function saveNodes(nodes) {
    localStorage.setItem(NODES_KEY, JSON.stringify(nodes));
  }

  function loadViewport() {
    try {
      return JSON.parse(localStorage.getItem(VIEWPORT_KEY)) || { x: 0, y: 0, zoom: 1 };
    } catch { return { x: 0, y: 0, zoom: 1 }; }
  }

  function saveViewport(vp) {
    localStorage.setItem(VIEWPORT_KEY, JSON.stringify(vp));
  }

  let nodes = loadNodes();
  let viewport = loadViewport();
  let selectedNodeId = null;
  let editingNodeId = null;

  // ============================================================
  // Canvas セットアップ
  // ============================================================
  const canvas = document.getElementById('tree-canvas');
  const ctx = canvas.getContext('2d');
  let dpr = window.devicePixelRatio || 1;

  function resizeCanvas() {
    dpr = window.devicePixelRatio || 1;
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    canvas.style.width = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  // ============================================================
  // ツリー描画
  // ============================================================
  const NODE_RADIUS = 36;
  const NODE_GAP_X = 140;
  const NODE_GAP_Y = 120;

  function autoLayout() {
    if (nodes.length === 0) return;

    const roots = nodes.filter(n => !n.parentId);
    let globalX = 0;

    function layoutSubtree(nodeId, depth) {
      const children = nodes.filter(n => n.parentId === nodeId);
      const node = nodes.find(n => n.id === nodeId);
      if (!node) return 0;

      if (children.length === 0) {
        node.x = globalX;
        node.y = depth * NODE_GAP_Y;
        globalX += NODE_GAP_X;
        return node.x;
      }

      const childXs = children.map(c => layoutSubtree(c.id, depth + 1));
      const minX = Math.min(...childXs);
      const maxX = Math.max(...childXs);
      node.x = (minX + maxX) / 2;
      node.y = depth * NODE_GAP_Y;
      return node.x;
    }

    roots.forEach(root => {
      layoutSubtree(root.id, 0);
      globalX += NODE_GAP_X / 2;
    });

    // センタリング
    const allX = nodes.map(n => n.x);
    const allY = nodes.map(n => n.y);
    const cx = (Math.min(...allX) + Math.max(...allX)) / 2;
    const cy = (Math.min(...allY) + Math.max(...allY)) / 2;
    viewport.x = window.innerWidth / 2 - cx;
    viewport.y = window.innerHeight / 2 - cy;
    saveNodes(nodes);
    saveViewport(viewport);
  }

  function draw() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    ctx.clearRect(0, 0, w, h);

    // グリッドパターン
    ctx.save();
    ctx.globalAlpha = 0.04;
    ctx.strokeStyle = '#fff';
    const gridSize = 40 * viewport.zoom;
    const offX = (viewport.x * viewport.zoom) % gridSize;
    const offY = (viewport.y * viewport.zoom) % gridSize;
    for (let x = offX; x < w; x += gridSize) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = offY; y < h; y += gridSize) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    ctx.restore();

    if (nodes.length === 0) {
      ctx.fillStyle = '#6e7681';
      ctx.font = '16px "Noto Sans JP", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('➕ ボタンまたは 🤖 ボタンでスキルを追加しましょう', w / 2, h / 2);
      return;
    }

    ctx.save();
    ctx.translate(viewport.x, viewport.y);
    ctx.scale(viewport.zoom, viewport.zoom);

    // エッジ描画
    nodes.forEach(node => {
      if (!node.parentId) return;
      const parent = nodes.find(n => n.id === node.parentId);
      if (!parent) return;

      ctx.beginPath();
      const cat = CATEGORIES[node.category] || CATEGORIES.other;
      ctx.strokeStyle = cat.color + '40';
      ctx.lineWidth = 2;

      const startY = parent.y + NODE_RADIUS;
      const endY = node.y - NODE_RADIUS;
      const midY = (startY + endY) / 2;

      ctx.moveTo(parent.x, startY);
      ctx.bezierCurveTo(parent.x, midY, node.x, midY, node.x, endY);
      ctx.stroke();
    });

    // ノード描画
    nodes.forEach(node => {
      const cat = CATEGORIES[node.category] || CATEGORIES.other;
      const isSelected = node.id === selectedNodeId;
      const isLearned = node.level >= 3;

      // グロー
      if (isLearned || isSelected) {
        ctx.save();
        ctx.shadowColor = cat.color;
        ctx.shadowBlur = isSelected ? 25 : 15;
        ctx.beginPath();
        ctx.arc(node.x, node.y, NODE_RADIUS + 2, 0, Math.PI * 2);
        ctx.fillStyle = cat.color + '20';
        ctx.fill();
        ctx.restore();
      }

      // 円
      ctx.beginPath();
      ctx.arc(node.x, node.y, NODE_RADIUS, 0, Math.PI * 2);
      const grad = ctx.createRadialGradient(node.x - 8, node.y - 8, 5, node.x, node.y, NODE_RADIUS);
      grad.addColorStop(0, '#2a3040');
      grad.addColorStop(1, '#1a1f28');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = isSelected ? cat.color : cat.color + '60';
      ctx.lineWidth = isSelected ? 3 : 2;
      ctx.stroke();

      // アイコン
      ctx.font = '20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cat.icon, node.x, node.y - 6);

      // レベルドット
      for (let i = 0; i < 5; i++) {
        const dotX = node.x - 16 + i * 8;
        const dotY = node.y + 14;
        ctx.beginPath();
        ctx.arc(dotX, dotY, 3, 0, Math.PI * 2);
        ctx.fillStyle = i < node.level ? '#f0c040' : '#30363d';
        ctx.fill();
      }

      // ラベル
      ctx.font = '600 11px "Noto Sans JP", sans-serif';
      ctx.fillStyle = '#e6edf3';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const displayName = node.name.length > 8 ? node.name.slice(0, 7) + '…' : node.name;
      ctx.fillText(displayName, node.x, node.y + NODE_RADIUS + 6);
    });

    ctx.restore();
  }

  // ============================================================
  // パン & ズーム
  // ============================================================
  let isDragging = false;
  let dragStart = { x: 0, y: 0 };

  canvas.addEventListener('mousedown', e => {
    // ノードクリック判定
    const clicked = getNodeAt(e.clientX, e.clientY);
    if (clicked) {
      selectNode(clicked.id);
      return;
    }
    isDragging = true;
    dragStart = { x: e.clientX - viewport.x, y: e.clientY - viewport.y };
    canvas.style.cursor = 'grabbing';
  });

  canvas.addEventListener('mousemove', e => {
    if (!isDragging) return;
    viewport.x = e.clientX - dragStart.x;
    viewport.y = e.clientY - dragStart.y;
    draw();
  });

  canvas.addEventListener('mouseup', () => {
    if (isDragging) {
      isDragging = false;
      canvas.style.cursor = 'grab';
      saveViewport(viewport);
    }
  });

  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    const scaleFactor = e.deltaY > 0 ? 0.9 : 1.1;
    const newZoom = Math.max(0.3, Math.min(3, viewport.zoom * scaleFactor));

    // ズーム中心をマウス位置にする
    const mx = e.clientX;
    const my = e.clientY;
    viewport.x = mx - (mx - viewport.x) * (newZoom / viewport.zoom);
    viewport.y = my - (my - viewport.y) * (newZoom / viewport.zoom);
    viewport.zoom = newZoom;

    draw();
    saveViewport(viewport);
  }, { passive: false });

  // タッチ対応
  let lastTouch = null;
  canvas.addEventListener('touchstart', e => {
    if (e.touches.length === 1) {
      const t = e.touches[0];
      const clicked = getNodeAt(t.clientX, t.clientY);
      if (clicked) { selectNode(clicked.id); return; }
      isDragging = true;
      dragStart = { x: t.clientX - viewport.x, y: t.clientY - viewport.y };
    }
  });

  canvas.addEventListener('touchmove', e => {
    if (!isDragging || e.touches.length !== 1) return;
    e.preventDefault();
    const t = e.touches[0];
    viewport.x = t.clientX - dragStart.x;
    viewport.y = t.clientY - dragStart.y;
    draw();
  }, { passive: false });

  canvas.addEventListener('touchend', () => {
    isDragging = false;
    saveViewport(viewport);
  });

  function getNodeAt(mx, my) {
    const worldX = (mx - viewport.x) / viewport.zoom;
    const worldY = (my - viewport.y) / viewport.zoom;
    return nodes.find(n => {
      const dx = worldX - n.x;
      const dy = worldY - n.y;
      return Math.sqrt(dx * dx + dy * dy) <= NODE_RADIUS + 4;
    });
  }

  // ============================================================
  // ノード選択 & 詳細パネル
  // ============================================================
  const detailPanel = document.getElementById('detail-panel');
  const panelContent = document.getElementById('panel-content');

  function selectNode(id) {
    selectedNodeId = id;
    const node = nodes.find(n => n.id === id);
    if (!node) return;

    const cat = CATEGORIES[node.category] || CATEGORIES.other;
    const stars = Array.from({ length: 5 }, (_, i) =>
      `<span class="${i < node.level ? 'star-filled' : 'star-empty'}">★</span>`
    ).join('');

    panelContent.innerHTML = `
      <div class="panel-skill-name">${escapeHtml(node.name)}</div>
      <span class="panel-category" style="background:${cat.color}20;color:${cat.color}">${cat.icon} ${cat.label}</span>
      <div class="panel-stars">${stars}</div>
      <div class="level-controls">
        <button class="level-btn" id="level-down">−</button>
        <span>Lv.${node.level}</span>
        <button class="level-btn" id="level-up">＋</button>
      </div>
      ${node.memo ? `<div class="panel-memo">${escapeHtml(node.memo)}</div>` : ''}
      <div class="panel-actions">
        <button class="panel-btn" id="panel-edit">✏️ 編集</button>
        <button class="panel-btn danger" id="panel-delete">🗑 削除</button>
      </div>
    `;

    detailPanel.classList.remove('hidden');
    draw();

    document.getElementById('level-up').onclick = () => {
      if (node.level < 5) {
        node.level++;
        saveNodes(nodes);
        selectNode(id);
      }
    };

    document.getElementById('level-down').onclick = () => {
      if (node.level > 1) {
        node.level--;
        saveNodes(nodes);
        selectNode(id);
      }
    };

    document.getElementById('panel-edit').onclick = () => {
      detailPanel.classList.add('hidden');
      openEditModal(id);
    };

    document.getElementById('panel-delete').onclick = () => {
      if (!confirm('このスキルを削除しますか？子スキルも一緒に削除されます。')) return;
      deleteNodeRecursive(id);
      saveNodes(nodes);
      detailPanel.classList.add('hidden');
      selectedNodeId = null;
      autoLayout();
      draw();
    };
  }

  function deleteNodeRecursive(id) {
    const children = nodes.filter(n => n.parentId === id);
    children.forEach(c => deleteNodeRecursive(c.id));
    nodes = nodes.filter(n => n.id !== id);
  }

  document.getElementById('panel-close').addEventListener('click', () => {
    detailPanel.classList.add('hidden');
    selectedNodeId = null;
    draw();
  });

  // ============================================================
  // ノード追加/編集モーダル
  // ============================================================
  const editModal = document.getElementById('edit-modal');
  const formName = document.getElementById('form-name');
  const formCategory = document.getElementById('form-category');
  const formLevel = document.getElementById('form-level');
  const formParent = document.getElementById('form-parent');
  const formMemo = document.getElementById('form-memo');
  let currentLevel = 1;

  document.getElementById('btn-add').addEventListener('click', () => openEditModal(null));

  function openEditModal(id) {
    editingNodeId = id;

    // 親ノードセレクト更新
    formParent.innerHTML = '<option value="">なし (ルートノード)</option>';
    nodes.forEach(n => {
      if (n.id === id) return;
      formParent.innerHTML += `<option value="${n.id}">${escapeHtml(n.name)}</option>`;
    });

    if (id) {
      const node = nodes.find(n => n.id === id);
      if (!node) return;
      document.getElementById('edit-modal-title').textContent = '✏️ スキル編集';
      formName.value = node.name;
      formCategory.value = node.category;
      currentLevel = node.level;
      formParent.value = node.parentId || '';
      formMemo.value = node.memo || '';
    } else {
      document.getElementById('edit-modal-title').textContent = '➕ スキル追加';
      formName.value = '';
      formCategory.value = 'tech';
      currentLevel = 1;
      formParent.value = '';
      formMemo.value = '';
    }

    updateStars();
    editModal.classList.remove('hidden');
    formName.focus();
  }

  function updateStars() {
    formLevel.querySelectorAll('.star').forEach(s => {
      s.classList.toggle('active', parseInt(s.dataset.lv) <= currentLevel);
    });
  }

  formLevel.addEventListener('click', e => {
    const star = e.target.closest('.star');
    if (!star) return;
    currentLevel = parseInt(star.dataset.lv);
    updateStars();
  });

  document.getElementById('edit-save').addEventListener('click', () => {
    const name = formName.value.trim();
    if (!name) { formName.style.borderColor = '#f85149'; return; }

    const data = {
      name,
      category: formCategory.value,
      level: currentLevel,
      parentId: formParent.value || null,
      memo: formMemo.value.trim(),
    };

    if (editingNodeId) {
      const idx = nodes.findIndex(n => n.id === editingNodeId);
      if (idx !== -1) nodes[idx] = { ...nodes[idx], ...data };
    } else {
      nodes.push({ id: generateId(), ...data, x: 0, y: 0 });
    }

    saveNodes(nodes);
    editModal.classList.add('hidden');
    editingNodeId = null;
    autoLayout();
    draw();
  });

  document.getElementById('edit-cancel').addEventListener('click', () => {
    editModal.classList.add('hidden');
    editingNodeId = null;
  });

  editModal.addEventListener('click', e => {
    if (e.target === editModal) { editModal.classList.add('hidden'); editingNodeId = null; }
  });

  formName.addEventListener('input', () => { formName.style.borderColor = ''; });

  // ============================================================
  // AI生成
  // ============================================================
  const aiModal = document.getElementById('ai-modal');
  const aiLoading = document.getElementById('ai-loading');
  const aiError = document.getElementById('ai-error');
  const aiModeEl = document.getElementById('ai-mode');

  document.getElementById('btn-ai').addEventListener('click', () => {
    aiLoading.classList.add('hidden');
    aiError.classList.add('hidden');
    aiModal.classList.remove('hidden');
  });

  aiModeEl.addEventListener('click', e => {
    const pill = e.target.closest('.gen-pill');
    if (!pill) return;
    aiModeEl.querySelectorAll('.gen-pill').forEach(p => p.classList.remove('active'));
    pill.classList.add('active');
  });

  document.getElementById('ai-generate').addEventListener('click', async () => {
    const job = document.getElementById('ai-job').value.trim();
    const certs = document.getElementById('ai-certs').value.trim();
    const experience = document.getElementById('ai-experience').value.trim();
    const future = document.getElementById('ai-future').value.trim();

    if (!job) {
      document.getElementById('ai-job').style.borderColor = '#f85149';
      return;
    }

    if (!AIConfig.hasApiKey()) {
      aiError.textContent = 'APIキーが設定されていません。設定画面から入力してください。';
      aiError.classList.remove('hidden');
      return;
    }

    const mode = aiModeEl.querySelector('.gen-pill.active')?.dataset.mode || 'new';

    aiLoading.classList.remove('hidden');
    aiError.classList.add('hidden');

    const prompt = `あなたはキャリアコンサルタントです。以下のプロフィールに基づいて、RPGのスキルツリー構造を生成してください。

【プロフィール】
職種/専門分野: ${job}
保有資格: ${certs || 'なし'}
経験/スキル: ${experience || '未記入'}
今後の方向性: ${future || '未記入'}

【出力形式】
以下のJSON形式で出力してください。ノード数は15〜25個程度。
{
  "nodes": [
    {
      "id": "一意のID",
      "name": "スキル名",
      "category": "tech|language|cert|business|creative|physical|culture|other",
      "level": 1から5の数値(資格保有や経験年数から推定。経験なしや目標は1),
      "memo": "短い説明や目標メモ",
      "parentId": "親ノードのID。ルートノードはnull"
    }
  ]
}

【ルール】
- ルートノードは職種名にする
- 第2層はスキルの大カテゴリ
- 第3層以降は具体的な個別スキル
- 保有資格はlevel 4-5で登録
- 現在の経験があるスキルは level 2-4 で推定
- 今後の方向性のスキルは level 1 で「目標」として追加
- memoには「取得済み」「実務経験あり」「学習中」「今後の目標」などを記載
- 3〜4階層構造にする`;

    try {
      const result = await AIConfig.callGemini(prompt, { jsonMode: true, temperature: 0.8 });
      const parsed = JSON.parse(result);

      if (!parsed.nodes || !Array.isArray(parsed.nodes)) {
        throw new Error('生成結果の形式が不正です');
      }

      if (mode === 'new') {
        nodes = [];
      }

      // IDの衝突を回避
      const idMap = {};
      parsed.nodes.forEach(n => {
        const newId = generateId() + Math.random().toString(36).substr(2, 3);
        idMap[n.id] = newId;
      });

      parsed.nodes.forEach(n => {
        nodes.push({
          id: idMap[n.id],
          name: n.name,
          category: n.category || 'other',
          level: Math.max(1, Math.min(5, n.level || 1)),
          memo: n.memo || '',
          parentId: n.parentId ? (idMap[n.parentId] || null) : null,
          x: 0,
          y: 0,
        });
      });

      saveNodes(nodes);
      aiModal.classList.add('hidden');
      autoLayout();
      draw();
    } catch (error) {
      aiError.textContent = `エラー: ${error.message}`;
      aiError.classList.remove('hidden');
    } finally {
      aiLoading.classList.add('hidden');
    }
  });

  document.getElementById('ai-cancel').addEventListener('click', () => {
    aiModal.classList.add('hidden');
  });

  aiModal.addEventListener('click', e => {
    if (e.target === aiModal) aiModal.classList.add('hidden');
  });

  // ============================================================
  // 統計
  // ============================================================
  const statsModal = document.getElementById('stats-modal');

  document.getElementById('btn-stats').addEventListener('click', () => {
    renderStats();
    statsModal.classList.remove('hidden');
  });

  function renderStats() {
    const statsCards = document.getElementById('stats-cards');
    const avgLevel = nodes.length > 0
      ? (nodes.reduce((s, n) => s + n.level, 0) / nodes.length).toFixed(1)
      : '0';

    statsCards.innerHTML = `
      <div class="stat-card"><div class="stat-value">${nodes.length}</div><div class="stat-label">総スキル数</div></div>
      <div class="stat-card"><div class="stat-value">${avgLevel}</div><div class="stat-label">平均レベル</div></div>
    `;

    // カテゴリ別バーチャート
    const statsChart = document.getElementById('stats-chart');
    const sCtx = statsChart.getContext('2d');
    const cWidth = 480;
    const cHeight = 200;
    statsChart.width = cWidth * dpr;
    statsChart.height = cHeight * dpr;
    statsChart.style.width = cWidth + 'px';
    statsChart.style.height = cHeight + 'px';
    sCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sCtx.clearRect(0, 0, cWidth, cHeight);

    const catCounts = {};
    Object.keys(CATEGORIES).forEach(k => { catCounts[k] = 0; });
    nodes.forEach(n => { catCounts[n.category] = (catCounts[n.category] || 0) + 1; });

    const cats = Object.keys(CATEGORIES);
    const maxCount = Math.max(...Object.values(catCounts), 1);
    const barW = 40;
    const gap = (cWidth - 40) / cats.length;

    cats.forEach((key, i) => {
      const cat = CATEGORIES[key];
      const count = catCounts[key] || 0;
      const barH = (count / maxCount) * 140;
      const x = 30 + i * gap;
      const y = 160 - barH;

      sCtx.fillStyle = cat.color;
      sCtx.beginPath();
      sCtx.roundRect(x, y, barW, barH, 4);
      sCtx.fill();

      sCtx.fillStyle = '#8b949e';
      sCtx.font = '10px "Noto Sans JP", sans-serif';
      sCtx.textAlign = 'center';
      sCtx.fillText(cat.icon, x + barW / 2, 178);

      if (count > 0) {
        sCtx.fillStyle = '#e6edf3';
        sCtx.font = '600 11px sans-serif';
        sCtx.fillText(count, x + barW / 2, y - 6);
      }
    });

    // Lv.5スキル
    const maxSkills = document.getElementById('max-skills');
    const lv5 = nodes.filter(n => n.level === 5);
    if (lv5.length > 0) {
      maxSkills.innerHTML = `<div class="max-skills-title">⭐ Lv.5 マスタースキル</div>` +
        lv5.map(n => {
          const cat = CATEGORIES[n.category] || CATEGORIES.other;
          return `<div class="max-skill-item">${cat.icon} ${escapeHtml(n.name)}</div>`;
        }).join('');
    } else {
      maxSkills.innerHTML = '';
    }
  }

  document.getElementById('stats-close').addEventListener('click', () => {
    statsModal.classList.add('hidden');
  });

  statsModal.addEventListener('click', e => {
    if (e.target === statsModal) statsModal.classList.add('hidden');
  });

  // ============================================================
  // 設定
  // ============================================================
  const settingsModal = document.getElementById('settings-modal');
  const settingsApiKey = document.getElementById('settings-api-key');

  document.getElementById('btn-settings').addEventListener('click', () => {
    settingsApiKey.value = AIConfig.getApiKey();
    settingsModal.classList.remove('hidden');
  });

  document.getElementById('settings-save').addEventListener('click', () => {
    const key = settingsApiKey.value.trim();
    if (key) AIConfig.setApiKey(key);
    settingsModal.classList.add('hidden');
  });

  document.getElementById('settings-cancel').addEventListener('click', () => {
    settingsModal.classList.add('hidden');
  });

  document.getElementById('reset-tree').addEventListener('click', () => {
    if (!confirm('すべてのスキルデータを削除しますか？この操作は取り消せません。')) return;
    nodes = [];
    saveNodes(nodes);
    selectedNodeId = null;
    detailPanel.classList.add('hidden');
    viewport = { x: 0, y: 0, zoom: 1 };
    saveViewport(viewport);
    draw();
  });

  settingsModal.addEventListener('click', e => {
    if (e.target === settingsModal) settingsModal.classList.add('hidden');
  });

  // ============================================================
  // ユーティリティ
  // ============================================================
  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
  }

  function escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // ヒント非表示
  setTimeout(() => {
    document.getElementById('hint')?.classList.add('fade');
    setTimeout(() => document.getElementById('hint')?.remove(), 1000);
  }, 5000);

  // 初期レイアウト
  if (nodes.length > 0 && nodes.some(n => n.x === 0 && n.y === 0)) {
    autoLayout();
  }
  draw();
})();
