(function (global) {
  'use strict';

  function buildLocalAnalysis(driver, secondDriver, question, dataset) {
    const { formatNumber } = global.F1Meta;
    const leader = dataset.drivers[0];
    const gapToLeader = leader ? leader.points - driver.points : 0;

    if (secondDriver && secondDriver.driverId !== driver.driverId) {
      const ptDiff = driver.points - secondDriver.points;
      const ahead = ptDiff >= 0 ? driver : secondDriver;
      const behind = ptDiff >= 0 ? secondDriver : driver;
      return [
        `【2026 雙車手數據洞察｜${driver.name} vs ${secondDriver.name}】`,
        `• 積分差距：${ahead.name}（P${ahead.position}，${ahead.points} 分）領先 ${behind.name}（P${behind.position}，${behind.points} 分）共 ${Math.abs(ptDiff)} 分。`,
        `• 奪冠與領獎台效率：${driver.name} 本季取得 ${formatNumber(driver.wins)} 勝 / ${formatNumber(driver.podiums)} 次頒獎台；${secondDriver.name} 取得 ${formatNumber(secondDriver.wins)} 勝 / ${formatNumber(secondDriver.podiums)} 次頒獎台。`,
        `• 穩定度比較：${driver.name} 平均完賽 ${driver.avgFinish ? `P${formatNumber(driver.avgFinish, 1)}` : '待完整同步'}（DNF ${driver.dnfCount} 次）；${secondDriver.name} 平均完賽 ${secondDriver.avgFinish ? `P${formatNumber(secondDriver.avgFinish, 1)}` : '待完整同步'}（DNF ${secondDriver.dnfCount} 次）。`,
        question ? `\n針對提問「${question}」：\n從現有數據來看，${ahead.name} 在賽季總得分與前段完賽轉化率上較具優勢，阿布達比最終戰的排位賽位置與正賽穩定完賽將是拉開或追近差距的關鍵。` : ''
      ].join('\n');
    }

    return [
      `【2026 車手表現解析｜${driver.name}（#${driver.number} · ${driver.team}）】`,
      `• 賽季定位：目前積分榜第 ${driver.position} 名，累積 ${driver.points} 分${driver.position === 1 ? '（領先榜首）' : `（落後榜首 ${leader.name} ${gapToLeader} 分）`}。`,
      `• 焦點戰績：勝場 ${formatNumber(driver.wins)} 次、頒獎台 ${formatNumber(driver.podiums)} 次、桿位 ${formatNumber(driver.poles)} 次、最快單圈 ${formatNumber(driver.fastestLaps)} 次。`,
      `• 比賽表現統計：平均完賽 ${driver.avgFinish ? `P${formatNumber(driver.avgFinish, 1)}` : '待完整逐站同步'}，平均排位 ${driver.avgQualifying ? `P${formatNumber(driver.avgQualifying, 1)}` : '待完整逐站同步'}，DNF ${driver.dnfCount} 次。`,
      question ? `\n針對提問「${question}」：\n依據目前統計至 ${dataset.latestRaceName} 的資料，${driver.name} 本季的核心亮點在於${driver.wins > 0 ? `已展現奪冠實力（${driver.wins} 勝）` : '穩定爭取積分區完賽'}；若串接第二階段 Gemini API，可進一步結合逐站圈速與天氣／輪胎策略產出深度分析報告。` : ''
    ].join('\n');
  }

  async function callGeminiDirect(apiKey, promptText) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: promptText }] }]
      })
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini API 回應錯誤 (${res.status}): ${errText.slice(0, 180)}`);
    }
    const data = await res.json();
    return data?.candidates?.[0]?.content?.parts?.[0]?.text || '未收到模型回應內容。';
  }

  function renderAiAnalystView(container, state) {
    const drivers = state.dataset.drivers || [];
    const primary = drivers.find((d) => d.driverId === state.selectedDriverId) || drivers[0];
    const { escapeHtml } = global.F1Meta;

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">AI Analyst 車手數據分析師 <span class="phase-tag">第二階段功能</span></h1>
          <p class="page-subtitle">以整理後的 Layer A/B/C 數據為基礎產生摘要；支援即時本機數據解讀，並預留 Gemini API 串接介面。</p>
        </div>
      </div>

      <div class="ai-grid">
        <div class="card">
          <div class="card-title">
            <span>分析設定</span>
            <span class="card-badge">Prompt Context</span>
          </div>

          <div style="display:flex;flex-direction:column;gap:12px;">
            <div>
              <label style="font-size:0.78rem;color:var(--text-secondary);display:block;margin-bottom:5px;">主要車手</label>
              <select id="aiDriver1" class="select-control" style="width:100%;">
                ${drivers.map((d) => `<option value="${escapeHtml(d.driverId)}" ${d.driverId === primary.driverId ? 'selected' : ''}>P${d.position} · ${escapeHtml(d.name)}</option>`).join('')}
              </select>
            </div>

            <div>
              <label style="font-size:0.78rem;color:var(--text-secondary);display:block;margin-bottom:5px;">對比車手（選填）</label>
              <select id="aiDriver2" class="select-control" style="width:100%;">
                <option value="">不指定（單一車手深度分析）</option>
                ${drivers.map((d) => `<option value="${escapeHtml(d.driverId)}">P${d.position} · ${escapeHtml(d.name)}</option>`).join('')}
              </select>
            </div>

            <div>
              <label style="font-size:0.78rem;color:var(--text-secondary);display:block;margin-bottom:5px;">Gemini API Key（選填，僅留存於本次瀏覽器分頁記憶體）</label>
              <input id="geminiKeyInput" type="password" class="input-control" style="width:100%;" placeholder="留空則使用內建數據規則摘要引擎" />
            </div>
          </div>

          <div class="ai-prompt-list">
            <div style="font-size:0.78rem;color:var(--text-secondary);margin-top:6px;">快速分析提問：</div>
            <button class="ai-prompt-btn" data-q="請評估這位車手 2026 賽季至今的整體表現與穩定度？">📊 評估 2026 賽季整體表現與穩定度</button>
            <button class="ai-prompt-btn" data-q="他在排位賽與正賽的轉換效率如何？有哪些強項與隱憂？">⚡ 排位賽 vs 正賽轉換效率分析</button>
            <button class="ai-prompt-btn" data-q="展望阿布達比最終站，他的關鍵看點與積分目標是什麼？">🏁 阿布達比收官戰關鍵看點預測</button>
          </div>
        </div>

        <div class="card">
          <div class="card-title">
            <span>AI 數據解讀與問答</span>
            <span class="card-badge" id="aiModeBadge">本機數據摘要引擎</span>
          </div>

          <div style="display:flex;gap:10px;margin-bottom:14px;">
            <input id="aiQuestionInput" type="text" class="input-control" style="flex:1;" placeholder="輸入想詢問的車手表現問題..." value="請總結這位車手 2026 賽季截至卡達站的關鍵數據表現。" />
            <button id="aiRunBtn" class="btn btn-primary">產生分析</button>
          </div>

          <div id="aiResponseBox" class="ai-response-box"></div>
        </div>
      </div>
    `;

    const sel1 = container.querySelector('#aiDriver1');
    const sel2 = container.querySelector('#aiDriver2');
    const keyInput = container.querySelector('#geminiKeyInput');
    const qInput = container.querySelector('#aiQuestionInput');
    const runBtn = container.querySelector('#aiRunBtn');
    const responseBox = container.querySelector('#aiResponseBox');
    const modeBadge = container.querySelector('#aiModeBadge');

    async function runAnalysis() {
      const d1 = drivers.find((d) => d.driverId === sel1.value) || drivers[0];
      const d2 = sel2.value ? drivers.find((d) => d.driverId === sel2.value) : null;
      const question = qInput.value.trim();
      const apiKey = keyInput.value.trim();

      if (!apiKey) {
        modeBadge.textContent = '本機數據摘要引擎';
        responseBox.textContent = buildLocalAnalysis(d1, d2, question, state.dataset);
        return;
      }

      modeBadge.textContent = 'Gemini API 即時連線';
      runBtn.disabled = true;
      responseBox.textContent = '正在將整理後的 2026 F1 車手數據傳送給 Gemini API 分析中...';

      try {
        const contextPayload = {
          season: state.dataset.season,
          latestRace: state.dataset.latestRaceName,
          primaryDriver: {
            name: d1.name, team: d1.team, position: d1.position, points: d1.points,
            wins: d1.wins, podiums: d1.podiums, poles: d1.poles, fastestLaps: d1.fastestLaps,
            avgFinish: d1.avgFinish, avgQualifying: d1.avgQualifying, dnfCount: d1.dnfCount,
            recentRaces: (d1.raceHistory || []).slice(-6)
          },
          compareDriver: d2 ? {
            name: d2.name, team: d2.team, position: d2.position, points: d2.points,
            wins: d2.wins, podiums: d2.podiums, poles: d2.poles, fastestLaps: d2.fastestLaps,
            avgFinish: d2.avgFinish, avgQualifying: d2.avgQualifying, dnfCount: d2.dnfCount
          } : null
        };

        const prompt = `你是一位專業的 F1 賽事數據分析師，請使用繁體中文，僅根據以下 2026 F1 賽季整理數據回答使用者的問題。不可編造未提供的分站成績。\n\n數據 JSON：\n${JSON.stringify(contextPayload, null, 2)}\n\n使用者問題：${question}`;
        const answer = await callGeminiDirect(apiKey, prompt);
        responseBox.textContent = answer;
      } catch (err) {
        responseBox.textContent = `Gemini API 呼叫失敗：${err.message}\n\n已為您切換回本機數據摘要：\n\n${buildLocalAnalysis(d1, d2, question, state.dataset)}`;
      } finally {
        runBtn.disabled = false;
      }
    }

    runBtn.addEventListener('click', runAnalysis);
    container.querySelectorAll('.ai-prompt-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        qInput.value = btn.dataset.q;
        runAnalysis();
      });
    });

    runAnalysis();
  }

  global.F1Views = global.F1Views || {};
  global.F1Views['ai-analyst'] = renderAiAnalystView;
})(window);
