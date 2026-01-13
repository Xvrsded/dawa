import http from "k6/http";
import { check, sleep } from "k6";
import { Counter, Rate } from "k6/metrics";

// Custom metrics
export const loginSuccess = new Counter("login_success");
export const loginFailure = new Counter("login_failure");
export const loginRate = new Rate("login_success_rate");

// Test users credentials (50 users: outlet01..outlet50 / password01..password50)
const TOTAL_USERS = 10;
const TEST_USERS = Array.from({ length: TOTAL_USERS }, (_, i) => {
  const index = (i + 1).toString().padStart(2, "0");
  return {
    username: `outlet${index}`,
    password: `password${index}`,
  };
});

// K6 options
export let options = {
  // 10 virtual users (one for each test user)
  vus: __ENV.VUS ? parseInt(__ENV.VUS) : 10,
  duration: __ENV.DURATION || "30s",
  thresholds: {
    // 95% of requests should complete within 2s
    http_req_duration: ["p(95)<2000"],
    // 99% of login attempts should succeed
    login_success_rate: ["rate>0.99"],
    // Less than 1% of requests should fail
    http_req_failed: ["rate<0.01"],
  },
};

const BASE_URL = __ENV.BASE_URL || "http://localhost:3000";
const LOGIN_ENDPOINT = `${BASE_URL}/api/auth/login`;

export default function () {
  // Select a random user from the test users array
  const userIndex = Math.floor(Math.random() * TEST_USERS.length);
  const user = TEST_USERS[userIndex];

  // Prepare login payload
  const payload = JSON.stringify({
    username: user.username,
    password: user.password,
  });

  const params = {
    headers: {
      "Content-Type": "application/json",
    },
  };

  // Send login request
  const res = http.post(LOGIN_ENDPOINT, payload, params);

  // Check response
  const success = check(res, {
    "status is 200": (r) => r.status === 200,
    "response has user data": (r) => {
      try {
        const body = JSON.parse(r.body);
        return body.user && body.user.username;
      } catch {
        return false;
      }
    },
    "response has cookie": (r) => {
      const cookies = r.cookies;
      return cookies && cookies.auth_token && cookies.auth_token.length > 0;
    },
  });

  // Update metrics
  if (success && res.status === 200) {
    loginSuccess.add(1);
    loginRate.add(1);
  } else {
    loginFailure.add(1);
    loginRate.add(0);
    console.error(
      `Login failed for ${user.username}: Status ${res.status}, Body: ${res.body}`
    );
  }

  // Small random sleep between requests (0.5-1.5 seconds)
  sleep(0.5 + Math.random());
}

// Optional: Export summary to JSON file
// To use: k6 run --summary-export=scripts/k6/login_test_summary.json scripts/k6/login_test.js
