const http = require('http');

const PORT = parseInt(process.env.PORT || '8081', 10);
const SERVICE = process.env.SERVICE_NAME || 'product-service';

const products = [
  { id: 1, name: 'Laptop', price: 999.99, category: 'Electronics', inStock: true },
  { id: 2, name: 'Headphones', price: 49.99, category: 'Electronics', inStock: true },
  { id: 3, name: 'Keyboard', price: 79.99, category: 'Accessories', inStock: false },
  { id: 4, name: 'Mouse', price: 29.99, category: 'Accessories', inStock: true },
  { id: 5, name: 'Monitor', price: 349.99, category: 'Electronics', inStock: true }
];

function handleRequest(req, res) {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('X-Served-By', SERVICE);

  // GET /api/products — list all products
  if (req.url === '/api/products' && req.method === 'GET') {
    res.writeHead(200);
    res.end(JSON.stringify({ service: 'Product Service', servedBy: SERVICE, data: products }));
    return;
  }

  // GET /api/products/:id — get one product
  const match = req.url.match(/^\/api\/products\/(\d+)$/);
  if (match && req.method === 'GET') {
    const id = parseInt(match[1]);
    const product = products.find(p => p.id === id);
    if (product) {
      res.writeHead(200);
      res.end(JSON.stringify({ service: 'Product Service', servedBy: SERVICE, data: product }));
    } else {
      res.writeHead(404);
      res.end(JSON.stringify({ error: 'Product not found', id }));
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
