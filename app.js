/**
 * 星語塔羅 StarWhisper Tarot — Vue 3 (免建置 CDN 版) 核心邏輯
 * 搭配 <script src="https://unpkg.com/vue@3/dist/vue.global.prod.js"></script> 使用
 * 保留既有 index.html 結構，以 Vue 3 reactive / computed / watch 管理狀態與提示詞
 */
(function () {
  'use strict';

  function mountStarWhisperApp() {
    if (!window.Vue) {
      console.error('尚未載入 Vue 3 CDN，請確認 index.html 已引入 vue.global.prod.js');
      return;
    }

    const { createApp, reactive, computed, watch } = window.Vue;
    const FULL_DECK = Array.isArray(window.TAROT_DECK) ? window.TAROT_DECK : [];

    // 多元占卜靈感題庫
    const INSPIRATION_POOL = [
      '目前的我，內在最需要被看見與安撫的狀態是什麼？',
      '面對眼前的兩個選擇，我真正傾向與忽略的各是什麼？',
      '目前這段關係的互動核心與後續發展走向為何？',
      '最近反覆卡關的事情，背後的內在盲點在哪裡？',
      '接下來這段時間，最值得把握的轉機或訊號是什麼？',
      '在現階段的職場或生活重心上，我該前進還是先沉澱？',
      '我現在最該放下哪種執念，才能讓能量重新流動？',
      '某個重要的人際互動中，對方沒說出口的真實想法是什麼？',
      '如果我想打破目前的停滯感，第一步最小可行的行動是什麼？',
      '近期我的優勢資源在哪裡，要如何發揮得更從容？',
      '關於心裡一直猶豫的那件事，現在是表態或行動的時機嗎？',
      '接下來一個月，宇宙想提醒我特別留意什麼能量？',
    ];

    const PROMPT_TEMPLATES = {
      direct: {
        intro: '請用「精簡直白」的風格解讀這組塔羅牌：直接講重點、用白話說清楚，不繞圈也不裝神弄鬼。',
        guide: '請直接說明：1) 目前局勢核心；2) 優勢與盲點；3) 具體可執行的下一步。',
      },
      gentle: {
        intro: '請用「溫柔療癒」的風格解讀這組塔羅牌：先接住我的情緒與壓力，不說教、不批判，最後給我一件最小、今天就能做到的事。',
        guide: '請溫和回應：1) 先看見我目前的感受；2) 溫柔拆解牌面提醒；3) 給出 1 個最小可行的自我照顧或行動步驟。',
      },
      sharp: {
        intro: '請用「犀利決策」的風格解讀這組塔羅牌：不客套、不給模糊雞湯，直接拆出真實代價、潛在風險、停手條件與未來 7 天的行動清單。',
        guide: '請條列拆解：1) 選擇背後的代價與風險；2) 該止損或停手的條件；3) 未來 7 天每天或分階段的具體行動。',
      },
    };

    // =========================================================================
    // 工具函式
    // =========================================================================
    function fisherYatesShuffle(arr) {
      const copy = arr.slice();
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    }

    function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
    }

    function clamp(val, min, max) {
      return Math.max(min, Math.min(max, val));
    }

    function formatCardImageryLines(card) {
      const imagery = card?.imagery;
      if (!imagery) return [];

      const lines = [];
      const sceneRaw = String(imagery.scene || '').replace(/\s+/g, ' ').trim();
      if (sceneRaw) {
        const sceneShort = sceneRaw.length > 72 ? `${sceneRaw.slice(0, 72)}…` : sceneRaw;
        lines.push(`  畫面解析：${sceneShort}`);
      }

      const symbolsArr = Array.isArray(imagery.symbols) ? imagery.symbols : [];
      if (symbolsArr.length) {
        const symbolsShort = symbolsArr
          .slice(0, 3)
          .map((pair) => {
            const sym = String(pair?.[0] || '').trim();
            const desc = String(pair?.[1] || '').trim();
            if (sym && desc) return `${sym}（${desc}）`;
            return sym || desc;
          })
          .filter(Boolean)
          .join('；');

        if (symbolsShort) {
          lines.push(`  重點象徵：${symbolsShort}`);
        }
      }

      return lines;
    }

    function getSuitSvg(suit) {
      switch (suit) {
        case 'wands':
          return `<svg class="card-svg-emblem" viewBox="0 0 64 64" fill="none" stroke="#d4af37" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <line x1="32" y1="54" x2="32" y2="14" />
            <path d="M32 10 C37 16 37 22 32 25 C27 22 27 16 32 10 Z" fill="rgba(212,175,55,0.22)" />
            <path d="M26 32 L32 28 M38 38 L32 34 M26 44 L32 40" />
            <circle cx="32" cy="32" r="24" stroke-opacity="0.25" stroke-dasharray="3 4" />
          </svg>`;
        case 'cups':
          return `<svg class="card-svg-emblem" viewBox="0 0 64 64" fill="none" stroke="#d4af37" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M20 16 H44 L41 30 C40 36 36 39 32 39 C28 39 24 36 23 30 Z" fill="rgba(212,175,55,0.16)" />
            <line x1="32" y1="39" x2="32" y2="50" />
            <path d="M23 50 H41" />
            <path d="M25 22 Q32 26 39 22" stroke-opacity="0.65" />
            <circle cx="32" cy="32" r="24" stroke-opacity="0.25" stroke-dasharray="3 4" />
          </svg>`;
        case 'swords':
          return `<svg class="card-svg-emblem" viewBox="0 0 64 64" fill="none" stroke="#d4af37" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M32 10 L36 18 L34 42 H30 L28 18 Z" fill="rgba(212,175,55,0.16)" />
            <path d="M21 42 H43" />
            <line x1="32" y1="42" x2="32" y2="53" />
            <circle cx="32" cy="54" r="2" />
            <circle cx="32" cy="32" r="24" stroke-opacity="0.25" stroke-dasharray="3 4" />
          </svg>`;
        case 'pentacles':
          return `<svg class="card-svg-emblem" viewBox="0 0 64 64" fill="none" stroke="#d4af37" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="32" cy="32" r="18" fill="rgba(212,175,55,0.12)" />
            <polygon points="32,16 36,28 48,28 38,35 42,47 32,40 22,47 26,35 16,28 28,28" stroke-width="1.5" />
            <circle cx="32" cy="32" r="24" stroke-opacity="0.25" stroke-dasharray="3 4" />
          </svg>`;
        default:
          return `<svg class="card-svg-emblem" viewBox="0 0 64 64" fill="none" stroke="#d4af37" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="32" cy="32" r="20" stroke-opacity="0.4" />
            <polygon points="32,12 36,26 50,32 36,38 32,52 28,38 14,32 28,26" fill="rgba(212,175,55,0.18)" />
            <circle cx="32" cy="32" r="4" fill="#d4af37" />
          </svg>`;
      }
    }

    // 建立 Vue 3 Application（headless 狀態核心，掛載至動態容器以避免干擾既有 HTML）
    const app = createApp({
      setup() {
        const state = reactive({
          mode: 'explore', // 'explore' | 'quick'
          question: '',
          phase: 'idle', // 'idle' | 'shuffling' | 'gathering' | 'connecting' | 'cutting' | 'fanning'
          remainingDeck: [],
          drawnCards: [],
          shuffleStirScore: 0,
          currentInspirationSet: [],
          fanCenterIndex: 38.5,
          hoveredCardId: null,
          pendingCardId: null,
          promptTemplate: 'direct',
          ritualTrace: {
            stirPercent: 0,
            riffleCount: 0,
            partialFlipCount: 0,
            cutPointsText: '',
            cutOrderText: '未切牌（直接展開）',
          },
          isDrawingLock: false,
        });

        const cardStates = new Map();

        // Vue 3 Computed 衍生狀態
        const drawnCountText = computed(() => `已抽 ${state.drawnCards.length} 張`);
        const remainingCountText = computed(() => `剩餘 ${state.remainingDeck.length} 張`);
        const startBtnLabel = computed(() => {
          if (state.phase !== 'idle') {
            return state.mode === 'explore' ? '重新洗牌' : '重新展開牌陣';
          }
          return state.mode === 'explore' ? '開始撥動洗牌' : '快速展開扇形牌陣';
        });

        const aiPromptText = computed(() => {
          if (!state.drawnCards.length) return '';

          const q = state.question || '（未填寫具體問題，請依牌面整體能量解讀）';
          const tpl = PROMPT_TEMPLATES[state.promptTemplate] || PROMPT_TEMPLATES.direct;

          const cardsBlock = state.drawnCards
            .map((entry) => {
              const { card, isReversed, roleLabel, followUp } = entry;
              const posLabel = isReversed ? '逆位' : '正位';
              const keywords = (card?.keywords || []).slice(0, 3).join('、') || '無';
              const summary = card?.summary || '';
              const imageryLines = formatCardImageryLines(card);

              const parts = [
                `- ${roleLabel || '抽牌'}｜${card?.name || ''}（${posLabel}）｜關鍵字：${keywords}`,
                summary ? `  簡述：${summary}` : null,
                ...imageryLines,
                followUp ? `  追問：${followUp}` : null,
              ];
              return parts.filter(Boolean).join('\n');
            })
            .join('\n');

          return [
            tpl.intro,
            '',
            `問題：${q}`,
            '',
            '牌卡紀錄：',
            cardsBlock,
            '',
            tpl.guide,
            '注意：不講宿命論；若問題涉及醫療、法律、財務或心理危機，請提醒找專業人員。',
          ].join('\n');
        });

        // DOM 參照
        const el = {
          questionInput: document.getElementById('question-input'),
          inspirationTags: document.getElementById('inspiration-tags'),
          refreshTagsBtn: document.getElementById('refresh-tags-btn'),
          modeBtns: document.querySelectorAll('.mode-btn'),
          startBtn: document.getElementById('start-btn'),
          startBtnText: document.getElementById('start-btn-text'),
          resetBtn: document.getElementById('reset-btn'),

          drawnStageSection: document.getElementById('drawn-stage-section'),
          drawnCardsRow: document.getElementById('drawn-cards-row'),
          drawnCountBadge: document.getElementById('drawn-count-badge'),
          remainingCountBadge: document.getElementById('remaining-count-badge'),

          interactionSection: document.getElementById('interaction-section'),
          stageInstruction: document.getElementById('stage-instruction'),
          deckArena: document.getElementById('deck-arena'),
          deckLayer: document.getElementById('deck-layer'),
          shuffleControls: document.getElementById('shuffle-controls'),
          scrambleBurstBtn: document.getElementById('scramble-burst-btn'),
          riffleShuffleBtn: document.getElementById('riffle-shuffle-btn'),
          partialFlipBtn: document.getElementById('partial-flip-btn'),
          quickFinishShuffleBtn: document.getElementById('quick-finish-shuffle-btn'),
          connectionHold: document.getElementById('connection-hold'),
          cutPiles: document.getElementById('cut-piles'),

          fanNavBtns: document.getElementById('fan-nav-btns'),
          fanPrevBtn: document.getElementById('fan-prev-btn'),
          fanNextBtn: document.getElementById('fan-next-btn'),
          fanRangeLabel: document.getElementById('fan-range-label'),
          fanFooter: document.getElementById('fan-footer'),
          fanScrubber: document.getElementById('fan-scrubber'),
          drawDropzone: document.getElementById('draw-dropzone'),
          fanConfirmBar: document.getElementById('fan-confirm-bar'),
          fanConfirmText: document.getElementById('fan-confirm-text'),
          fanConfirmDrawBtn: document.getElementById('fan-confirm-draw-btn'),
          fanCancelDrawBtn: document.getElementById('fan-cancel-draw-btn'),

          readingSection: document.getElementById('reading-section'),
          activeQuestionBanner: document.getElementById('active-question-banner'),
          activeQuestionText: document.getElementById('active-question-text'),
          ritualSummaryCard: document.getElementById('ritual-summary-card'),
          bottomDeckCard: document.getElementById('bottom-deck-card'),
          bottomDeckSummaryLabel: document.getElementById('bottom-deck-summary-label'),
          bottomDeckBody: document.getElementById('bottom-deck-body'),
          meaningsList: document.getElementById('meanings-list'),

          clarifierInput: document.getElementById('clarifier-input'),
          clarifierDrawBtn: document.getElementById('clarifier-draw-btn'),

          promptTemplateBtns: document.querySelectorAll('.prompt-tpl-btn'),
          aiPromptPreview: document.getElementById('ai-prompt-preview'),
          copyPromptBtn: document.getElementById('copy-prompt-btn'),
          copyBtnText: document.getElementById('copy-btn-text'),

          cardZoomModal: document.getElementById('card-zoom-modal'),
          zoomCloseBtn: document.getElementById('zoom-close-btn'),
          zoomCardStage: document.getElementById('zoom-card-stage'),
          zoomModalTitle: document.getElementById('zoom-modal-title'),
          zoomOrientationPill: document.getElementById('zoom-orientation-pill'),
          zoomCutLabel: document.getElementById('zoom-cut-label'),
        };

        // 使用 Vue 3 watch 自動同步計算屬性到 DOM
        watch(drawnCountText, (val) => {
          if (el.drawnCountBadge) el.drawnCountBadge.textContent = val;
        }, { immediate: true });

        watch(remainingCountText, (val) => {
          if (el.remainingCountBadge) el.remainingCountBadge.textContent = val;
          if (el.clarifierDrawBtn) el.clarifierDrawBtn.disabled = state.remainingDeck.length === 0;
        }, { immediate: true });

        watch(startBtnLabel, (val) => {
          if (el.startBtnText) el.startBtnText.textContent = val;
        }, { immediate: true });

        watch(aiPromptText, (val) => {
          if (el.aiPromptPreview) el.aiPromptPreview.value = val;
        }, { immediate: true });

        watch(() => state.question, (q) => {
          if (!el.activeQuestionBanner || !el.activeQuestionText) return;
          if (q) {
            el.activeQuestionText.textContent = q;
            el.activeQuestionBanner.classList.remove('is-hidden');
          } else {
            el.activeQuestionBanner.classList.add('is-hidden');
          }
        }, { immediate: true });

        // 動態建立儀式輔助 UI
        let shuffleMeterWrap = null;
        let shuffleMeterFill = null;
        let shuffleMeterText = null;
        let connectionOverlay = null;
        let connectionQuestionHint = null;
        let holdProgressRing = null;
        let holdPctLabel = null;
        let skipConnectionBtn = null;
        let cutStage = null;
        let cutOrderBar = null;
        let skipCutBtn = null;

        function ensureRitualUI() {
          if (!shuffleMeterWrap && el.shuffleControls) {
            shuffleMeterWrap = document.createElement('div');
            shuffleMeterWrap.className = 'shuffle-meter-wrap is-hidden';
            shuffleMeterWrap.innerHTML = `
              <div class="shuffle-meter-track" aria-hidden="true">
                <div class="shuffle-meter-fill"></div>
              </div>
              <span class="shuffle-meter-text">撥動中 · 0%</span>
            `;
            el.shuffleControls.parentNode.insertBefore(shuffleMeterWrap, el.shuffleControls);
            shuffleMeterFill = shuffleMeterWrap.querySelector('.shuffle-meter-fill');
            shuffleMeterText = shuffleMeterWrap.querySelector('.shuffle-meter-text');
          }

          if (!connectionOverlay && el.connectionHold && el.deckArena) {
            connectionOverlay = document.createElement('div');
            connectionOverlay.className = 'connection-overlay is-hidden';

            connectionQuestionHint = document.createElement('p');
            connectionQuestionHint.className = 'connection-question-hint is-hidden';

            holdProgressRing = document.createElement('span');
            holdProgressRing.className = 'hold-progress-ring';
            holdProgressRing.setAttribute('aria-hidden', 'true');

            holdPctLabel = document.createElement('span');
            holdPctLabel.className = 'hold-pct';
            holdPctLabel.textContent = '0%';

            el.connectionHold.innerHTML = '';
            el.connectionHold.appendChild(holdProgressRing);
            const labelSpan = document.createElement('span');
            labelSpan.className = 'hold-label';
            labelSpan.innerHTML = '長按牌疊 1.5 秒<br />與牌組建立連結';
            el.connectionHold.appendChild(labelSpan);
            el.connectionHold.appendChild(holdPctLabel);

            skipConnectionBtn = document.createElement('button');
            skipConnectionBtn.type = 'button';
            skipConnectionBtn.className = 'skip-ritual-btn';
            skipConnectionBtn.textContent = '直接展開扇形 ↗';
            skipConnectionBtn.addEventListener('click', (e) => {
              e.stopPropagation();
              stopConnectionCharge();
              el.connectionHold.classList.add('is-hidden');
              connectionOverlay.classList.add('is-hidden');
              el.deckArena.classList.remove('is-connecting');
              enterFanStage(true);
            });

            el.deckArena.appendChild(connectionOverlay);
            connectionOverlay.appendChild(connectionQuestionHint);
            connectionOverlay.appendChild(el.connectionHold);
            connectionOverlay.appendChild(skipConnectionBtn);
          }

          if (!cutStage && el.cutPiles && el.deckArena) {
            cutStage = document.createElement('div');
            cutStage.className = 'cut-stage is-hidden';

            cutOrderBar = document.createElement('div');
            cutOrderBar.className = 'cut-order-bar';
            cutOrderBar.textContent = '尚未選擇切牌順序（點選三疊決定重組次序）';

            skipCutBtn = document.createElement('button');
            skipCutBtn.type = 'button';
            skipCutBtn.className = 'skip-ritual-btn';
            skipCutBtn.textContent = '略過切牌，直接展開扇形 ↗';
            skipCutBtn.addEventListener('click', (e) => {
              e.stopPropagation();
              cutStage.classList.add('is-hidden');
              el.cutPiles.classList.add('is-hidden');
              el.deckArena.classList.remove('is-cutting');
              enterFanStage(true);
            });

            el.deckArena.appendChild(cutStage);
            cutStage.appendChild(el.cutPiles);
            cutStage.appendChild(cutOrderBar);
            cutStage.appendChild(skipCutBtn);
          }
        }

        // 一、提問與模式設定
        function pickRandomInspirations(count = 3) {
          const prevSet = new Set(state.currentInspirationSet);
          const freshCandidates = INSPIRATION_POOL.filter((q) => !prevSet.has(q));
          const source = freshCandidates.length >= count ? freshCandidates : INSPIRATION_POOL;
          const picked = fisherYatesShuffle(source).slice(0, count);
          state.currentInspirationSet = picked;
          return picked;
        }

        function renderInspirationTags() {
          if (!el.inspirationTags) return;
          const picked = pickRandomInspirations(3);
          el.inspirationTags.innerHTML = '<span class="tags-hint">靈感：</span>';

          picked.forEach((q) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'tag-btn';
            btn.textContent = q;
            btn.addEventListener('click', () => {
              el.questionInput.value = q;
              state.question = q;
              el.questionInput.focus();
            });
            el.inspirationTags.appendChild(btn);
          });
        }

        function initSetupListeners() {
          renderInspirationTags();

          if (el.refreshTagsBtn) {
            el.refreshTagsBtn.addEventListener('click', renderInspirationTags);
          }

          if (el.questionInput) {
            el.questionInput.addEventListener('input', () => {
              state.question = el.questionInput.value.trim();
            });
            el.questionInput.addEventListener('keydown', (e) => {
              if (e.key === 'Enter' && state.phase === 'idle') {
                e.preventDefault();
                startReading();
              }
            });
          }

          el.modeBtns.forEach((btn) => {
            btn.addEventListener('click', () => {
              state.mode = btn.dataset.mode;
              el.modeBtns.forEach((b) => {
                const active = b.dataset.mode === state.mode;
                b.classList.toggle('is-active', active);
                b.setAttribute('aria-pressed', active ? 'true' : 'false');
              });
            });
          });

          if (el.startBtn) el.startBtn.addEventListener('click', startReading);
          if (el.resetBtn) el.resetBtn.addEventListener('click', resetReading);
        }

        function startReading() {
          if (!FULL_DECK.length) return;
          ensureRitualUI();
          stopShufflePhysics();
          stopConnectionCharge();
          deckItems.length = 0;
          el.deckLayer.innerHTML = '';
          state.shuffleStirScore = 0;
          state.hoveredCardId = null;
          state.pendingCardId = null;
          state.ritualTrace.stirPercent = 0;
          state.ritualTrace.riffleCount = 0;
          state.ritualTrace.partialFlipCount = 0;
          state.ritualTrace.cutPointsText = '';
          state.ritualTrace.cutOrderText = state.mode === 'explore' ? '未切牌（直接展開）' : '快速展開模式';

          state.question = el.questionInput.value.trim();
          state.remainingDeck = state.mode === 'explore' ? FULL_DECK.slice() : fisherYatesShuffle(FULL_DECK);
          cardStates.clear();
          state.drawnCards = [];
          el.drawnCardsRow.innerHTML = '';
          el.meaningsList.innerHTML = '';
          if (el.fanConfirmBar) el.fanConfirmBar.classList.add('is-hidden');
          if (el.ritualSummaryCard) el.ritualSummaryCard.classList.add('is-hidden');
          if (el.bottomDeckCard) {
            el.bottomDeckCard.classList.add('is-hidden');
            el.bottomDeckCard.open = false;
          }
          el.drawnStageSection.classList.add('is-hidden');
          el.readingSection.classList.add('is-hidden');
          el.resetBtn.classList.remove('is-hidden');
          el.interactionSection.classList.remove('is-hidden');

          if (state.mode === 'explore') {
            enterShuffleStage();
          } else {
            buildDeckElements(true);
            enterFanStage(true);
          }
          el.interactionSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }

        function resetReading() {
          ensureRitualUI();
          state.phase = 'idle';
          stopConnectionCharge();
          state.remainingDeck = [];
          state.drawnCards = [];
          cardStates.clear();
          state.shuffleStirScore = 0;
          state.hoveredCardId = null;
          state.pendingCardId = null;
          state.ritualTrace.stirPercent = 0;
          state.ritualTrace.riffleCount = 0;
          state.ritualTrace.partialFlipCount = 0;
          state.ritualTrace.cutPointsText = '';
          state.ritualTrace.cutOrderText = '未切牌（直接展開）';
          stopShufflePhysics();
          if (el.fanConfirmBar) el.fanConfirmBar.classList.add('is-hidden');
          if (el.ritualSummaryCard) el.ritualSummaryCard.classList.add('is-hidden');
          if (el.bottomDeckCard) {
            el.bottomDeckCard.classList.add('is-hidden');
            el.bottomDeckCard.open = false;
          }

          el.connectionHold.classList.remove('is-holding');
          el.connectionHold.classList.add('is-hidden');
          connectionOverlay.classList.add('is-hidden');
          cutStage.classList.add('is-hidden');
          el.cutPiles.classList.add('is-hidden');
          el.cutPiles.innerHTML = '';
          shuffleMeterWrap.classList.add('is-hidden');
          el.deckArena.classList.remove('is-connecting', 'is-cutting', 'is-riffle-merging');
          deckItems.length = 0;
          el.deckLayer.innerHTML = '';

          el.drawnCardsRow.innerHTML = '';
          el.meaningsList.innerHTML = '';
          el.clarifierInput.value = '';
          el.drawnStageSection.classList.add('is-hidden');
          el.interactionSection.classList.add('is-hidden');
          el.readingSection.classList.add('is-hidden');
          el.resetBtn.classList.add('is-hidden');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }

        // 二A、物理洗牌池
        const deckItems = [];
        let topScrambleZ = 100;
        let isShufflingPointerDown = false;
        let lastShufflePt = null;
        let shuffleRafId = null;
        let gatherMode = null;
        let gatherStartedAt = 0;

        let connectionCharge = 0;
        let isHoldingConnection = false;
        let connectionPointerId = null;
        let connectionRafId = null;
        let lastChargeTime = 0;

        function addShuffleStir(amount) {
          state.shuffleStirScore = clamp(state.shuffleStirScore + amount, 0, 100);
          if (!shuffleMeterFill || !shuffleMeterText) return;
          const pct = Math.round(state.shuffleStirScore);
          state.ritualTrace.stirPercent = pct;
          shuffleMeterFill.style.width = `${pct}%`;
          shuffleMeterText.textContent = pct >= 100 ? '能量已充分交融 · 可收牌' : `撥動攪拌 · ${pct}%`;
        }

        function getArenaBounds() {
          const rect = el.deckArena.getBoundingClientRect();
          const halfW = Math.max(120, rect.width / 2 - 52);
          const halfH = Math.max(75, rect.height / 2 - 80);
          const centerY = -(rect.height / 2 - 99);
          return { rect, halfW, halfH, centerY };
        }

        function applyScrambleTransform(item) {
          item.x = Number(item.x.toFixed(1));
          item.y = Number(item.y.toFixed(1));
          item.angle = Number(item.angle.toFixed(1));
          item.el.style.zIndex = String(item.z);
          item.el.style.transform = `translate3d(${item.x.toFixed(1)}px, ${item.y.toFixed(1)}px, 0) rotate(${item.angle.toFixed(1)}deg)`;
        }

        function syncCardOrientation(item) {
          const normalizedAngle = ((item.angle % 360) + 360) % 360;
          item.isReversed = normalizedAngle >= 90 && normalizedAngle <= 270;
        }

        function recordCardHistory(item, action, force = false) {
          const last = item.history[item.history.length - 1];
          if (!force && last && Math.hypot(item.x - last.x, item.y - last.y) < 10 && Math.abs(item.angle - last.angle) < 15) return;
          item.history.push({
            action,
            x: Number(item.x.toFixed(1)),
            y: Number(item.y.toFixed(1)),
            angle: Number(item.angle.toFixed(1)),
            isReversed: Boolean(item.isReversed),
            cutIndex: item.cutIndex ?? null,
            at: Date.now(),
          });
        }

        function stopShufflePhysics() {
          if (shuffleRafId !== null) {
            cancelAnimationFrame(shuffleRafId);
            shuffleRafId = null;
          }
          gatherMode = null;
        }

        function startShufflePhysics() {
          stopShufflePhysics();
          const step = () => {
            if (state.phase !== 'shuffling' && gatherMode !== 'pile') {
              shuffleRafId = null;
              return;
            }

            const { halfW, halfH, centerY } = getArenaBounds();

            if (gatherMode === 'pile') {
              let allSettled = true;
              deckItems.forEach((item) => {
                if (performance.now() < gatherStartedAt + item.gatherDelay) {
                  allSettled = false;
                  return;
                }
                const dx = item.targetX - item.x;
                const dy = item.targetY - item.y;
                const da = item.targetAngle - item.angle;
                item.x += dx * 0.2;
                item.y += dy * 0.2;
                item.angle += da * 0.2;
                syncCardOrientation(item);
                item.vx = 0;
                item.vy = 0;
                item.vAngle = 0;
                if (Math.abs(dx) > 0.6 || Math.abs(dy) > 0.6 || Math.abs(da) > 0.8) {
                  allSettled = false;
                }
                applyScrambleTransform(item);
              });

              if (allSettled) {
                deckItems.forEach((item) => recordCardHistory(item, '收牌', true));
                gatherMode = null;
                enterConnectionStage();
              }
            } else {
              const minSep = 20;
              const minSepSq = minSep * minSep;
              for (let i = 0; i < deckItems.length; i++) {
                const a = deckItems[i];
                for (let j = i + 1; j < deckItems.length; j++) {
                  const b = deckItems[j];
                  const dx = b.x - a.x;
                  if (dx > minSep || dx < -minSep) continue;
                  const dy = b.y - a.y;
                  if (dy > minSep || dy < -minSep) continue;
                  const distSq = dx * dx + dy * dy;
                  if (distSq > 0.01 && distSq < minSepSq) {
                    const dist = Math.sqrt(distSq);
                    const push = ((minSep - dist) / minSep) * 0.32;
                    const nx = dx / dist;
                    const ny = dy / dist;
                    a.vx -= nx * push;
                    a.vy -= ny * push;
                    b.vx += nx * push;
                    b.vy += ny * push;
                  }
                }
              }

              const minY = centerY - halfH;
              const maxY = centerY + halfH;
              deckItems.forEach((item) => {
                item.x += item.vx;
                item.y += item.vy;
                item.angle += item.vAngle;

                item.vx *= 0.9;
                item.vy *= 0.9;
                item.vAngle *= 0.89;

                if (Math.abs(item.vx) < 0.02) item.vx = 0;
                if (Math.abs(item.vy) < 0.02) item.vy = 0;
                if (Math.abs(item.vAngle) < 0.02) item.vAngle = 0;

                if (item.x < -halfW) {
                  item.x = -halfW;
                  item.vx = Math.abs(item.vx) * 0.62;
                  item.vAngle *= -0.5;
                } else if (item.x > halfW) {
                  item.x = halfW;
                  item.vx = -Math.abs(item.vx) * 0.62;
                  item.vAngle *= -0.5;
                }

                if (item.y < minY) {
                  item.y = minY;
                  item.vy = Math.abs(item.vy) * 0.62;
                  item.vAngle *= -0.5;
                } else if (item.y > maxY) {
                  item.y = maxY;
                  item.vy = -Math.abs(item.vy) * 0.62;
                  item.vAngle *= -0.5;
                }

                syncCardOrientation(item);
                applyScrambleTransform(item);
              });
            }

            shuffleRafId = requestAnimationFrame(step);
          };

          shuffleRafId = requestAnimationFrame(step);
        }

        function buildDeckElements(startStacked = false) {
          el.deckLayer.innerHTML = '';
          deckItems.length = 0;
          topScrambleZ = state.remainingDeck.length + 20;

          const { halfW, halfH, centerY } = getArenaBounds();
          state.remainingDeck.forEach((card, idx) => {
            const cardEl = document.createElement('div');
            cardEl.className = 'deck-card';
            cardEl.dataset.cardId = card.id;
            cardEl.innerHTML = `
              <div class="fan-card-pattern">
                <span class="star">✦</span>
                <span class="num">${idx + 1}</span>
              </div>
            `;
            el.deckLayer.appendChild(cardEl);

            let item = cardStates.get(card.id);
            if (!item) {
              const angle = startStacked && Math.random() < 0.5 ? 180 : (startStacked ? 0 : (Math.random() * 36 - 18));
              item = {
                card,
                x: startStacked ? 0 : (Math.random() * 2 - 1) * halfW,
                y: startStacked ? centerY - idx * 0.12 : centerY + (Math.random() * 2 - 1) * halfH,
                angle,
                isReversed: false,
                history: [],
                cutIndex: null,
                cutOrientationLabel: '',
              };
              cardStates.set(card.id, item);
              syncCardOrientation(item);
              recordCardHistory(item, '初始位置', true);
            }

            Object.assign(item, {
              card,
              el: cardEl,
              vx: 0,
              vy: 0,
              vAngle: 0,
              mass: 0.82 + (idx % 5) * 0.08,
              targetX: 0,
              targetY: 0,
              targetAngle: 0,
              gatherDelay: 0,
              z: idx + 1,
              shuffleZ: idx + 1,
            });
            deckItems.push(item);
            applyScrambleTransform(item);
          });
        }

        function scrambleBurst() {
          gatherMode = null;
          const { halfW, halfH, centerY } = getArenaBounds();
          const order = fisherYatesShuffle(deckItems.map((_, idx) => idx));

          deckItems.forEach((item, idx) => {
            const targetX = (Math.random() - 0.5) * 2 * halfW;
            const targetY = centerY + (Math.random() - 0.5) * 2 * halfH;
            item.vx += (targetX - item.x) * 0.28 + (Math.random() - 0.5) * 18;
            item.vy += (targetY - item.y) * 0.28 + (Math.random() - 0.5) * 16;
            item.vAngle += (Math.random() - 0.5) * 32 + (Math.random() < 0.3 ? 18 : 0);
            item.z = order[idx] + 1;
            syncCardOrientation(item);
            applyScrambleTransform(item);
            recordCardHistory(item, '大力撥散', true);
          });

          addShuffleStir(28);
        }

        function riffleShuffleDeck() {
          if (state.phase !== 'shuffling' || gatherMode || deckItems.length < 2) return;
          const { halfW, centerY } = getArenaBounds();
          const mid = Math.ceil(deckItems.length / 2);
          const leftHalf = deckItems.slice(0, mid);
          const rightHalf = deckItems.slice(mid);

          const spreadX = Math.min(165, halfW * 0.68);
          leftHalf.forEach((item, i) => {
            item.vx += (-spreadX - item.x) * 0.36;
            item.vy += (centerY + (i - mid / 2) * 1.8 - item.y) * 0.28;
            item.vAngle += -14 * 0.12;
            item.z = i + 1;
          });
          rightHalf.forEach((item, i) => {
            item.vx += (spreadX - item.x) * 0.36;
            item.vy += (centerY + (i - rightHalf.length / 2) * 1.8 - item.y) * 0.28;
            item.vAngle += 14 * 0.12;
            item.z = i + 1;
          });

          const interleaved = [];
          const maxLen = Math.max(leftHalf.length, rightHalf.length);
          for (let i = 0; i < maxLen; i++) {
            if (leftHalf[i]) interleaved.push(leftHalf[i]);
            if (rightHalf[i]) interleaved.push(rightHalf[i]);
          }

          deckItems.length = 0;
          state.remainingDeck = [];
          interleaved.forEach((item, idx) => {
            item.z = idx + 1;
            item.shuffleZ = idx + 1;
            deckItems.push(item);
            state.remainingDeck.push(item.card);
            const numEl = item.el.querySelector('.num');
            if (numEl) numEl.textContent = String(idx + 1);
            el.deckLayer.appendChild(item.el);
          });

          setTimeout(() => {
            if (state.phase !== 'shuffling' || gatherMode) return;
            interleaved.forEach((item, idx) => {
              const waveDelay = Math.floor(idx / 4) * 14;
              setTimeout(() => {
                if (state.phase !== 'shuffling' || gatherMode) return;
                const sideOffset = idx % 2 === 0 ? -18 : 18;
                item.vx += (sideOffset - item.x) * 0.34;
                item.vy += (centerY + (idx - interleaved.length / 2) * 0.35 - item.y) * 0.3;
                item.vAngle += (idx % 2 === 0 ? 1 : -1) * 4;
                syncCardOrientation(item);
                recordCardHistory(item, '交錯洗牌', true);
              }, waveDelay);
            });
          }, 260);

          state.ritualTrace.riffleCount += 1;
          addShuffleStir(18);
        }

        function partialFlipMiddle() {
          if (state.phase !== 'shuffling' || gatherMode || deckItems.length < 3) return;
          const len = deckItems.length;
          const start = Math.floor(len / 3);
          const end = Math.floor((len * 2) / 3);

          for (let i = start; i < end; i++) {
            const item = deckItems[i];
            if (!item) continue;
            item.angle = Number((item.angle + 180).toFixed(1));
            item.vAngle += (i % 2 === 0 ? 1 : -1) * 14;
            syncCardOrientation(item);
            applyScrambleTransform(item);
            recordCardHistory(item, '局部翻面', true);
          }

          state.ritualTrace.partialFlipCount += 1;
          addShuffleStir(12);
        }

        function enterShuffleStage() {
          ensureRitualUI();
          state.phase = 'shuffling';
          state.shuffleStirScore = 0;
          addShuffleStir(0);
          shuffleMeterWrap.classList.remove('is-hidden');

          el.deckArena.classList.add('is-shuffling');
          el.deckArena.classList.remove('is-fanning', 'is-connecting', 'is-cutting', 'is-riffle-merging');
          el.shuffleControls.classList.remove('is-hidden');
          connectionOverlay.classList.add('is-hidden');
          el.connectionHold.classList.add('is-hidden');
          cutStage.classList.add('is-hidden');
          el.cutPiles.classList.add('is-hidden');
          el.cutPiles.innerHTML = '';
          el.scrambleBurstBtn.disabled = false;
          if (el.riffleShuffleBtn) el.riffleShuffleBtn.disabled = false;
          if (el.partialFlipBtn) el.partialFlipBtn.disabled = false;
          el.quickFinishShuffleBtn.disabled = false;
          el.fanNavBtns.classList.add('is-hidden');
          el.drawDropzone.classList.add('is-hidden');
          el.fanFooter.classList.add('is-hidden');
          el.stageInstruction.textContent = '在牌桌上滑動、畫圈或拖曳撥散全部 78 張牌，自由攪拌順序與正逆位能量';

          requestAnimationFrame(() => {
            buildDeckElements(false);
            startShufflePhysics();
          });
        }

        function pushNearbyCards(clientX, clientY, moveDx, moveDy, isPressed) {
          gatherMode = null;
          const { rect } = getArenaBounds();
          const px = clientX - rect.left - rect.width / 2;
          const py = clientY - rect.bottom + 99;
          const pushRadius = isPressed ? 98 : 80;
          const clampedDx = clamp(moveDx, -38, 38);
          const clampedDy = clamp(moveDy, -38, 38);
          const speed = Math.hypot(clampedDx, clampedDy);

          deckItems.forEach((item) => {
            const dx = item.x - px;
            const dy = item.y - py;
            const dist = Math.hypot(dx, dy);

            if (dist < pushRadius) {
              const falloff = 1 - dist / pushRadius;
              const safeDist = Math.max(dist, 12);
              const nx = dx / safeDist;
              const ny = dy / safeDist;
              const tx = -ny;
              const ty = nx;
              const swirl = (tx * clampedDx + ty * clampedDy) * 0.08 * falloff;

              const radialStrength = ((isPressed ? 6.8 : 4.4) * falloff) / item.mass;
              const swipeStrength = ((isPressed ? 0.34 : 0.22) * falloff) / item.mass;
              item.vx += nx * radialStrength + clampedDx * swipeStrength + tx * swirl;
              item.vy += ny * radialStrength + clampedDy * swipeStrength + ty * swirl;

              const cross = nx * clampedDy - ny * clampedDx;
              item.vAngle += cross * 0.48 * falloff;

              item.z = ++topScrambleZ;
              recordCardHistory(item, '使用者撥動');
            }
          });

          addShuffleStir(speed * (isPressed ? 0.16 : 0.09));
        }

        function gatherAndFinishShuffle() {
          if (state.phase !== 'shuffling') return;
          ensureRitualUI();
          state.phase = 'gathering';
          shuffleMeterWrap.classList.add('is-hidden');

          const shuffledItems = deckItems
            .map((item, index) => {
              item.shuffleZ = item.z;
              item.shuffleAngle = item.angle;
              syncCardOrientation(item);
              return { item, index };
            })
            .sort((a, b) => a.item.x - b.item.x || a.item.y - b.item.y || a.index - b.index)
            .map(({ item }) => item);
          const { centerY } = getArenaBounds();

          deckItems.length = 0;
          state.remainingDeck = [];

          shuffledItems.forEach((item, idx) => {
            deckItems.push(item);
            state.remainingDeck.push(item.card);
            const numEl = item.el.querySelector('.num');
            if (numEl) numEl.textContent = String(idx + 1);

            item.targetX = 0;
            item.targetY = centerY - idx * 0.12;
            item.targetAngle = item.angle;
            item.gatherDelay = idx * 11;
            item.z = idx + 1;
            el.deckLayer.appendChild(item.el);
            recordCardHistory(item, '由左至右收牌', true);
          });

          gatherStartedAt = performance.now();
          gatherMode = 'pile';
          el.shuffleControls.classList.add('is-hidden');
          el.scrambleBurstBtn.disabled = true;
          if (el.riffleShuffleBtn) el.riffleShuffleBtn.disabled = true;
          if (el.partialFlipBtn) el.partialFlipBtn.disabled = true;
          el.quickFinishShuffleBtn.disabled = true;
          el.stageInstruction.textContent = '牌疊正由左至右收攏整理，接著請長按牌疊建立連結';
        }

        function updateConnectionVisual() {
          if (!holdProgressRing || !holdPctLabel) return;
          const pct = Math.round(clamp(connectionCharge, 0, 1) * 100);
          el.connectionHold.style.setProperty('--progress', String(clamp(connectionCharge, 0, 1)));
          holdPctLabel.textContent = `${pct}%`;
        }

        function runConnectionChargeLoop() {
          if (connectionRafId !== null) return;
          lastChargeTime = performance.now();

          const tick = (now) => {
            const dt = Math.min(0.05, (now - lastChargeTime) / 1000);
            lastChargeTime = now;

            if (state.phase !== 'connecting') {
              connectionRafId = null;
              return;
            }

            if (isHoldingConnection) {
              connectionCharge = Math.min(1, connectionCharge + dt / 1.5);
            } else if (connectionCharge > 0) {
              connectionCharge = Math.max(0, connectionCharge - dt * 0.45);
            }

            updateConnectionVisual();

            if (connectionCharge >= 1) {
              isHoldingConnection = false;
              connectionPointerId = null;
              connectionRafId = null;
              el.connectionHold.classList.remove('is-holding');
              completeConnection();
              return;
            }

            if (isHoldingConnection || connectionCharge > 0) {
              connectionRafId = requestAnimationFrame(tick);
            } else {
              connectionRafId = null;
            }
          };

          connectionRafId = requestAnimationFrame(tick);
        }

        function stopConnectionCharge() {
          isHoldingConnection = false;
          connectionPointerId = null;
          connectionCharge = 0;
          if (connectionRafId !== null) {
            cancelAnimationFrame(connectionRafId);
            connectionRafId = null;
          }
          updateConnectionVisual();
        }

        function enterConnectionStage() {
          ensureRitualUI();
          gatherMode = null;
          state.phase = 'connecting';
          connectionCharge = 0;
          isHoldingConnection = false;
          updateConnectionVisual();

          if (state.question) {
            connectionQuestionHint.textContent = `默念提問：${state.question}`;
            connectionQuestionHint.classList.remove('is-hidden');
          } else {
            connectionQuestionHint.classList.add('is-hidden');
          }

          el.deckArena.classList.add('is-connecting');
          connectionOverlay.classList.remove('is-hidden');
          el.connectionHold.classList.remove('is-hidden');
          el.stageInstruction.textContent = '將游標或手指按住牌疊約 1.5 秒，讓心念與牌組建立連結';
        }

        function completeConnection() {
          if (state.phase !== 'connecting') return;
          ensureRitualUI();
          state.phase = 'cutting';
          el.connectionHold.classList.add('is-hidden');
          connectionOverlay.classList.add('is-hidden');
          el.deckArena.classList.remove('is-connecting');
          el.deckArena.classList.add('is-cutting');
          cutStage.classList.remove('is-hidden');
          el.cutPiles.classList.remove('is-hidden');
          el.stageInstruction.textContent = '依直覺選擇三疊的重組次序；完成後會保留牌面方向並輕柔交錯';
          renderCutPiles();
        }

        function renderCutPiles() {
          ensureRitualUI();
          const pileSize = Math.ceil(deckItems.length / 3);
          const labels = ['左疊', '中疊', '右疊'];
          const groups = [
            deckItems.slice(0, pileSize),
            deckItems.slice(pileSize, pileSize * 2),
            deckItems.slice(pileSize * 2),
          ];
          const selectedOrder = [];
          const cutPoint1 = pileSize;
          const cutPoint2 = Math.min(deckItems.length, pileSize * 2);
          const cutPointsText = `第 ${cutPoint1} 張、第 ${cutPoint2} 張處切開`;
          state.ritualTrace.cutPointsText = cutPointsText;
          cutOrderBar.textContent = `切點：${cutPointsText} ｜ 請點選三疊決定重組次序`;
          skipCutBtn.disabled = false;

          el.cutPiles.innerHTML = '';
          groups.forEach((group, index) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'cut-pile';
            button.dataset.pileIndex = String(index);
            button.style.animationDelay = `${index * 90}ms`;
            button.innerHTML = `<span class="cut-pile-stack" aria-hidden="true"></span><span class="cut-pile-label">${labels[index]}</span><span class="cut-pile-count">${group.length} 張</span>`;
            button.addEventListener('click', () => {
              if (button.disabled || state.phase !== 'cutting') return;
              selectedOrder.push(index);
              button.disabled = true;
              button.classList.add('is-selected');
              button.querySelector('.cut-pile-label').textContent = `第 ${selectedOrder.length} 疊`;
              const orderText = selectedOrder.map((i) => labels[i]).join(' → ');
              cutOrderBar.textContent = `切點：${cutPointsText} ｜ 重組順序：${orderText}`;

              if (selectedOrder.length === groups.length) {
                state.ritualTrace.cutOrderText = orderText;
                skipCutBtn.disabled = true;
                const reorderedItems = [];
                const pileOffsets = new Map(selectedOrder.map((pileIndex) => [pileIndex, 0]));
                let hasMoreCards = true;
                while (hasMoreCards) {
                  hasMoreCards = false;
                  selectedOrder.forEach((pileIndex) => {
                    const offset = pileOffsets.get(pileIndex);
                    const item = groups[pileIndex][offset];
                    if (!item) return;
                    reorderedItems.push(item);
                    pileOffsets.set(pileIndex, offset + 1);
                    hasMoreCards = true;
                  });
                }

                groups.forEach((grp, gIdx) => {
                  grp.forEach((it) => {
                    it.el.dataset.cutPile = String(gIdx);
                  });
                });

                deckItems.length = 0;
                reorderedItems.forEach((item, itemIndex) => {
                  item.z = itemIndex + 1;
                  deckItems.push(item);
                  state.remainingDeck[itemIndex] = item.card;
                  item.cutIndex = itemIndex + 1;
                  item.cutOrientationLabel = `第 ${item.cutIndex} 張（${item.isReversed ? '逆' : '正'}）`;
                  recordCardHistory(item, '三疊切牌重組', true);
                  const numEl = item.el.querySelector('.num');
                  if (numEl) numEl.textContent = String(itemIndex + 1);
                });

                cutOrderBar.textContent = `正在交錯重組：${orderText}`;
                el.deckArena.classList.add('is-riffle-merging');

                setTimeout(() => {
                  el.deckArena.classList.remove('is-riffle-merging');
                  deckItems.forEach((it) => delete it.el.dataset.cutPile);
                  cutStage.classList.add('is-hidden');
                  el.cutPiles.classList.add('is-hidden');
                  el.deckArena.classList.remove('is-cutting');
                  enterFanStage(true);
                }, 450);
              }
            });
            el.cutPiles.appendChild(button);
          });
        }

        function initShuffleListeners() {
          ensureRitualUI();

          el.deckArena.addEventListener('pointerdown', (e) => {
            if (state.phase !== 'shuffling') return;
            isShufflingPointerDown = true;
            lastShufflePt = { x: e.clientX, y: e.clientY };
            el.deckArena.setPointerCapture(e.pointerId);
            pushNearbyCards(e.clientX, e.clientY, 0, 0, true);
          });

          el.deckArena.addEventListener('pointermove', (e) => {
            if (state.phase !== 'shuffling') return;
            const prev = lastShufflePt || { x: e.clientX, y: e.clientY };
            const dx = e.clientX - prev.x;
            const dy = e.clientY - prev.y;
            lastShufflePt = { x: e.clientX, y: e.clientY };

            if (Math.hypot(dx, dy) > 1.5) {
              pushNearbyCards(e.clientX, e.clientY, dx, dy, isShufflingPointerDown);
            }
          });

          const endShuffleDrag = () => {
            isShufflingPointerDown = false;
            lastShufflePt = null;
          };
          el.deckArena.addEventListener('pointerup', endShuffleDrag);
          el.deckArena.addEventListener('pointercancel', endShuffleDrag);

          el.scrambleBurstBtn.addEventListener('click', scrambleBurst);
          if (el.riffleShuffleBtn) el.riffleShuffleBtn.addEventListener('click', riffleShuffleDeck);
          if (el.partialFlipBtn) el.partialFlipBtn.addEventListener('click', partialFlipMiddle);
          el.quickFinishShuffleBtn.addEventListener('click', gatherAndFinishShuffle);

          el.connectionHold.addEventListener('pointerdown', (event) => {
            if (state.phase !== 'connecting') return;
            event.preventDefault();
            isHoldingConnection = true;
            connectionPointerId = event.pointerId;
            el.connectionHold.setPointerCapture(event.pointerId);
            el.connectionHold.classList.add('is-holding');
            runConnectionChargeLoop();
          });

          const releaseConnectionHold = (event) => {
            if (connectionPointerId === null || (event && event.pointerId !== connectionPointerId)) return;
            isHoldingConnection = false;
            connectionPointerId = null;
            el.connectionHold.classList.remove('is-holding');
            if (state.phase === 'connecting' && connectionCharge > 0) {
              runConnectionChargeLoop();
            }
          };
          el.connectionHold.addEventListener('pointerup', releaseConnectionHold);
          el.connectionHold.addEventListener('pointercancel', releaseConnectionHold);
          el.connectionHold.addEventListener('lostpointercapture', releaseConnectionHold);
        }

        // 二B、扇形牌列與抽牌
        function enterFanStage(animateUnfurl = true) {
          ensureRitualUI();
          state.phase = 'fanning';
          state.hoveredCardId = null;
          shuffleMeterWrap.classList.add('is-hidden');
          connectionOverlay.classList.add('is-hidden');
          cutStage.classList.add('is-hidden');

          el.deckArena.classList.remove('is-shuffling', 'is-connecting', 'is-cutting', 'is-riffle-merging');
          el.deckArena.classList.add('is-fanning');
          el.shuffleControls.classList.add('is-hidden');
          el.fanNavBtns.classList.remove('is-hidden');
          el.drawDropzone.classList.remove('is-hidden');
          el.fanFooter.classList.remove('is-hidden');
          el.stageInstruction.innerHTML =
            '左右撥動瀏覽全部 78 張牌 · <strong>向上拖拉</strong> 或 <strong>點擊牌卡</strong> 即可抽出並翻開';

          state.fanCenterIndex = Math.max(0, (deckItems.length - 1) / 2);
          deckItems.forEach((item, index) => {
            if (item.cutIndex === null) {
              item.cutIndex = index + 1;
              item.cutOrientationLabel = `第 ${item.cutIndex} 張（${item.isReversed ? '逆' : '正'}）`;
            }
          });

          if (deckItems.length === 0) {
            el.fanRangeLabel.textContent = '已抽完';
            return;
          }

          if (animateUnfurl) {
            const center = state.fanCenterIndex;
            state.isDrawingLock = true;

            deckItems.forEach((item, i) => {
              const absOffset = Math.abs(i - center);
              item.el.style.zIndex = String(100 - Math.round(absOffset));
              item.el.style.opacity = absOffset <= 18 ? '1' : '0';
              item.el.style.transform = 'translate3d(0px, 0px, 0) rotate(0deg)';
            });

            void el.deckLayer.offsetWidth;
            requestAnimationFrame(() => {
              deckItems.forEach((item, i) => {
                const absOffset = Math.abs(i - center);
                item.el.classList.add('is-unfurling');
                item.el.style.transitionDelay = `${Math.min(Math.round(absOffset), 18) * 14}ms`;
              });
              updateFanTransforms();
              syncScrubberFromCenter();

              setTimeout(() => {
                deckItems.forEach((item) => {
                  item.el.classList.remove('is-unfurling');
                  item.el.style.transitionDelay = '';
                });
                state.isDrawingLock = false;
              }, 920);
            });
          } else {
            updateFanTransforms();
            syncScrubberFromCenter();
          }
        }

        function updateFanTransforms() {
          const total = deckItems.length;
          if (!total) {
            el.fanRangeLabel.textContent = '已抽完';
            return;
          }

          state.fanCenterIndex = clamp(state.fanCenterIndex, 0, total - 1);
          const center = state.fanCenterIndex;
          const angleStep = window.innerWidth <= 768 ? 4.4 : 3.6;

          let minVisible = total;
          let maxVisible = 0;

          for (let i = 0; i < total; i++) {
            const item = deckItems[i];
            const cardEl = item.el;
            if (cardEl.classList.contains('is-dragging') || cardEl.classList.contains('is-drawing-fly')) continue;

            const offset = i - center;
            const absOffset = Math.abs(offset);

            if (absOffset > 18) {
              cardEl.classList.remove('is-hovered');
              cardEl.style.opacity = '0';
              cardEl.style.pointerEvents = 'none';
              cardEl.style.transform = `translate3d(${(offset * 20).toFixed(1)}px, 0px, 0) scale(0.85)`;
              continue;
            }

            minVisible = Math.min(minVisible, i + 1);
            maxVisible = Math.max(maxVisible, i + 1);

            const isHovered = state.hoveredCardId === item.card.id;
            const isPending = state.pendingCardId === item.card.id;
            cardEl.classList.toggle('is-hovered', isHovered && !isPending);
            cardEl.classList.toggle('is-pending', isPending);

            const angle = offset * angleStep;
            const liftY = isPending ? 36 : isHovered ? 12 : 0;
            const arcDrop = Math.pow(absOffset, 1.55) * 0.85 - liftY;
            const opacity = absOffset > 14 ? clamp(1 - (absOffset - 14) / 4, 0, 1) : 1;

            cardEl.style.opacity = String(opacity);
            cardEl.style.pointerEvents = 'auto';
            cardEl.style.zIndex = isPending ? '220' : isHovered ? '160' : String(100 - Math.round(absOffset));
            cardEl.style.transform = `translate3d(0px, ${arcDrop.toFixed(1)}px, 0) rotate(${angle.toFixed(2)}deg)${isPending ? ' scale(1.06)' : ''}`;
          }

          if (minVisible <= maxVisible) {
            el.fanRangeLabel.textContent = `${minVisible} – ${maxVisible} / ${total}`;
          }
        }

        function syncScrubberFromCenter() {
          const total = deckItems.length;
          if (total <= 1) {
            el.fanScrubber.value = '50';
            return;
          }
          const pct = (state.fanCenterIndex / (total - 1)) * 100;
          el.fanScrubber.value = String(Math.round(pct));
        }

        function selectPendingCard(cardId) {
          if (state.isDrawingLock || state.phase !== 'fanning') return;
          if (state.pendingCardId === cardId) {
            confirmPendingDraw();
            return;
          }
          const foundIndex = deckItems.findIndex((item) => item.card?.id === cardId);
          if (foundIndex === -1) return;
          state.pendingCardId = cardId;
          if (el.fanConfirmText) {
            el.fanConfirmText.textContent = `已半升起第 ${foundIndex + 1} 張牌，確定要抽出翻開嗎？`;
          }
          if (el.fanConfirmBar) el.fanConfirmBar.classList.remove('is-hidden');
          updateFanTransforms();
        }

        function cancelPendingDraw() {
          state.pendingCardId = null;
          if (el.fanConfirmBar) el.fanConfirmBar.classList.add('is-hidden');
          if (state.phase === 'fanning') updateFanTransforms();
        }

        function confirmPendingDraw() {
          const cardId = state.pendingCardId;
          if (!cardId) return;
          state.pendingCardId = null;
          if (el.fanConfirmBar) el.fanConfirmBar.classList.add('is-hidden');
          drawSpecificCard(cardId);
        }

        function initFanListeners() {
          let pointerState = null;

          el.deckArena.addEventListener('pointerover', (e) => {
            if (state.phase !== 'fanning' || pointerState) return;
            const cardEl = e.target.closest('.deck-card');
            const nextId = cardEl ? cardEl.dataset.cardId : null;
            if (nextId !== state.hoveredCardId) {
              state.hoveredCardId = nextId;
              updateFanTransforms();
            }
          });

          el.deckArena.addEventListener('pointerleave', () => {
            if (state.hoveredCardId !== null) {
              state.hoveredCardId = null;
              if (state.phase === 'fanning') updateFanTransforms();
            }
          });

          el.deckArena.addEventListener('pointerdown', (e) => {
            if (state.phase !== 'fanning' || state.isDrawingLock) return;
            const targetCard = e.target.closest('.deck-card');
            if (targetCard) {
              state.hoveredCardId = targetCard.dataset.cardId;
            }
            pointerState = {
              id: e.pointerId,
              startX: e.clientX,
              startY: e.clientY,
              startCenter: state.fanCenterIndex,
              targetCard,
              mode: null,
              lastDy: 0,
            };
            el.deckArena.setPointerCapture(e.pointerId);
          });

          el.deckArena.addEventListener('pointermove', (e) => {
            if (state.phase !== 'fanning' || !pointerState || e.pointerId !== pointerState.id) return;
            const dx = e.clientX - pointerState.startX;
            const dy = e.clientY - pointerState.startY;
            const upThreshold = window.innerWidth <= 768 ? -28 : -20;
            const slopeRatio = window.innerWidth <= 768 ? 1.45 : 1.15;

            if (!pointerState.mode) {
              if (pointerState.targetCard && dy < upThreshold && Math.abs(dy) > Math.abs(dx) * slopeRatio) {
                pointerState.mode = 'draw-drag';
                pointerState.targetCard.classList.remove('is-hovered');
                pointerState.targetCard.classList.add('is-dragging');
              } else if (Math.abs(dx) > 8) {
                pointerState.mode = 'pan';
              }
            }

            if (pointerState.mode === 'pan') {
              const total = deckItems.length;
              const sensitivity = window.innerWidth <= 768 ? 0.045 : 0.036;
              state.fanCenterIndex = clamp(pointerState.startCenter - dx * sensitivity, 0, Math.max(0, total - 1));
              updateFanTransforms();
              syncScrubberFromCenter();
            } else if (pointerState.mode === 'draw-drag' && pointerState.targetCard) {
              pointerState.lastDy = dy;
              pointerState.targetCard.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(1.08)`;
              el.drawDropzone.classList.toggle('is-active', dy < -68);
            }
          });

          const handleFanPointerEnd = (e) => {
            if (state.phase !== 'fanning' || !pointerState || e.pointerId !== pointerState.id) return;
            const { mode, targetCard, startX, startY, lastDy } = pointerState;
            const totalDist = Math.hypot(e.clientX - startX, e.clientY - startY);
            pointerState = null;
            el.drawDropzone.classList.remove('is-active');

            if (mode === 'draw-drag' && targetCard) {
              targetCard.classList.remove('is-dragging');
              if (lastDy < -68) {
                selectPendingCard(targetCard.dataset.cardId);
              } else {
                updateFanTransforms();
              }
              return;
            }

            if (!mode && totalDist < 8 && targetCard) {
              selectPendingCard(targetCard.dataset.cardId);
            }
          };

          el.deckArena.addEventListener('pointerup', handleFanPointerEnd);
          el.deckArena.addEventListener('pointercancel', handleFanPointerEnd);

          el.deckArena.addEventListener(
            'wheel',
            (e) => {
              if (state.phase !== 'fanning' || deckItems.length <= 1) return;
              e.preventDefault();
              const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
              state.fanCenterIndex = clamp(state.fanCenterIndex + delta * 0.012, 0, deckItems.length - 1);
              updateFanTransforms();
              syncScrubberFromCenter();
            },
            { passive: false }
          );

          el.fanPrevBtn.addEventListener('click', () => {
            state.fanCenterIndex = clamp(state.fanCenterIndex - 5, 0, Math.max(0, deckItems.length - 1));
            updateFanTransforms();
            syncScrubberFromCenter();
          });

          el.fanNextBtn.addEventListener('click', () => {
            state.fanCenterIndex = clamp(state.fanCenterIndex + 5, 0, Math.max(0, deckItems.length - 1));
            updateFanTransforms();
            syncScrubberFromCenter();
          });

          el.fanScrubber.addEventListener('input', () => {
            const total = deckItems.length;
            if (total <= 1) return;
            state.fanCenterIndex = (Number(el.fanScrubber.value) / 100) * (total - 1);
            updateFanTransforms();
          });

          if (el.fanConfirmDrawBtn) el.fanConfirmDrawBtn.addEventListener('click', confirmPendingDraw);
          if (el.fanCancelDrawBtn) el.fanCancelDrawBtn.addEventListener('click', cancelPendingDraw);
        }

        // 三、抽牌、留牌列、雙向解讀與補抽
        function drawSpecificCard(cardId, followUp = '') {
          if (state.isDrawingLock || state.remainingDeck.length === 0) return;
          const idx = state.remainingDeck.findIndex((c) => c.id === cardId);
          if (idx === -1) return;

          const card = state.remainingDeck[idx];
          const cardState = cardStates.get(card.id);
          if (!cardState) return;
          state.isDrawingLock = true;
          state.remainingDeck.splice(idx, 1);
          const isReversed = cardState.isReversed;
          const orderNum = state.drawnCards.length + 1;

          let roleLabel = '';
          if (orderNum === 1) {
            roleLabel = '第 1 張 · 核心牌';
          } else if (followUp) {
            roleLabel = `第 ${orderNum} 張 · 補充牌（${followUp}）`;
          } else {
            roleLabel = `第 ${orderNum} 張 · 補充牌`;
          }

          const entry = {
            card,
            isReversed,
            roleLabel,
            followUp,
            cutIndex: cardState.cutIndex,
            cutOrientationLabel: cardState.cutOrientationLabel,
            history: Array.isArray(cardState.history) ? cardState.history.slice() : [],
          };
          state.drawnCards.push(entry);

          el.drawnStageSection.classList.remove('is-hidden');
          el.readingSection.classList.remove('is-hidden');

          appendDrawnCardSlot(entry, orderNum - 1);
          appendMeaningCard(entry, orderNum - 1);
          updateRitualSummary();
          updateBottomDeckCard();

          const itemIdx = deckItems.findIndex((item) => item.card.id === cardId);
          const removeFromFan = () => {
            if (itemIdx !== -1) {
              const foundIdx = deckItems.findIndex((item) => item.card.id === cardId);
              if (foundIdx !== -1) {
                const [removedItem] = deckItems.splice(foundIdx, 1);
                if (removedItem && removedItem.el.parentNode) {
                  removedItem.el.parentNode.removeChild(removedItem.el);
                }
                if (state.phase === 'fanning') {
                  updateFanTransforms();
                  syncScrubberFromCenter();
                }
              }
            }
            state.isDrawingLock = false;
          };

          if (itemIdx !== -1 && state.phase === 'fanning' && deckItems[itemIdx].el.parentNode) {
            const flyingEl = deckItems[itemIdx].el;
            flyingEl.classList.remove('is-hovered', 'is-dragging');
            flyingEl.classList.add('is-drawing-fly');
            setTimeout(removeFromFan, 210);
          } else {
            removeFromFan();
            setTimeout(() => {
              state.isDrawingLock = false;
            }, 120);
          }
        }

        function attachCardArtwork(cardFace, cardFaceArt, card, options = {}) {
          const extensions = ['webp', 'png', 'jpg'];
          let extensionIndex = 0;
          const image = document.createElement('img');
          image.className = 'card-artwork-img';
          image.alt = card.name;
          if (options.lazy) image.loading = 'lazy';
          image.decoding = 'async';
          image.onload = () => {
            cardFace.classList.add('has-artwork');
            if (options.meaningCard) options.meaningCard.classList.add('has-artwork');
          };
          image.onerror = () => {
            extensionIndex += 1;
            if (extensionIndex < extensions.length) {
              image.src = `images/cards/${card.id}.${extensions[extensionIndex]}`;
            } else {
              image.remove();
            }
          };
          image.src = `images/cards/${card.id}.${extensions[0]}`;
          cardFaceArt.insertBefore(image, cardFaceArt.firstChild);
        }

        function appendDrawnCardSlot(entry, index) {
          const { card, isReversed, roleLabel } = entry;
          const slot = document.createElement('div');
          slot.className = 'drawn-card-slot';
          slot.dataset.meaningTarget = `meaning-${index}`;
          slot.title = '點擊跳至下方牌義解讀';

          slot.innerHTML = `
            <div class="card-flip-wrap">
              <div class="card-flip-inner">
                <div class="card-back-face">
                  <div class="fan-card-pattern">
                    <span class="star">✦</span>
                  </div>
                </div>
                <div class="card-face ${isReversed ? 'is-reversed' : ''}">
                  <div class="card-face-art">
                    <div class="card-overlay-top">
                      <span class="card-roman">${escapeHtml(card.roman)}</span>
                    </div>
                    <div class="card-fallback-emblem">
                      ${getSuitSvg(card.suit)}
                    </div>
                    <div class="card-overlay-bottom">
                      <span class="card-name-zh">${escapeHtml(card.name)}</span>
                      <span class="card-name-en">${escapeHtml(card.nameEn)}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div class="drawn-card-caption">
              <span class="orientation-pill ${isReversed ? 'reversed' : 'upright'}">
                ${isReversed ? '逆位' : '正位'}
              </span>
              <span class="role-label">${escapeHtml(entry.cutOrientationLabel || '')}</span>
              <span class="role-label">${escapeHtml(roleLabel)}</span>
            </div>
          `;

          const flipWrap = slot.querySelector('.card-flip-wrap');
          if (flipWrap) {
            flipWrap.title = '點擊放大細看牌面';
            flipWrap.addEventListener('click', (e) => {
              e.stopPropagation();
              openCardZoomModal(entry);
            });
          }

          slot.addEventListener('click', () => {
            const target = document.getElementById(`meaning-${index}`);
            if (!target) return;
            target.scrollIntoView({ behavior: 'smooth', block: 'center' });
            target.classList.add('is-highlighted');
            setTimeout(() => target.classList.remove('is-highlighted'), 1400);
          });

          el.drawnCardsRow.appendChild(slot);

          const cardFace = slot.querySelector('.card-face');
          const cardFaceArt = slot.querySelector('.card-face-art');
          if (cardFace && cardFaceArt) attachCardArtwork(cardFace, cardFaceArt, card);

          requestAnimationFrame(() => {
            setTimeout(() => {
              const inner = slot.querySelector('.card-flip-inner');
              if (inner) inner.classList.add('is-flipped');
            }, 60);
          });
        }

        function appendMeaningCard(entry, index) {
          const { card, isReversed, roleLabel, cutOrientationLabel } = entry;
          const article = document.createElement('article');
          article.className = 'meaning-card';
          article.id = `meaning-${index}`;

          const keywordsHtml = (card.keywords || [])
            .map((kw) => `<span class="keyword-tag">${escapeHtml(kw)}</span>`)
            .join('');

          const uprightTagsHtml = (card.upright?.tags || [])
            .map((tag) => `<span class="keyword-tag">${escapeHtml(tag)}</span>`)
            .join('');

          const reversedTagsHtml = (card.reversed?.tags || [])
            .map((tag) => `<span class="keyword-tag">${escapeHtml(tag)}</span>`)
            .join('');

          const symbolsHtml = Array.isArray(card.imagery?.symbols)
            ? card.imagery.symbols
                .map(
                  ([sym, desc]) =>
                    `<div class="symbol-item"><strong>${escapeHtml(sym || '')}：</strong><span>${escapeHtml(desc || '')}</span></div>`
                )
                .join('')
            : '';

          const courtRoleHtml = card.courtRole
            ? `<span class="meaning-suit-meta">${escapeHtml(card.courtRole)}</span>`
            : '';

          article.innerHTML = `
            <div class="meaning-top">
              <div class="meaning-title-group">
                <span class="meaning-role">${escapeHtml(roleLabel)}</span>
                <h3 class="meaning-name">
                  <span>${escapeHtml(card.name)}</span>
                  <span class="meaning-name-en">${escapeHtml(card.nameEn)}</span>
                  <span class="orientation-pill ${isReversed ? 'reversed' : 'upright'}">
                    本次抽出：${isReversed ? '逆位' : '正位'}
                  </span>
                </h3>
              </div>
              <div class="meaning-meta-right">
                ${courtRoleHtml}
                <span class="meaning-suit-meta">${escapeHtml(card.suitLabel)} · ${escapeHtml(card.element)}元素</span>
              </div>
            </div>

            <div class="meaning-reading-layout">
              <aside class="meaning-card-visual" aria-label="${escapeHtml(card.name)}牌面">
                <div class="meaning-visual-card">
                  <div class="card-face ${isReversed ? 'is-reversed' : ''}">
                    <div class="card-face-art">
                      <div class="card-overlay-top"><span class="card-roman">${escapeHtml(card.roman)}</span></div>
                      <div class="card-fallback-emblem">${getSuitSvg(card.suit)}</div>
                      <div class="card-overlay-bottom">
                        <span class="card-name-zh">${escapeHtml(card.name)}</span>
                        <span class="card-name-en">${escapeHtml(card.nameEn)}</span>
                      </div>
                    </div>
                  </div>
                </div>
                <span class="orientation-pill ${isReversed ? 'reversed' : 'upright'}">${isReversed ? '逆位' : '正位'}</span>
                <span class="meaning-card-position">${escapeHtml(cutOrientationLabel || '')}</span>
                <p class="artwork-interpret-note">插圖為原創風格詮釋；『畫面解析』描述的是傳統韋特牌面。</p>
              </aside>

              <div class="meaning-content">
                <div class="keywords-row">${keywordsHtml}</div>
                <p class="card-summary">${escapeHtml(card.summary || '')}</p>

                ${
                  card.imagery?.scene || symbolsHtml
                    ? `<div class="imagery-block">
                        ${card.imagery?.scene ? `<p class="imagery-scene"><strong>畫面解析：</strong>${escapeHtml(card.imagery.scene)}</p>` : ''}
                        ${symbolsHtml ? `<div class="symbols-grid">${symbolsHtml}</div>` : ''}
                      </div>`
                    : ''
                }

                <div class="dual-meanings-grid">
                  <div class="meaning-box upright-box ${!isReversed ? 'is-drawn-active' : ''}">
                    <div class="meaning-box-head">
                      <span class="box-title">正位</span>
                      <span class="status-badge ${!isReversed ? 'drawn' : 'ref'}">
                        ${!isReversed ? '本次抽出' : '對照參考'}
                      </span>
                    </div>
                    ${uprightTagsHtml ? `<div class="keywords-row">${uprightTagsHtml}</div>` : ''}
                    <p>${escapeHtml(card.upright?.meaning || '')}</p>
                  </div>

                  <div class="meaning-box reversed-box ${isReversed ? 'is-drawn-active' : ''}">
                    <div class="meaning-box-head">
                      <span class="box-title">逆位</span>
                      <span class="status-badge ${isReversed ? 'drawn' : 'ref'}">
                        ${isReversed ? '本次抽出' : '對照參考'}
                      </span>
                    </div>
                    ${reversedTagsHtml ? `<div class="keywords-row">${reversedTagsHtml}</div>` : ''}
                    <p>${escapeHtml(card.reversed?.meaning || '')}</p>
                  </div>
                </div>

                ${
                  Array.isArray(entry.history) && entry.history.length
                    ? `<details class="card-history-details">
                        <summary>移動與正逆紀錄（共 ${entry.history.length} 筆軌跡）</summary>
                        <ol class="card-history-list">
                          ${entry.history
                            .map((h) => {
                              const ori = h.isReversed ? '逆位' : '正位';
                              const cutText = h.cutIndex ? ` · 第 ${h.cutIndex} 張` : '';
                              return `<li><strong>${escapeHtml(h.action || '狀態更新')}</strong>｜(${h.x}, ${h.y}) · 角度 ${h.angle}° · ${ori}${cutText}</li>`;
                            })
                            .join('')}
                        </ol>
                      </details>`
                    : ''
                }
              </div>
            </div>
          `;

          el.meaningsList.appendChild(article);
          const visualCard = article.querySelector('.meaning-visual-card');
          if (visualCard) {
            visualCard.title = '點擊放大細看牌面';
            visualCard.addEventListener('click', () => openCardZoomModal(entry));
          }
          const cardFace = article.querySelector('.meaning-visual-card .card-face');
          const cardFaceArt = article.querySelector('.meaning-visual-card .card-face-art');
          if (cardFace && cardFaceArt) {
            attachCardArtwork(cardFace, cardFaceArt, card, { lazy: true, meaningCard: article });
          }
        }

        function initClarifierListeners() {
          el.clarifierDrawBtn.addEventListener('click', () => {
            if (state.remainingDeck.length === 0) return;
            const followUp = el.clarifierInput.value.trim();
            const picked = state.remainingDeck[0];
            drawSpecificCard(picked.id, followUp);
            el.clarifierInput.value = '';
          });

          el.clarifierInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              el.clarifierDrawBtn.click();
            }
          });
        }

        function updateRitualSummary() {
          if (!el.ritualSummaryCard || !state.drawnCards.length) return;
          const totalDrawn = state.drawnCards.length;
          const uprightCount = state.drawnCards.filter((d) => !d.isReversed).length;
          const reversedCount = totalDrawn - uprightCount;
          const stirText = state.mode === 'explore'
            ? `${state.ritualTrace.stirPercent}%（交錯 ${state.ritualTrace.riffleCount} 次 · 翻面 ${state.ritualTrace.partialFlipCount} 次）`
            : '快速展開';
          const cutText = state.ritualTrace.cutPointsText
            ? `${state.ritualTrace.cutOrderText}（${state.ritualTrace.cutPointsText}）`
            : state.ritualTrace.cutOrderText;

          el.ritualSummaryCard.innerHTML = `
            <div class="ritual-summary-item">
              <span class="rs-label">洗牌擾動度</span>
              <span class="rs-value">${escapeHtml(stirText)}</span>
            </div>
            <div class="ritual-summary-item">
              <span class="rs-label">切牌順序</span>
              <span class="rs-value">${escapeHtml(cutText)}</span>
            </div>
            <div class="ritual-summary-item">
              <span class="rs-label">正逆位比例</span>
              <span class="rs-value">正 ${uprightCount} ／ 逆 ${reversedCount}</span>
            </div>
          `;
          el.ritualSummaryCard.classList.remove('is-hidden');
        }

        function updateBottomDeckCard() {
          if (!el.bottomDeckCard || !el.bottomDeckBody || !el.bottomDeckSummaryLabel) return;
          const bottomCard = state.remainingDeck[state.remainingDeck.length - 1];
          if (!bottomCard) {
            el.bottomDeckCard.classList.add('is-hidden');
            return;
          }

          const bottomState = cardStates.get(bottomCard.id);
          const isReversed = Boolean(bottomState?.isReversed);
          const posText = isReversed ? '逆位' : '正位';
          const keywords = (bottomCard.keywords || []).slice(0, 3).join(' · ');

          el.bottomDeckSummaryLabel.textContent = `${bottomCard.name || ''}（${posText}）`;
          el.bottomDeckBody.innerHTML = `
            <div class="bottom-deck-visual">
              <div class="card-face ${isReversed ? 'is-reversed' : ''}">
                <div class="card-face-art">
                  <div class="card-overlay-top"><span class="card-roman">${escapeHtml(bottomCard.roman || '')}</span></div>
                  <div class="card-fallback-emblem">${getSuitSvg(bottomCard.suit)}</div>
                  <div class="card-overlay-bottom">
                    <span class="card-name-zh">${escapeHtml(bottomCard.name || '')}</span>
                    <span class="card-name-en">${escapeHtml(bottomCard.nameEn || '')}</span>
                  </div>
                </div>
              </div>
            </div>
            <div class="bottom-deck-info">
              <div class="bottom-deck-title">
                <strong>${escapeHtml(bottomCard.name || '')}</strong>
                <span class="orientation-pill ${isReversed ? 'reversed' : 'upright'}">${posText}</span>
              </div>
              ${keywords ? `<p class="bottom-deck-keywords">${escapeHtml(keywords)}</p>` : ''}
              <p class="bottom-deck-summary-text">${escapeHtml(bottomCard.summary || '')}</p>
              <p class="bottom-deck-note">僅作牌組底層背景能量參考，不會從剩餘牌組移除。</p>
            </div>
          `;

          el.bottomDeckCard.classList.remove('is-hidden');
          const cardFace = el.bottomDeckBody.querySelector('.card-face');
          const cardFaceArt = el.bottomDeckBody.querySelector('.card-face-art');
          if (cardFace && cardFaceArt) {
            attachCardArtwork(cardFace, cardFaceArt, bottomCard, { lazy: true });
          }
        }

        function initCopyPromptListener() {
          if (el.promptTemplateBtns && el.promptTemplateBtns.length) {
            el.promptTemplateBtns.forEach((btn) => {
              btn.addEventListener('click', () => {
                state.promptTemplate = btn.dataset.template || 'direct';
                el.promptTemplateBtns.forEach((b) => {
                  const active = b === btn;
                  b.classList.toggle('is-active', active);
                  b.setAttribute('aria-pressed', active ? 'true' : 'false');
                });
              });
            });
          }

          if (el.copyPromptBtn) {
            el.copyPromptBtn.addEventListener('click', async () => {
              const text = aiPromptText.value;
              if (!text) return;

              try {
                if (navigator.clipboard && window.isSecureContext) {
                  await navigator.clipboard.writeText(text);
                } else {
                  el.aiPromptPreview.select();
                  document.execCommand('copy');
                }
                el.copyBtnText.textContent = '✓ 已複製提示詞';
                setTimeout(() => {
                  el.copyBtnText.textContent = '一鍵複製提示詞';
                }, 2000);
              } catch (_err) {
                el.aiPromptPreview.select();
                el.copyBtnText.textContent = '請按 Ctrl+C 複製';
                setTimeout(() => {
                  el.copyBtnText.textContent = '一鍵複製提示詞';
                }, 2200);
              }
            });
          }
        }

        function openCardZoomModal(entry) {
          if (!el.cardZoomModal || !el.zoomCardStage || !entry?.card) return;
          const { card, isReversed, cutOrientationLabel } = entry;

          el.zoomCardStage.innerHTML = `
            <div class="card-face ${isReversed ? 'is-reversed' : ''}">
              <div class="card-face-art">
                <div class="card-overlay-top"><span class="card-roman">${escapeHtml(card.roman || '')}</span></div>
                <div class="card-fallback-emblem">${getSuitSvg(card.suit)}</div>
                <div class="card-overlay-bottom">
                  <span class="card-name-zh">${escapeHtml(card.name || '')}</span>
                  <span class="card-name-en">${escapeHtml(card.nameEn || '')}</span>
                </div>
              </div>
            </div>
          `;

          const cardFace = el.zoomCardStage.querySelector('.card-face');
          const cardFaceArt = el.zoomCardStage.querySelector('.card-face-art');
          if (cardFace && cardFaceArt) attachCardArtwork(cardFace, cardFaceArt, card);

          if (el.zoomModalTitle) {
            el.zoomModalTitle.textContent = `${card.name || ''}（${card.nameEn || ''}）`;
          }
          if (el.zoomOrientationPill) {
            el.zoomOrientationPill.className = `orientation-pill ${isReversed ? 'reversed' : 'upright'}`;
            el.zoomOrientationPill.textContent = isReversed ? '逆位' : '正位';
          }
          if (el.zoomCutLabel) {
            el.zoomCutLabel.textContent = cutOrientationLabel || '';
          }

          el.cardZoomModal.classList.remove('is-hidden');
        }

        function closeCardZoomModal() {
          if (!el.cardZoomModal) return;
          el.cardZoomModal.classList.add('is-hidden');
        }

        function initZoomModalListeners() {
          if (!el.cardZoomModal) return;
          el.cardZoomModal.addEventListener('click', (e) => {
            if (e.target.closest('[data-close-zoom="true"]') || e.target === el.zoomCloseBtn) {
              closeCardZoomModal();
            }
          });
          if (el.zoomCloseBtn) {
            el.zoomCloseBtn.addEventListener('click', closeCardZoomModal);
          }
          document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !el.cardZoomModal.classList.contains('is-hidden')) {
              closeCardZoomModal();
            }
          });
        }

        // 初始化
        ensureRitualUI();
        initSetupListeners();
        initShuffleListeners();
        initFanListeners();
        initClarifierListeners();
        initCopyPromptListener();
        initZoomModalListeners();

        return {
          state,
          drawnCountText,
          remainingCountText,
          startBtnLabel,
          aiPromptText,
        };
      },
      template: '<div></div>',
    });

    const mountPoint = document.createElement('div');
    mountPoint.id = 'vue-state-root';
    mountPoint.style.display = 'none';
    document.body.appendChild(mountPoint);
    app.mount(mountPoint);
  }

  document.addEventListener('DOMContentLoaded', mountStarWhisperApp);
})();