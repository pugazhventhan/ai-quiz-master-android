/**
 * AI Quiz Master — Standalone Owner/Admin Management Software
 * Secure Authentication (/admin), Real-time Firebase Firestore & Silent Override Alarm System
 */

// =========================================================================
// FIREBASE CONFIGURATION (ai-quiz-master-947e4)
// =========================================================================
const firebaseConfig = {
  apiKey: "AIzaSyCMjEHILMd4z8k2mm91_1o_19k9yI-MqKU",
  authDomain: "ai-quiz-master-947e4.firebaseapp.com",
  projectId: "ai-quiz-master-947e4",
  storageBucket: "ai-quiz-master-947e4.firebasestorage.app",
  messagingSenderId: "145183623316",
  appId: "1:145183623316:web:8798561445356f105d8c81"
};

let db = null;
try {
  if (typeof firebase !== "undefined") {
    if (!firebase.apps.length) {
      firebase.initializeApp(firebaseConfig);
    }
    db = firebase.firestore();
  }
} catch (err) {
  console.warn("Firebase initialization notice:", err);
}

// =========================================================================
// REQUIREMENT 1: HARDCODED CREDENTIALS & SECURE AUTHENTICATION ROUTE
// =========================================================================
const ADMIN_CREDENTIALS = {
  username: "pugazhl@admin2123",
  password: "quizadmin0408"
};

const AUTH_STORAGE_KEY = "ai_quiz_admin_authenticated_session";

// Global Application State (Zero dummy mock data - populated purely by Firestore)
const state = {
  paymentRequests: [],
  users: [],
  activeRejectRequestId: null,
  seenRequestIds: new Set(),
  silencedRequestIds: new Set(),
  isAudioUnlocked: false,
  isAlarmPlaying: false,
  activeAlarmReq: null,
  activeTab: "payments",
  unsubscribeRequests: null,
  unsubscribeUsers: null
};

// =========================================================================
// REQUIREMENT 3: WEB AUDIO API CONTINUOUS LOOPING ALARM SYSTEM
// =========================================================================
let audioCtx = null;
let alarmInterval = null;
let currentOsc1 = null;
let currentOsc2 = null;

function getAudioContext() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  return audioCtx;
}

/**
 * Unlocks AudioContext autoplay on user gesture (e.g. on Login click)
 * Ensures continuous looping alarms can play even if the browser/tab is backgrounded.
 */
async function unlockAudioContext() {
  const ctx = getAudioContext();
  if (ctx) {
    if (ctx.state === "suspended") {
      try {
        await ctx.resume();
      } catch (e) {
        console.warn("AudioContext resume failed:", e);
      }
    }
    state.isAudioUnlocked = ctx.state === "running";
    updateAudioPillUI();
    return state.isAudioUnlocked;
  }
  return false;
}

/**
 * Triggers continuous looping dual-frequency synthesizer alarm (880Hz / 659Hz)
 */
function startAlarm(requestInfo) {
  const ctx = getAudioContext();
  if (!ctx) return;

  state.activeAlarmReq = requestInfo;
  state.isAlarmPlaying = true;

  // Show Alarm Banner UI with pulsating alert
  const banner = document.getElementById("alarm-banner");
  const detailsEl = document.getElementById("alarm-banner-details");
  if (banner && detailsEl) {
    const utr = requestInfo?.utrNumber || "N/A";
    const user = requestInfo?.userName || requestInfo?.customUserId || "Player";
    detailsEl.textContent = `New request from ${user} (UTR: ${utr}, ₹159 / 3-Month Pass). Verification Required!`;
    banner.style.display = "block";
  }

  // Update Page Title to Flash Urgent Notification
  document.title = "🚨 (NEW UPI REQUEST) AI Quiz Master Admin";

  // Prevent multiple overlapping interval loops
  if (alarmInterval) {
    return;
  }

  let toggle = false;

  function playChimeBeep() {
    if (!state.isAlarmPlaying) return;
    try {
      if (ctx.state === "suspended") {
        ctx.resume();
      }

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      // Alternate between high-alert siren tones: 960Hz and 720Hz
      const freq = toggle ? 960 : 720;
      toggle = !toggle;

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);

      // Smooth gain envelope: loud enough for background tab notification
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.35, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.35);
    } catch (err) {
      console.warn("Alarm synthesis error:", err);
    }
  }

  // Play immediately and then repeat in a continuous loop every 380ms
  playChimeBeep();
  alarmInterval = setInterval(playChimeBeep, 380);

  updateAudioPillUI();
}

