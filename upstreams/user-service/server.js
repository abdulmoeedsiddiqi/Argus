const http = require('http');

const PORT = parseInt(process.env.PORT || '8081', 10);
const SERVICE = process.env.SERVICE_NAME || 'user-service';

const users = [
  { id: 1, name: 'Alice Johnson', email: 'alice@example.com', role: 'admin' },
  { id: 2, name: 'Bob Smith', email: 'bob@example.com', role: 'user' },
  { id: 3, name: 'Charlie Brown', email: 'charlie@example.com', role: 'user' },
  { id: 4, name: 'Diana Prince', email: 'diana@example.com', role: 'moderator' },
  { id: 5, name: 'Eve Wilson', email: 'eve@example.com', role: 'user' }
];

function handleRequest(req, res) {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('X-Served-By', SERVICE);

  // GET /api/users — list all users
  if (req.url === '/api/users' && req.method === 'GET') {
    res.writeHead(200);
    res.end(JSON.stringify({ service: 'User Service', servedBy: SERVICE, data: users }));
    return;
  }

  // GET /api/users/:id — get one user
  const match = req.url.match(/^\/api\/users\/(\d+)$/);
  if (match && req.method === 'GET') {
    const id = parseInt(match[1]);
    const user = users.find(u => u.id === id);
    if (user) {
      res.writeHead(200);
      res.end(JSON.stringify({ service: 'User Service', servedBy: SERVICE, data: user }));
    } else {
      res.writeHead(404);
      res.end(JSON.stringify({ error: 'User not found', id }));
    }
    return;
  }

  // Health check
  if (req.url === '/health') {
    res.writeHead(200);
    res.end(JSON.stringify({ status: 'UP', service: SERVICE }));
    return;
  }

  res.writeHead(404);
  res.end(JSON.stringify({ error: 'Not found' }));
}

const server = http.createServer(handleRequest);
server.listen(PORT, () => console.log(`${SERVICE} running on port ${PORT}`));
