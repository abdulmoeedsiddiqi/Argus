import http from 'k6/http';
import { check } from 'k6';
import { Rate } from 'k6/metrics';

const blocked = new Rate('blocked');

export const options = {
  scenarios: {
    brute_force: {
      executor: 'constant-arrival-rate',
      rate: 50,
      timeUnit: '1s',
      duration: '1m',
      preAllocatedVUs: 20,
      maxVUs: 100,
    },
  },
  thresholds: {
    blocked: ['rate>0.5'],
  },
};

const BASE_URL = __ENV.GATEWAY_URL || 'http://localhost:8080';

export default function () {
  const res = http.get(`${BASE_URL}/users`, {
    headers: { 'X-API-Key': 'invalid-key-' + Math.random() },
  });

  check(res, {
    'rejected with 401 or 403': (r) => r.status === 401 || r.status === 403,
  });

  blocked.add(res.status === 403);
}