/**
 * Requirement 3: Prominent "Silence/Dismiss Alarm" UI action to stop sound
 */
function silenceAlarm() {
  state.isAlarmPlaying = false;
  if (alarmInterval) {
    clearInterval(alarmInterval);
    alarmInterval = null;
  }

  if (state.activeAlarmReq && state.activeAlarmReq.id) {
    state.silencedRequestIds.add(state.activeAlarmReq.id);
  }

  const banner = document.getElementById("alarm-banner");
  if (banner) {
    banner.style.display = "none";
  }

  document.title = "AI Quiz Master — Standalone Owner/Admin Management Software";
  updateAudioPillUI();
  showToast("🔕 Alarm sound silenced for current request.");
}

function updateAudioPillUI() {
  const pill = document.getElementById("audio-toggle-btn");
  const icon = document.getElementById("audio-icon");
  const text = document.getElementById("audio-text");
  if (!pill) return;

  if (state.isAlarmPlaying) {
    pill.className = "audio-status-pill muted";
    if (icon) icon.textContent = "🚨";
    if (text) text.textContent = "Alarm Ringing (Silence)";
  } else if (state.isAudioUnlocked) {
    pill.className = "audio-status-pill";
    if (icon) icon.textContent = "🔊";
    if (text) text.textContent = "Alarm Armed";
  } else {
    pill.className = "audio-status-pill muted";
    if (icon) icon.textContent = "🔇";
    if (text) text.textContent = "Click to Arm Audio";
  }
}

function testOrToggleAlarm() {
  if (state.isAlarmPlaying) {
    silenceAlarm();
  } else {
    unlockAudioContext().then(() => {
      startAlarm({
        id: "test_alarm",
        userName: "Test Alert",
        customUserId: "QM-TEST",
        utrNumber: "424912345678"
      });
      showToast("🔊 Test alarm triggered. Click 'Silence / Dismiss Alarm' to stop.");
    });
  }
}

// =========================================================================
// APPLICATION INITIALIZATION & ROUTE GUARD
// =========================================================================
document.addEventListener("DOMContentLoaded", () => {
  checkAuthAndInitialize();
});

function checkAuthAndInitialize() {
  const isAuth = sessionStorage.getItem(AUTH_STORAGE_KEY) === "true";
  const loginOverlay = document.getElementById("login-overlay");
  const mainHeader = document.getElementById("main-header");
  const mainContainer = document.getElementById("main-container");

  if (isAuth) {
    // Authenticated state: grant full access
    if (loginOverlay) loginOverlay.style.display = "none";
    if (mainHeader) mainHeader.style.display = "flex";
    if (mainContainer) mainContainer.style.display = "block";

    initAudioContextAfterLogin();
    attachRealtimeFirestoreListeners();
  } else {
    // Unauthenticated state: lock down view completely
    if (loginOverlay) loginOverlay.style.display = "flex";
    if (mainHeader) mainHeader.style.display = "none";
    if (mainContainer) mainContainer.style.display = "none";
  }
}

async function handleAdminLogin(event) {
  event.preventDefault();
  const usernameInput = document.getElementById("login-username")?.value?.trim() || "";
  const passwordInput = document.getElementById("login-password")?.value || "";
  const errorMsgEl = document.getElementById("login-error-msg");

  // Validate Hardcoded Credentials
  if (usernameInput === ADMIN_CREDENTIALS.username && passwordInput === ADMIN_CREDENTIALS.password) {
    if (errorMsgEl) errorMsgEl.style.display = "none";

    // Store secure session state
    sessionStorage.setItem(AUTH_STORAGE_KEY, "true");

    // Unlock Web Audio API on this user interaction gesture
    await unlockAudioContext();

    // Transition UI to Dashboard
    const loginOverlay = document.getElementById("login-overlay");
    const mainHeader = document.getElementById("main-header");
    const mainContainer = document.getElementById("main-container");

    if (loginOverlay) loginOverlay.style.display = "none";
    if (mainHeader) mainHeader.style.display = "flex";
    if (mainContainer) mainContainer.style.display = "block";

    showToast("✓ Authenticated as pugazhl@admin2123. Audio Alarm Armed!");

    // Start Live Real-time Firebase Firestore Sync
    attachRealtimeFirestoreListeners();
  } else {
    if (errorMsgEl) {
      errorMsgEl.textContent = "✕ Access Denied: Invalid Admin Username or Password.";
      errorMsgEl.style.display = "block";
    }
  }
}

