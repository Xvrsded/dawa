import http from "k6/http";
import { check, sleep } from "k6";
import { Counter, Rate } from "k6/metrics";

// Metrics
export const txSuccess = new Counter("tx_success");
export const txFailure = new Counter("tx_failure");
export const txRate = new Rate("tx_success_rate");

// Config
const BASE_URL = __ENV.BASE_URL || "http://localhost:3000";
const LOGIN_ENDPOINT = `${BASE_URL}/api/auth/login`;
const PRODUCTS_ENDPOINT = `${BASE_URL}/api/products`;
const PROMOS_ENDPOINT = `${BASE_URL}/api/products-promo`;
const TRANSACTION_ENDPOINT = `${BASE_URL}/api/transaction`;

// Test users (sinkron dengan generate-test-users.js)
const TOTAL_USERS = 50;
const TEST_USERS = Array.from({ length: TOTAL_USERS }, (_, i) => {
  const index = (i + 1).toString().padStart(2, "0");
  return {
    username: `outlet${index}`,
    password: `password${index}`,
  };
});

// K6 options
export let options = {
  vus: __ENV.VUS ? parseInt(__ENV.VUS) : 10,
  duration: __ENV.DURATION || "30s",
  thresholds: {
    http_req_duration: ["p(95)<20000"], // 95% dalam 20s (lebih longgar untuk transaksi + promo)
    tx_success_rate: ["rate>0.95"],
  },
};

// Helper per-VU auth cookie (tiap VU punya runtime sendiri di k6)
let authCookie = "";
let currentUser = null;

function loginIfNeeded() {
  if (authCookie && currentUser) {
    return;
  }

  // Map VU ke user yang stabil
  const userIndex = (__VU - 1) % TEST_USERS.length;
  currentUser = TEST_USERS[userIndex];

  const payload = JSON.stringify({
    username: currentUser.username,
    password: currentUser.password,
  });

  const res = http.post(LOGIN_ENDPOINT, payload, {
    headers: { "Content-Type": "application/json" },
  });

  const ok = check(res, {
    "login status is 200": (r) => r.status === 200,
    "login has cookie": (r) => {
      const c = r.cookies && r.cookies.auth_token;
      return c && c.length > 0;
    },
  });

  if (!ok) {
    txFailure.add(1);
    txRate.add(0);
    throw new Error(
      `Login failed for ${currentUser.username}: status=${res.status}, body=${res.body}`
    );
  }

  // Simpan cookie auth_token untuk request berikutnya
  const cookieObj = res.cookies.auth_token[0];
  authCookie = `auth_token=${cookieObj.value}`;
}

// Helper: pilih N item acak dari array
function pickRandomItems(arr, count) {
  const result = [];
  if (!arr || arr.length === 0) return result;
  const copy = arr.slice();
  const n = Math.min(count, copy.length);
  for (let i = 0; i < n; i++) {
    const idx = Math.floor(Math.random() * copy.length);
    result.push(copy[idx]);
    copy.splice(idx, 1);
  }
  return result;
}

// Helper: build map promo per menu_id
function buildPromoMap(promos) {
  const map = {};
  if (!Array.isArray(promos)) return map;
  for (const promo of promos) {
    const items = promo.items || [];
    for (const it of items) {
      const menuId = String(it.menu_id);
      if (!map[menuId]) map[menuId] = [];
      map[menuId].push(it);
    }
  }
  return map;
}

function getServerPromoQuota(menuId, promoItems) {
  const items = promoItems[menuId] || [];
  if (items.length === 0) return 0;
  let totalAvailable = 0;
  let unlimited = false;
  for (const it of items) {
    const q = it.qty == null ? null : Number(it.qty);
    const u = it.used_qty == null ? 0 : Number(it.used_qty);
    if (q == null || !Number.isFinite(q) || q <= 0) {
      unlimited = true;
      break;
    }
    const avail = Math.max(0, q - u);
    totalAvailable += avail;
  }
  if (unlimited) return 999999; // treat as very large quota
  return totalAvailable;
}

