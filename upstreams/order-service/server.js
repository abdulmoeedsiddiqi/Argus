const http = require('http');

const PORT = 8081;
const SERVICE = process.env.SERVICE_NAME || 'order-service';

const orders = [
  { id: 1, item: 'Pizza', quantity: 2, status: 'DELIVERED', total: 25.98 },
  { id: 2, item: 'Burger', quantity: 1, status: 'PREPARING', total: 12.99 },
  { id: 3, item: 'Sushi', quantity: 3, status: 'SHIPPED', total: 45.97 },
  { id: 4, item: 'Pasta', quantity: 1, status: 'DELIVERED', total: 15.50 },
  { id: 5, item: 'Salad', quantity: 2, status: 'PENDING', total: 18.00 }
];

function handleRequest(req, res) {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('X-Served-By', SERVICE);

  // GET /api/orders — list all orders
  if (req.url === '/api/orders' && req.method === 'GET') {
    res.writeHead(200);
    res.end(JSON.stringify({ service: 'Order Service', servedBy: SERVICE, data: orders }));
    return;
  }

  // GET /api/orders/:id — get one order
  const match = req.url.match(/^\/api\/orders\/(\d+)$/);
  if (match && req.method === 'GET') {
    const id = parseInt(match[1]);
    const order = orders.find(o => o.id === id);
    if (order) {
      res.writeHead(200);
      res.end(JSON.stringify({ service: 'Order Service', servedBy: SERVICE, data: order }));
    } else {
      res.writeHead(404);
      res.end(JSON.stringify({ error: 'Order not found', id }));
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