function handleAdminLogout() {
  silenceAlarm();
  sessionStorage.removeItem(AUTH_STORAGE_KEY);

  // Detach Firestore listeners
  if (state.unsubscribeRequests) {
    state.unsubscribeRequests();
    state.unsubscribeRequests = null;
  }
  if (state.unsubscribeUsers) {
    state.unsubscribeUsers();
    state.unsubscribeUsers = null;
  }

  // Return to Login View
  const loginOverlay = document.getElementById("login-overlay");
  const mainHeader = document.getElementById("main-header");
  const mainContainer = document.getElementById("main-container");

  if (loginOverlay) loginOverlay.style.display = "flex";
  if (mainHeader) mainHeader.style.display = "none";
  if (mainContainer) mainContainer.style.display = "none";

  showToast("Logged out of Admin Portal.");
}

function initAudioContextAfterLogin() {
  const ctx = getAudioContext();
  if (ctx && ctx.state === "running") {
    state.isAudioUnlocked = true;
  }
  updateAudioPillUI();
}

// =========================================================================
// REQUIREMENT 2: REAL-TIME FIREBASE FIRESTORE INTEGRATION
// =========================================================================
function attachRealtimeFirestoreListeners() {
  if (!db) {
    console.warn("Firestore not available. Retrying connection...");
    return;
  }

  const liveBadge = document.getElementById("live-connection-badge");
  if (liveBadge) liveBadge.textContent = "● Connecting to Firestore...";

  // 1. Live Listener on 'subscription_requests'
  try {
    if (state.unsubscribeRequests) state.unsubscribeRequests();

    state.unsubscribeRequests = db.collection("subscription_requests")
      .onSnapshot((snapshot) => {
        if (liveBadge) liveBadge.textContent = "● Live Firestore Synced (subscription_requests)";

        const incomingRequests = [];
        let hasNewPending = false;
        let newestPendingReq = null;

        snapshot.forEach((doc) => {
          const data = doc.data();
          const req = {
            id: doc.id,
            userId: data.userId || data.customUserId || doc.id,
            customUserId: data.customUserId || data.userId || "QM-000001",
            userName: data.userName || data.name || "Quiz Player",
            userEmail: data.userEmail || data.email || "",
            utrNumber: data.utrNumber || "",
            senderUpi: data.senderUpi || "",
            screenshotUrl: data.screenshotUrl || data.screenshotRefUrl || "",
            amount: data.amount || 159,
            currency: data.currency || "INR",
            plan: data.plan || "3_MONTHS_PREMIUM",
            durationDays: data.durationDays || 90,
            status: data.status || "PENDING",
            submittedAt: data.submittedAt || data.timestamp || data.createdAt || Date.now(),
            reviewedAt: data.reviewedAt || null,
            reviewedBy: data.reviewedBy || null,
            rejectionReason: data.rejectionReason || null
          };
          incomingRequests.push(req);

          // Check for brand new PENDING requests to trigger the Alarm
          if (req.status === "PENDING" && !state.seenRequestIds.has(req.id) && !state.silencedRequestIds.has(req.id)) {
            hasNewPending = true;
            newestPendingReq = req;
          }
          state.seenRequestIds.add(req.id);
        });

        // Update state with live Firestore data (Replaces all dummy data!)
        state.paymentRequests = incomingRequests.sort((a, b) => b.submittedAt - a.submittedAt);

        updateKPIs();
        renderPaymentRequests();

        // Requirement 3: Trigger looping alarm if a new pending document is received
        if (hasNewPending && newestPendingReq) {
          startAlarm(newestPendingReq);
        }

        // If no pending requests remain, silence the alarm automatically
        const pendingCount = state.paymentRequests.filter(r => r.status === "PENDING").length;
        if (pendingCount === 0 && state.isAlarmPlaying) {
          silenceAlarm();
        }
      }, (error) => {
        console.error("Firestore subscription_requests listener error:", error);
        if (liveBadge) liveBadge.textContent = "⚠ Realtime sync error: " + error.message;
      });
  } catch (err) {
    console.error("Error setting up subscription_requests listener:", err);
  }

  // 2. Live Listener on 'users' collection to populate User Pass Manager
  try {
    if (state.unsubscribeUsers) state.unsubscribeUsers();

    state.unsubscribeUsers = db.collection("users")
      .onSnapshot((snapshot) => {
        const liveUsers = [];
        snapshot.forEach((doc) => {
          const data = doc.data();
          liveUsers.push({
            uid: doc.id,
            customUserId: data.customUserId || doc.id,
            name: data.displayName || data.name || "Quiz Challenger",
            email: data.email || "",
            level: data.level || 1,
            xpPoints: data.xpPoints || 0,
            isPremium: data.isPremium === true,
            subscriptionPlan: data.subscriptionPlan || (data.isPremium ? "3_MONTHS_PREMIUM" : "FREE"),
            premiumExpiresAt: data.premiumExpiresAt || 0
          });
        });

        state.users = liveUsers.sort((a, b) => (b.level || 1) - (a.level || 1));
        updateKPIs();
        renderUsersTable();
      }, (error) => {
        console.error("Firestore users listener error:", error);
      });
  } catch (err) {
    console.error("Error setting up users listener:", err);
  }
}