// setup: fetch produk & promo sekali di awal
export function setup() {
  const productsRes = http.get(PRODUCTS_ENDPOINT, { tags: { name: "products" } });
  let products = [];
  if (productsRes.status === 200) {
    try {
      const json = JSON.parse(productsRes.body);
      if (json && json.success && Array.isArray(json.data)) {
        products = json.data;
      }
    } catch (e) {
      // ignore parse error, keep products empty
    }
  }

  const promosRes = http.get(PROMOS_ENDPOINT, { tags: { name: "promos" } });
  let promos = [];
  if (promosRes.status === 200) {
    try {
      const json = JSON.parse(promosRes.body);
      if (json && json.success && Array.isArray(json.data)) {
        promos = json.data;
      }
    } catch (e) {
      // ignore
    }
  }

  const promoByProduct = buildPromoMap(promos);

  return { products, promos, promoByProduct };
}

export default function (data) {
  const { products, promoByProduct } = data;

  // 1. Pastikan sudah login & punya cookie
  loginIfNeeded();

  // 2. Pilih beberapa produk acak untuk dimasukkan ke cart
  const chosenProducts = pickRandomItems(products, Math.floor(Math.random() * 3) + 1); // 1-3 produk
  if (chosenProducts.length === 0) {
    // Tidak ada produk, tidur sebentar
    sleep(1);
    return;
  }

  // 3. Bangun payload transaksi mirip POS (processPayment)
  let subtotalAll = 0;
  let discountAll = 0;
  const items = [];

  for (const p of chosenProducts) {
    const menuId = p.id;
    const normalPrice = Number(p.selling_price || p.price || 0);
    const qty = Math.floor(Math.random() * 3) + 1; // 1-3 qty

    // Cari promo untuk menu ini
    const menuPromoItems = promoByProduct[String(menuId)] || [];
    let promoPrice = null;
    if (menuPromoItems.length > 0) {
      // Ambil promo pertama saja untuk sederhana
      promoPrice = Number(menuPromoItems[0].promo_price || 0);
      if (!Number.isFinite(promoPrice) || promoPrice <= 0) {
        promoPrice = null;
      }
    }

    const hasPromo = promoPrice != null && promoPrice < normalPrice;
    let lineDiscount = 0;

    if (hasPromo && qty > 0) {
      const quota = getServerPromoQuota(String(menuId), promoByProduct);
      const promoQty = Math.min(quota, qty);
      const subtotalNormal = normalPrice * qty;
      subtotalAll += subtotalNormal;
      lineDiscount = Math.max(0, promoPrice) * promoQty;
      discountAll += lineDiscount;
    } else {
      const lineTotal = normalPrice * qty;
      subtotalAll += lineTotal;
    }

    const unitCost = Number(p.total_cost || 0);

    items.push({
      menu_id: menuId,
      qty,
      unit_price: normalPrice,
      discount: lineDiscount,
      unit_cost: unitCost,
      note: null,
    });
  }

  const totalAll = Math.max(0, subtotalAll - discountAll);

  const orderNumber = `K6-${__VU}-${Date.now()}`;

  const payload = JSON.stringify({
    customer_name: `K6 User ${currentUser?.username || "unknown"}`,
    wa_number: "+6281234567890",
    order_number: orderNumber,
    total_amount: subtotalAll,
    discount_amount: discountAll,
    payment_method: "CASH",
    reciept_url: null,
    note: "K6 transaction test",
    status: "Sukses",
    items,
    ignore_promo: false,
  });

  const res = http.post(TRANSACTION_ENDPOINT, payload, {
    headers: {
      "Content-Type": "application/json",
      Cookie: authCookie,
    },
  });

  const ok = check(res, {
    "tx status 200 or promo/lock handled": (r) =>
      r.status === 200 || r.status === 409 || r.status === 423,
  });

  if (res.status === 200) {
    txSuccess.add(1);
    txRate.add(1);
  } else if (res.status === 409) {
    // PROMO_EXHAUSTED - tetap dihitung sebagai kegagalan business, tapi ini skenario penting
    txFailure.add(1);
    txRate.add(0);
  } else if (res.status === 423) {
    // Lock sedang aktif di outlet/produk - juga dianggap failure di metric
    txFailure.add(1);
    txRate.add(0);
  } else {
    txFailure.add(1);
    txRate.add(0);
  }

  sleep(1 + Math.random());
}
