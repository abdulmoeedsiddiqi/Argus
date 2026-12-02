import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';

const rateLimited = new Rate('rate_limited');

export const options = {
  scenarios: {
    burst: {
      executor: 'constant-arrival-rate',
      rate: 200,
      timeUnit: '1s',
      duration: '30s',
      preAllocatedVUs: 50,
      maxVUs: 200,
    },
  },
  thresholds: {
    rate_limited: ['rate>0.3'],
  },
};

const BASE_URL = __ENV.GATEWAY_URL || 'http://localhost:8080';
const API_KEY = __ENV.API_KEY || 'test-key-1';

export default function () {
  const res = http.get(`${BASE_URL}/users`, {
    headers: { 'X-API-Key': API_KEY },
  });

  check(res, {
    'not server error': (r) => r.status < 500,
  });

  rateLimited.add(res.status === 429);
}