function forceRefreshFirestore() {
  attachRealtimeFirestoreListeners();
  showToast("↻ Real-time Firestore sync refreshed.");
}

// =========================================================================
// KPI & METRIC CALCULATIONS
// =========================================================================
function updateKPIs() {
  const approvedList = state.paymentRequests.filter(r => r.status === "APPROVED");
  const pendingList = state.paymentRequests.filter(r => r.status === "PENDING");
  const premiumUsers = state.users.filter(u => u.isPremium);

  // Revenue calculation: ₹159 per approved pass
  const totalRev = approvedList.length * 159;

  const revEl = document.getElementById("kpi-revenue");
  const subsEl = document.getElementById("kpi-subscribers");
  const pendEl = document.getElementById("kpi-pending");
  const playEl = document.getElementById("kpi-players");
  const badgeEl = document.getElementById("pending-counter-badge");

  if (revEl) revEl.textContent = `₹${totalRev.toLocaleString("en-IN")}`;
  if (subsEl) subsEl.textContent = premiumUsers.length.toString();
  if (pendEl) pendEl.textContent = pendingList.length.toString();
  if (playEl) playEl.textContent = state.users.length.toString();
  if (badgeEl) badgeEl.textContent = pendingList.length.toString();
}

// =========================================================================
// RENDER PAYMENT VERIFICATION DESK TABLE
// =========================================================================
function renderPaymentRequests() {
  const tbody = document.getElementById("payments-table-body");
  if (!tbody) return;

  const query = (document.getElementById("search-payments-input")?.value || "").toLowerCase().trim();
  const filter = document.getElementById("filter-status-select")?.value || "ALL";

  const filtered = state.paymentRequests.filter(req => {
    const matchesFilter = filter === "ALL" || req.status === filter;
    const matchesQuery = !query ||
      (req.utrNumber && req.utrNumber.toLowerCase().includes(query)) ||
      (req.customUserId && req.customUserId.toLowerCase().includes(query)) ||
      (req.userName && req.userName.toLowerCase().includes(query)) ||
      (req.userEmail && req.userEmail.toLowerCase().includes(query)) ||
      (req.senderUpi && req.senderUpi.toLowerCase().includes(query));
    return matchesFilter && matchesQuery;
  });

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="9" style="text-align: center; padding: 36px; color: var(--text-muted);">
          No payment verification requests found matching your filter.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered.map(req => {
    const isPending = req.status === "PENDING";
    const isApproved = req.status === "APPROVED";
    const isRejected = req.status === "REJECTED";

    const statusBadge = isPending
      ? `<span class="badge badge-pending">PENDING REVIEW</span>`
      : isApproved
      ? `<span class="badge badge-approved">APPROVED</span>`
      : `<span class="badge badge-rejected" title="${escapeHtml(req.rejectionReason || 'Rejected')}">REJECTED</span>`;

    const timeAgo = formatTimeAgo(req.submittedAt);

    // Screenshot thumbnail button
    let screenshotBtn = "";
    if (req.screenshotUrl && req.screenshotUrl.trim().length > 0) {
      const urlEscaped = escapeHtml(req.screenshotUrl);
      screenshotBtn = `
        <button class="btn" style="padding: 2px 8px; font-size: 10px; background: rgba(0,240,255,0.15); color: var(--neon-cyan); border: 1px solid var(--neon-cyan); margin-top: 4px;" onclick="openScreenshotModal('${urlEscaped}', '${escapeHtml(req.utrNumber)}')">
          🖼 View Screenshot
        </button>
      `;
    }

    const actions = isPending
      ? `
        <div style="display: flex; gap: 6px;">
          <button class="btn btn-approve" onclick="approvePayment('${req.id}')">✓ Approve</button>
          <button class="btn btn-reject" onclick="openRejectModal('${req.id}')">✕ Reject</button>
        </div>
      `
      : isApproved
      ? `<span style="font-size: 11px; color: var(--neon-green); font-weight: 700;">✓ Pass Activated</span>`
      : `<span style="font-size: 10px; color: var(--neon-red);" title="${escapeHtml(req.rejectionReason || '')}">✕ Rejected</span>`;

    return `
      <tr>
        <td style="font-family: var(--font-mono); font-size: 11px; color: var(--neon-cyan);">${escapeHtml(req.id)}</td>
        <td><strong style="color: var(--neon-gold); font-family: var(--font-mono);">${escapeHtml(req.customUserId || req.userId)}</strong></td>
        <td>
          <div style="font-weight: 700;">${escapeHtml(req.userName)}</div>
          <div style="font-size: 11px; color: var(--text-muted);">${escapeHtml(req.userEmail)}</div>
        </td>
        <td style="font-family: var(--font-mono); font-weight: 700; color: #fff; letter-spacing: 0.5px;">
          ${escapeHtml(req.utrNumber)}
        </td>
        <td>
          <div style="font-size: 11px; color: var(--neon-cyan); font-family: var(--font-mono);">${escapeHtml(req.senderUpi || 'N/A')}</div>
          ${screenshotBtn}
        </td>
        <td>
          <div style="font-weight: 800; color: var(--neon-green);">₹${req.amount || 159}</div>
          <div style="font-size: 10px; color: var(--text-muted);">${escapeHtml(req.plan || '3_MONTHS')}</div>
        </td>
        <td style="font-size: 11px; color: var(--text-secondary);">${timeAgo}</td>
        <td>${statusBadge}</td>
        <td>${actions}</td>
      </tr>
    `;
  }).join("");
}

