import "./main.css";
import getRGB from "consistent-color-generation";

/* ───────── helpers ───────── */
function esc(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
function avatarColor(s) {
  return getRGB(s).toString();
}
function initials(name) {
  return (
    name
      .split(/\s+/)
      .map((w) => w[0])
      .join("")
      .substring(0, 2)
      .toUpperCase() || "?"
  );
}

/* ───────── state ───────── */
const users = new Map(); // addr → { name, coins }
let pickedAddr = null; // currently selected recipient
let pickedAmt = 1;

/* ───────── DOM refs ───────── */
const $list = document.getElementById("userList");
const $empty = document.getElementById("emptyState");
const $hdrC = document.getElementById("hdrCoins");
const $modal = document.getElementById("modal");
const $mAv = document.getElementById("mAvatar");
const $mNm = document.getElementById("mName");
const $tipIn = document.getElementById("tipIn");
const $cta = document.getElementById("tipCta");
const $toasts = document.getElementById("toasts");
const $qkBtns = document.querySelectorAll(".qk-btn");

/* ───────── render user list ───────── */
function render() {
  // update header badge
  const me = users.get(window.webxdc.selfAddr);
  $hdrC.textContent = me ? me.coins : 0;

  const entries = [...users.entries()].sort((a, b) => {
    return b[1].coins - a[1].coins;
  });

  // show empty state when only self
  if (entries.length <= 1) {
    $list.style.display = "none";
    $empty.style.display = "block";
    return;
  }
  $list.style.display = "flex";
  $empty.style.display = "none";

  $list.innerHTML = entries
    .map(([addr, d]) => {
      if (addr === window.webxdc.selfAddr) return "";
      const col = avatarColor(addr);
      return `<div class="user-card" data-addr="${esc(addr)}"
            style="background:var(--card);border:1px solid var(--border);border-radius:14px;padding:12px 14px;display:flex;align-items:center;gap:11px;">
            <div class="avatar" style="width:42px;height:42px;border-radius:50%;background:${col};font-size:15px;">${esc(initials(d.name))}</div>
            <div style="flex:1;min-width:0;">
                <span style="font-size:14.5px;font-weight:600;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(d.name)}</span>
            </div>
            <div class="coin-badge">
              <img class="coin-img" style="height:18px">${d.coins}
            </div>
        </div>`;
    })
    .join("");
}

/* ───────── modal ───────── */
function openModal(addr) {
  const u = users.get(addr);
  if (!u) return;
  pickedAddr = addr;
  pickedAmt = 1;
  $mAv.style.background = avatarColor(addr);
  $mAv.textContent = initials(u.name);
  $mNm.textContent = u.name;
  $tipIn.value = "1";
  highlightQk(pickedAmt);
  syncCta();
  $modal.style.display = "block";
}

function closeModal() {
  $modal.style.display = "none";
  pickedAddr = null;
  pickedAmt = 1;
}

/* ───────── quick-amount buttons ───────── */
function clearQk() {
  $qkBtns.forEach((b) => b.classList.remove("sel"));
}
function highlightQk(n) {
  clearQk();
  $qkBtns.forEach((b) => {
    if (+b.dataset.amt === n) b.classList.add("sel");
  });
}

/* ───────── CTA sync ───────── */
function syncCta() {
  const ok = pickedAmt > 0;
  $cta.disabled = !ok;
  if (ok) {
    $cta.innerHTML = `Tip <img class="coin-img" style="height:1.2em"/>${pickedAmt}`;
  } else {
    $cta.innerHTML = "Tip";
  }
}

/* ───────── send tip ───────── */
function sendTip() {
  if (!pickedAddr || pickedAmt <= 0) return;
  const recip = users.get(pickedAddr);
  if (!recip) return;
  const plural = pickedAmt !== 1 ? "s" : "";
  const selfName = window.webxdc.selfName;

  window.webxdc.sendUpdate(
    {
      payload: {
        type: "tip",
        from: window.webxdc.selfAddr,
        fromName: selfName,
        to: pickedAddr,
        amount: pickedAmt,
      },
      info: `${selfName} tipped ${recip.name} ${pickedAmt} coin${plural}`,
      notify: {
        [pickedAddr]: `${selfName} tipped you ${pickedAmt} coin${plural}!`,
      },
      href: "index.html",
    },
    "",
  );

  closeModal();
  toast(`Tipped ${recip.name} ${pickedAmt} coin${plural}!`);
}

/* ───────── toast ───────── */
function toast(msg) {
  const el = document.createElement("div");
  el.className = "toast";
  el.style.cssText =
    "background:#111827;color:#fff;padding:9px 18px;border-radius:12px;font-size:13.5px;font-weight:500;box-shadow:0 8px 28px rgba(0,0,0,.22);display:flex;align-items:center;gap:7px;pointer-events:auto;";
  el.innerHTML = `<img class="coin-img" style="height: 1.5em" />${esc(msg)}`;
  $toasts.appendChild(el);
  setTimeout(() => {
    el.classList.add("out");
    setTimeout(() => el.remove(), 260);
  }, 2600);
}

/* ───────── events ───────── */

// Click on user card (event delegation)
$list.addEventListener("click", (e) => {
  const card = e.target.closest(".user-card");
  if (card) openModal(card.dataset.addr);
});

// Close modal
document.getElementById("modalBg").addEventListener("click", closeModal);
document.getElementById("modalClose").addEventListener("click", closeModal);
document
  .getElementById("modalClose")
  .addEventListener("mouseover", function () {
    this.style.background = "#E5E7EB";
  });
document.getElementById("modalClose").addEventListener("mouseout", function () {
  this.style.background = "#F3F4F6";
});

// Input field – integers only
$tipIn.addEventListener("input", () => {
  let v = $tipIn.value.replace(/[^0-9]/g, "");
  if (v.length > 4) v = v.substring(0, 4);
  $tipIn.value = v;
  pickedAmt = v === "" ? 0 : Math.min(+v, 9999);
  highlightQk(pickedAmt);
  syncCta();
});

// Quick-amount buttons
$qkBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    const n = +btn.dataset.amt;
    pickedAmt = n;
    $tipIn.value = n;
    highlightQk(n);
    syncCta();
  });
});

// CTA
$cta.addEventListener("click", sendTip);

// Keyboard
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && $modal.style.display !== "none") closeModal();
  if (e.key === "Enter" && $modal.style.display !== "none" && pickedAmt > 0)
    sendTip();
});

function processUpdate(payload) {
  if (payload.type === "register") {
    if (!users.has(payload.addr)) {
      users.set(payload.addr, { name: payload.name, coins: 0 });
    } else {
      users.get(payload.addr).name = payload.name;
    }
  } else if (payload.type === "tip") {
    if (users.has(payload.to)) {
      users.get(payload.to).coins += payload.amount;
    } else {
      users.set(payload.to, { name: "Unknown", coins: payload.amount });
    }
    if (users.has(payload.from)) {
      users.get(payload.from).name = payload.fromName;
    }
  }
}

/* ───────── init ───────── */
async function init() {
  await window.webxdc.setUpdateListener((update) => {
    processUpdate(update.payload);
    render();
  }, 0);

  if (!users.has(window.webxdc.selfAddr)) {
    // First-time registration
    window.webxdc.sendUpdate(
      {
        payload: {
          type: "register",
          addr: window.webxdc.selfAddr,
          name: window.webxdc.selfName,
        },
      },
      "",
    );
  }
  render();
}

init().catch((err) => console.error("init failed:", err));
