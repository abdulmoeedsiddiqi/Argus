const express = require('express');
const multer = require('multer');
const AdmZip = require('adm-zip');
const path = require('path');
const fs = require('fs');
const { execSync } = require('child_process');

const app = express();
const PORT = 4000;

// Where uploaded ZIPs are temporarily stored
const upload = multer({ dest: path.join(__dirname, 'uploads') });

// Project root (two levels up from tools/service-deployer)
const PROJECT_ROOT = path.resolve(__dirname, '..', '..');
const UPSTREAMS_DIR = path.join(PROJECT_ROOT, 'upstreams');
const COMPOSE_FILE = path.join(PROJECT_ROOT, 'deploy', 'docker-compose.yml');
const SEED_CONFIG = path.join(PROJECT_ROOT, 'deploy', 'seed', 'demo-config.yaml');

// Track deployed services
const deployedServices = [];

// Serve the web UI
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// List deployed services
app.get('/api/services', (req, res) => {
    // Read existing services from upstreams directory
    const services = [];
    if (fs.existsSync(UPSTREAMS_DIR)) {
        const dirs = fs.readdirSync(UPSTREAMS_DIR, { withFileTypes: true });
        for (const dir of dirs) {
            if (dir.isDirectory() && dir.name !== 'mock-service') {
                const servicePath = path.join(UPSTREAMS_DIR, dir.name);
                const hasDockerfile = fs.existsSync(path.join(servicePath, 'Dockerfile'));
                const files = fs.readdirSync(servicePath);
                services.push({
                    name: dir.name,
                    path: `/api/${dir.name.replace('-service', '')}`,
                    hasDockerfile,
                    files
                });
            }
        }
    }
    res.json(services);
});

// Upload and deploy a service
app.post('/api/deploy', upload.single('zipfile'), async (req, res) => {
    try {
        const { serviceName, routePath, port } = req.body;
        const zipFile = req.file;

        if (!zipFile || !serviceName || !routePath) {
            return res.status(400).json({ error: 'Missing required fields: zipfile, serviceName, routePath' });
        }

        const serviceId = serviceName.toLowerCase().replace(/[^a-z0-9-]/g, '-');
        const serviceDir = path.join(UPSTREAMS_DIR, `${serviceId}-service`);
        const servicePort = port || '8081';

        // Step 1: Extract ZIP
        console.log(`[1/5] Extracting ZIP to ${serviceDir}...`);
        if (fs.existsSync(serviceDir)) {
            fs.rmSync(serviceDir, { recursive: true });
        }
        fs.mkdirSync(serviceDir, { recursive: true });

        const zip = new AdmZip(zipFile.path);
        const entries = zip.getEntries();

        // Check if ZIP has a single root folder
        const topLevelDirs = new Set();
        entries.forEach(e => {
            const parts = e.entryName.split('/');
            if (parts.length > 1) topLevelDirs.add(parts[0]);
        });

        const hasSingleRoot = topLevelDirs.size === 1 && entries.every(e =>
            e.entryName.startsWith([...topLevelDirs][0] + '/')
        );

        if (hasSingleRoot) {
            // Strip the root folder
            const root = [...topLevelDirs][0];
            entries.forEach(entry => {
                const relativePath = entry.entryName.substring(root.length + 1);
                if (relativePath && !entry.isDirectory) {
                    const targetPath = path.join(serviceDir, relativePath);
                    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
                    fs.writeFileSync(targetPath, entry.getData());
                }
            });
        } else {
            zip.extractAllTo(serviceDir, true);
        }

        // Step 2: Detect language and create Dockerfile if missing
        console.log('[2/5] Checking for Dockerfile...');
        const files = fs.readdirSync(serviceDir);
        if (!files.includes('Dockerfile')) {
            const dockerfile = generateDockerfile(serviceDir, files, servicePort);
            fs.writeFileSync(path.join(serviceDir, 'Dockerfile'), dockerfile);
            console.log('  → Generated Dockerfile');
        }

        // Step 3: Build Docker image
        console.log('[3/5] Building Docker image...');
        const imageName = `argus-${serviceId}-service`;
        try {
            execSync(
                `docker build -t ${imageName} "${serviceDir}"`,
                { stdio: 'pipe', timeout: 120000 }
            );
        } catch (buildErr) {
            return res.status(500).json({
                error: 'Docker build failed',
                details: buildErr.stderr?.toString() || buildErr.message
            });
        }

        // Step 4: Run the container
        console.log('[4/5] Starting container...');
        const containerName = `argus-${serviceId}-1`;
        // Stop old container if exists
        try { execSync(`docker rm -f ${containerName}`, { stdio: 'pipe' }); } catch (e) {}

        try {
            execSync(
                `docker run -d --name ${containerName} --network argus_default -e SERVICE_NAME=${serviceId} ${imageName}`,
                { stdio: 'pipe' }
            );
        } catch (runErr) {
            return res.status(500).json({
                error: 'Failed to start container',
                details: runErr.stderr?.toString() || runErr.message
            });
        }

        // Step 5: Register with Admin API
        console.log('[5/5] Registering with gateway...');
        const adminToken = getAdminToken();
        if (adminToken) {
            // Register upstream
            registerUpstream(adminToken, {
                id: serviceId,
                serviceId: serviceId,
                baseUri: `http://${containerName}:${servicePort}`,
                weight: 1,
                version: 'v1'
            });

            // Register route
            registerRoute(adminToken, {
                id: serviceId,
                pathPrefix: routePath.startsWith('/') ? routePath : `/${routePath}`,
                serviceId: serviceId,
                loadBalancing: 'ROUND_ROBIN',
                timeoutMs: 5000
            });
        }

        // Clean up uploaded file
        fs.unlinkSync(zipFile.path);

        const result = {
            success: true,
            service: serviceId,
            image: imageName,
            container: containerName,
            gatewayUrl: `http://localhost:8080${routePath}`,
            message: `Service "${serviceName}" deployed! Access it at http://localhost:8080${routePath}`
        };

        deployedServices.push(result);
        console.log(`Done! Service available at http://localhost:8080${routePath}`);

        res.json(result);

    } catch (err) {
        console.error('Deploy error:', err);
        res.status(500).json({ error: err.message });
    }
});