// =========================================================================
// APPROVAL & REJECTION ACTIONS (DIRECT WRITE TO FIRESTORE)
// =========================================================================
async function approvePayment(requestId) {
  const req = state.paymentRequests.find(r => r.id === requestId);
  if (!req) return;

  const now = Date.now();
  const durationDays = req.durationDays || 90;
  const expiresAt = now + (durationDays * 24 * 60 * 60 * 1000);
  const targetUid = req.userId;

  try {
    if (db) {
      const batch = db.batch();

      // 1. Update 'subscription_requests'
      const subReqRef = db.collection("subscription_requests").document(requestId);
      batch.set(subReqRef, {
        status: "APPROVED",
        reviewedAt: now,
        reviewedBy: "pugazhl@admin2123",
        approvedAt: now
      }, { merge: true });

      // 2. Update 'paymentRequests' for cross-system parity
      const payReqRef = db.collection("paymentRequests").document(requestId);
      batch.set(payReqRef, {
        status: "APPROVED",
        reviewedAt: now,
        reviewedBy: "pugazhl@admin2123"
      }, { merge: true });

      // 3. Update target User document: grant isPremium = true & 90-day expiry
      if (targetUid) {
        const userRef = db.collection("users").document(targetUid);
        batch.set(userRef, {
          isPremium: true,
          premiumExpiresAt: expiresAt,
          subscriptionPlan: req.plan || "3_MONTHS_PREMIUM",
          updatedAt: now
        }, { merge: true });

        // 4. Log in 'subscriptions' collection
        const subLogRef = db.collection("subscriptions").document(`sub_upi_${requestId}`);
        batch.set(subLogRef, {
          userId: targetUid,
          customUserId: req.customUserId,
          plan: req.plan || "3_MONTHS_PREMIUM",
          amount: 159,
          currency: "INR",
          status: "ACTIVE",
          utrNumber: req.utrNumber,
          paymentMethod: "MANUAL_UPI",
          verifiedByAdmin: true,
          adminId: "pugazhl@admin2123",
          createdAt: now,
          expiresAt: expiresAt
        });
      }

      // 5. Update global analytics revenue
      const analyticsRef = db.collection("globalStats").document("analytics");
      batch.set(analyticsRef, {
        totalRevenueInRupees: firebase.firestore.FieldValue.increment(159),
        activePremiumSubscribers: firebase.firestore.FieldValue.increment(1),
        updatedAt: now
      }, { merge: true });

      await batch.commit();
    }

    // Stop alarm if this request was the active ringing alert
    if (state.activeAlarmReq && state.activeAlarmReq.id === requestId) {
      silenceAlarm();
    }

    showToast(`✓ Request ${requestId} approved! Player ${req.customUserId} upgraded to Host Pass.`);
  } catch (err) {
    console.error("Approval error:", err);
    showToast(`✕ Error approving request: ${err.message}`);
  }
}

