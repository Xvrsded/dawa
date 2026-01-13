import http from "k6/http";
import { check, sleep } from "k6";
import { Counter } from "k6/metrics";

// Usage:
// Set the target BASE_URL and JWT token via environment variables when running k6:
// K6 example: k6 run -e BASE_URL=http://localhost:3000 -e JWT=your_jwt_here transaction_lock_test.js

export let options = {
  // default: 50 virtual users for 20s (adjust to desired concurrency)
  vus: __ENV.VUS ? parseInt(__ENV.VUS) : 20,
  duration: __ENV.DURATION || "15s",
};

const BASE_URL = __ENV.BASE_URL || "http://localhost:3000";
const AUTH_HEADER = __ENV.JWT ? `Bearer ${__ENV.JWT}` : null;

// Custom counters so we can see how many transaksi yang lolos vs yang ke-lock
export const transactionSuccess = new Counter("transaction_success");
export const transactionLocked = new Counter("transaction_locked");
export const transactionOtherError = new Counter("transaction_other_error");

export default function () {
  const url = `${BASE_URL}/api/transaction`;

  const payload = JSON.stringify({
    customer_name: "k6-test",
    wa_number: "+628123456789",
    order_number: `K6-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    total_amount: 10000,
    payment_method: "CASH",
    reciept_url: null,
    note: "k6 concurrency test",
    status: "Sukses",
    items: [
      { menu_id: "test-menu-1", qty: 1, unit_price: 10000, unit_cost: 7000 },
    ],
  });

  const params = {
    headers: {
      "Content-Type": "application/json",
    },
  };

  if (AUTH_HEADER) {
    params.headers["Authorization"] = AUTH_HEADER;
  } else {
    // If no JWT provided tests will likely return 401. Ensure you set JWT env var.
  }

  const res = http.post(url, payload, params);

  // We expect either 200/201 success OR 423 when locked
  check(res, {
    "status is 200 or 201 or 423 or 401": (r) =>
      [200, 201, 423, 401].includes(r.status),
  });

  // Update counters so summary bisa menunjukkan berapa yang lolos vs ke-lock
  if (res.status === 200 || res.status === 201) {
    transactionSuccess.add(1);
  } else if (res.status === 423) {
    transactionLocked.add(1);
  } else if (![401].includes(res.status)) {
    // selain 401 (auth salah), hitung sebagai error lain
    transactionOtherError.add(1);
  }

  // small jitter between requests
  sleep(Math.random() * 0.5);
}