function generateDockerfile(serviceDir, files, port) {
    // Detect by files present
    if (files.includes('package.json')) {
        return `FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --production
COPY . .
EXPOSE ${port}
CMD ["node", "${files.includes('index.js') ? 'index.js' : files.includes('server.js') ? 'server.js' : 'app.js'}"]
`;
    }

    if (files.includes('requirements.txt')) {
        return `FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
EXPOSE ${port}
CMD ["python", "${files.includes('app.py') ? 'app.py' : files.includes('server.py') ? 'server.py' : 'main.py'}"]
`;
    }

    if (files.includes('pom.xml')) {
        return `FROM maven:3.9-eclipse-temurin-21-alpine AS build
WORKDIR /src
COPY . .
RUN mvn -B package -DskipTests
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
COPY --from=build /src/target/*.jar app.jar
EXPOSE ${port}
CMD ["java", "-jar", "app.jar"]
`;
    }

    if (files.includes('go.mod')) {
        return `FROM golang:1.22-alpine AS build
WORKDIR /src
COPY . .
RUN go build -o /app/server .
FROM alpine:3.20
WORKDIR /app
COPY --from=build /app/server .
EXPOSE ${port}
CMD ["./server"]
`;
    }

    // Default: assume Node.js with a single JS file
    const jsFile = files.find(f => f.endsWith('.js'));
    return `FROM node:20-alpine
WORKDIR /app
COPY . .
EXPOSE ${port}
CMD ["node", "${jsFile || 'server.js'}"]
`;
}

function getAdminToken() {
    try {
        const result = execSync(
            `curl -s -X POST http://localhost:9000/admin/login -H "Content-Type: application/json" -d "{\\"username\\":\\"admin\\",\\"password\\":\\"admin\\"}"`,
            { stdio: 'pipe', timeout: 5000 }
        );
        const json = JSON.parse(result.toString());
        return json.token;
    } catch (e) {
        console.warn('Could not get admin token:', e.message);
        return null;
    }
}

function registerUpstream(token, upstream) {
    try {
        execSync(
            `curl -s -X POST http://localhost:9000/admin/upstreams -H "Content-Type: application/json" -H "Authorization: Bearer ${token}" -d '${JSON.stringify(upstream)}'`,
            { stdio: 'pipe', timeout: 5000 }
        );
    } catch (e) {
        console.warn('Could not register upstream:', e.message);
    }
}

function registerRoute(token, route) {
    try {
        execSync(
            `curl -s -X POST http://localhost:9000/admin/routes -H "Content-Type: application/json" -H "Authorization: Bearer ${token}" -d '${JSON.stringify(route)}'`,
            { stdio: 'pipe', timeout: 5000 }
        );
    } catch (e) {
        console.warn('Could not register route:', e.message);
    }
}

app.listen(PORT, () => {
    console.log(`\n========================================`);
    console.log(`  Argus Service Deployer`);
    console.log(`  http://localhost:${PORT}`);
    console.log(`========================================\n`);
    console.log(`Upload a ZIP file to deploy a new backend service.`);
    console.log(`The service will be automatically:`);
    console.log(`  1. Extracted`);
    console.log(`  2. Dockerized (Dockerfile generated if missing)`);
    console.log(`  3. Built & started as a container`);
    console.log(`  4. Registered with the Argus gateway\n`);
});