function openRejectModal(requestId) {
  state.activeRejectRequestId = requestId;
  const modal = document.getElementById("rejection-modal");
  const reqIdEl = document.getElementById("reject-req-id");
  if (reqIdEl) reqIdEl.textContent = requestId;
  if (modal) modal.style.display = "flex";
}

function closeRejectModal() {
  state.activeRejectRequestId = null;
  const modal = document.getElementById("rejection-modal");
  if (modal) modal.style.display = "none";
}

function applyPresetReason() {
  const select = document.getElementById("rejection-preset-select");
  const textarea = document.getElementById("rejection-custom-reason");
  if (select && textarea && select.value) {
    textarea.value = select.value;
  }
}

async function confirmReject() {
  const requestId = state.activeRejectRequestId;
  if (!requestId) return;

  const reason = document.getElementById("rejection-custom-reason")?.value?.trim() || "Payment could not be verified in bank statement.";
  const now = Date.now();

  try {
    if (db) {
      const batch = db.batch();

      // Update 'subscription_requests'
      const subReqRef = db.collection("subscription_requests").document(requestId);
      batch.set(subReqRef, {
        status: "REJECTED",
        rejectionReason: reason,
        reviewedAt: now,
        reviewedBy: "pugazhl@admin2123"
      }, { merge: true });

      // Update 'paymentRequests'
      const payReqRef = db.collection("paymentRequests").document(requestId);
      batch.set(payReqRef, {
        status: "REJECTED",
        rejectionReason: reason,
        reviewedAt: now,
        reviewedBy: "pugazhl@admin2123"
      }, { merge: true });

      await batch.commit();
    }

    if (state.activeAlarmReq && state.activeAlarmReq.id === requestId) {
      silenceAlarm();
    }

    closeRejectModal();
    showToast(`✕ Request ${requestId} marked as REJECTED.`);
  } catch (err) {
    console.error("Rejection error:", err);
    showToast(`✕ Error rejecting request: ${err.message}`);
  }
}

// Screenshot Full Image Preview
function openScreenshotModal(imageUrl, utrNumber) {
  const modal = document.getElementById("screenshot-modal");
  const img = document.getElementById("screenshot-modal-img");
  const caption = document.getElementById("screenshot-modal-caption");

  if (img) img.src = imageUrl;
  if (caption) caption.textContent = `Receipt proof for UTR: ${utrNumber}`;
  if (modal) modal.style.display = "flex";
}

function closeScreenshotModal() {
  const modal = document.getElementById("screenshot-modal");
  if (modal) modal.style.display = "none";
}

// =========================================================================
// USER PASS MANAGER (TAB 3)
// =========================================================================
function renderUsersTable() {
  const tbody = document.getElementById("users-table-body");
  if (!tbody) return;

  const query = (document.getElementById("search-users-input")?.value || "").toLowerCase().trim();

  const filtered = state.users.filter(u => {
    return !query ||
      (u.name && u.name.toLowerCase().includes(query)) ||
      (u.customUserId && u.customUserId.toLowerCase().includes(query)) ||
      (u.email && u.email.toLowerCase().includes(query));
  });

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align: center; padding: 28px; color: var(--text-muted);">
          No registered players found.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered.map(u => {
    const isPremium = u.isPremium;
    const planBadge = isPremium
      ? `<span class="badge badge-approved">👑 3-Month Pass</span>`
      : `<span class="badge" style="background: rgba(148,163,184,0.15); color: var(--text-muted);">Free Player</span>`;

    let expiryText = "—";
    if (isPremium && u.premiumExpiresAt > 0) {
      const daysLeft = Math.max(0, Math.ceil((u.premiumExpiresAt - Date.now()) / (1000 * 60 * 60 * 24)));
      expiryText = `${daysLeft} days left`;
    }

    const actionBtn = isPremium
      ? `<button class="btn btn-reject" style="padding: 4px 8px; font-size: 11px;" onclick="revokePass('${u.uid}')">Revoke Pass</button>`
      : `<button class="btn btn-approve" style="padding: 4px 8px; font-size: 11px;" onclick="quickGrantPass('${u.uid}')">+ Grant Pass</button>`;

    return `
      <tr>
        <td style="font-family: var(--font-mono); font-weight: 700; color: var(--neon-gold);">${escapeHtml(u.customUserId || u.uid)}</td>
        <td style="font-weight: 700;">${escapeHtml(u.name)}</td>
        <td style="font-size: 12px; color: var(--text-secondary);">${escapeHtml(u.email)}</td>
        <td>
          <span style="color: var(--neon-cyan); font-weight: 700;">Lvl ${u.level || 1}</span>
          <span style="font-size: 10px; color: var(--text-muted);">(${u.xpPoints || 0} XP)</span>
        </td>
        <td>${planBadge}</td>
        <td style="font-size: 11px; color: var(--text-secondary);">${expiryText}</td>
        <td>${actionBtn}</td>
      </tr>
    `;
  }).join("");
}

async function quickGrantPass(uid) {
  if (!db) return;
  const now = Date.now();
  const expiresAt = now + (90 * 24 * 60 * 60 * 1000);

  try {
    await db.collection("users").document(uid).set({
      isPremium: true,
      premiumExpiresAt: expiresAt,
      subscriptionPlan: "3_MONTHS_PREMIUM",
      updatedAt: now
    }, { merge: true });

    showToast(`✓ Granted 3-Month Super Mega Battle Pass to user.`);
  } catch (err) {
    showToast(`✕ Failed to grant pass: ${err.message}`);
  }
}

async function revokePass(uid) {
  if (!db) return;
  try {
    await db.collection("users").document(uid).set({
      isPremium: false,
      premiumExpiresAt: 0,
      subscriptionPlan: "FREE",
      updatedAt: Date.now()
    }, { merge: true });

    showToast(`Pass revoked for user.`);
  } catch (err) {
    showToast(`✕ Failed to revoke pass: ${err.message}`);
  }
}

function openGrantPassModal() {
  const modal = document.getElementById("grant-pass-modal");
  if (modal) modal.style.display = "flex";
}

function closeGrantPassModal() {
  const modal = document.getElementById("grant-pass-modal");
  if (modal) modal.style.display = "none";
}

async function confirmGrantPass() {
  const uidInput = document.getElementById("grant-uid-input")?.value?.trim() || "";
  const plan = document.getElementById("grant-plan-select")?.value || "3_MONTHS_PREMIUM";

  if (!uidInput) {
    alert("Please enter a valid Player QM-UID or User ID");
    return;
  }

  const user = state.users.find(u => u.uid === uidInput || u.customUserId === uidInput);
  const targetId = user ? user.uid : uidInput;

  const now = Date.now();
  const durationDays = plan === "LIFETIME" ? 3650 : 90;
  const expiresAt = now + (durationDays * 24 * 60 * 60 * 1000);

  try {
    if (db) {
      await db.collection("users").document(targetId).set({
        isPremium: true,
        premiumExpiresAt: expiresAt,
        subscriptionPlan: plan,
        updatedAt: now
      }, { merge: true });
    }

    closeGrantPassModal();
    showToast(`✓ Pass granted to ${uidInput}.`);
  } catch (err) {
    showToast(`✕ Failed to grant pass: ${err.message}`);
  }
}

// =========================================================================
// TAB SWITCHING & UI HELPERS
// =========================================================================
function switchTab(tabName) {
  state.activeTab = tabName;
  const tabs = ["payments", "analytics", "users", "security"];

  tabs.forEach(t => {
    const btn = document.getElementById(`tab-${t}`);
    const panel = document.getElementById(`view-${t}`);
    if (btn) btn.classList.toggle("active", t === tabName);
    if (panel) panel.style.display = t === tabName ? "block" : "none";
  });
}

function formatTimeAgo(timestamp) {
  if (!timestamp) return "—";
  const diffSec = Math.floor((Date.now() - timestamp) / 1000);
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function showToast(message) {
  const container = document.getElementById("toast-container");
  if (!container) return;

  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transition = "opacity 0.3s";
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}
