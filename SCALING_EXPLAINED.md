# Scaling Explained: Multiple Instances on a Single Server

## What is a "Server"? Multiple Meanings

The term "server" can mean different things in different contexts:

```
1. Physical Machine (Hardware)
   └─ A physical computer (CPU, RAM, Storage)

2. Virtual Machine (VM)
   └─ Software emulated computer on physical machine

3. Container (Docker)
   └─ Isolated process environment on physical machine

4. Process Instance
   └─ Running application process
```

## What "Multiple Instances on a Single Server" Means

### Scenario 1: Multiple Process Instances (Same Physical Machine)

```
Physical Machine (1 Server)
┌─────────────────────────────────────────┐
│  Operating System                      │
│  ┌──────────┬──────────┬──────────┐     │
│  │Instance 1│Instance 2│Instance 3│     │
│  │Port 3000 │Port 3001 │Port 3002 │     │
│  ├──────────┼──────────┼──────────┤     │
│  │Node.js   │Node.js   │Node.js   │     │
│  │CPU: 20%  │CPU: 20%  │CPU: 20%  │     │
│  │RAM: 1GB  │RAM: 1GB  │RAM: 1GB  │     │
│  └──────────┴──────────┴──────────┘     │
│                                         │
│  Total: 8 CPU cores, 16GB RAM          │
│  Used: 3 cores, 3GB RAM (enough for    │
│        more instances)                 │
└─────────────────────────────────────────┘
```

**How it works:**
- Same physical machine
- Multiple running processes of the same application
- Each process has its own port number
- Load balancer distributes traffic among instances

### Scenario 2: Multiple Docker Containers (Same Physical Machine)

```
Physical Machine
┌─────────────────────────────────────────┐
│  Docker Engine                          │
│  ┌──────────┬──────────┬──────────┐     │
│  │Container1│Container2│Container3│     │
│  │Node.js   │Node.js   │Node.js   │     │
│  ├──────────┼──────────┼──────────┤     │
│  │App       │App       │App       │     │
│  │Port 3000 │Port 3001 │Port 3002 │     │
│  └──────────┴──────────┴──────────┘     │
│                                         │
│  Docker manages:                        │
│  - Isolated file systems                │
│  - Resource limits                      │
│  - Networking                           │
└─────────────────────────────────────────┘
```

**How it works:**
- Docker containers are lightweight virtualization
- Each container runs the same application
- Docker manages resource allocation
- Easier to scale up/down

### Scenario 3: Multiple Virtual Machines (Same Physical Host)

```
Physical Server (Host Machine)
┌─────────────────────────────────────────┐
│  Hypervisor (VMware, KVM, Hyper-V)      │
│  ┌─────────────┬─────────────┐          │
│  │  VM 1       │  VM 2       │          │
│  │  Guest OS   │  Guest OS   │          │
│  ├─────────────┼─────────────┤          │
│  │  App        │  App        │          │
│  │  Port 3000  │  Port 3000  │          │
│  │  2 vCPU     │  2 vCPU     │          │
│  │  4GB RAM    │  4GB RAM    │          │
│  └─────────────┴─────────────┘          │
│                                         │
│  Total: 8 CPU, 16GB RAM                 │
└─────────────────────────────────────────┘
```

**How it works:**
- Each VM has its own complete operating system
- Heavier resource usage than containers
- Full isolation
- Each VM can be on different physical machines later

---

## How to Run Multiple Instances

### Method 1: Multiple Processes (PM2)

```bash
# Install PM2 (Process Manager)
npm install -g pm2

# Start multiple instances
pm2 start server.js -i 4 --name "microservice-1"

# This creates 4 instances of the same app
```

**PM2 Configuration (ecosystem.config.js):**
```javascript
module.exports = {
  apps: [{
    name: 'microservice-1',
    script: './server.js',
    instances: 4,  // Number of instances
    exec_mode: 'cluster',
    port: 3000,
    env: {
      NODE_ENV: 'production',
      PORT: 3000
    }
  }]
}
```

**Port Configuration:**
```javascript
// server.js - Each instance gets a different port
class Server {
  constructor() {
    const basePort = 3000;
    const instanceId = process.env.INSTANCE_ID || 0;
    this.port = basePort + parseInt(instanceId);
    // Instance 0: Port 3000
    // Instance 1: Port 3001
    // Instance 2: Port 3002
    // Instance 3: Port 3003
  }
}
```

### Method 2: Docker Containers

**Dockerfile:**
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
EXPOSE 3000
CMD ["node", "server.js"]
```

**docker-compose.yml:**
```yaml
version: '3.8'
services:
  microservice-1:
    image: microservice-1:latest
    deploy:
      replicas: 4  # 4 instances
      resources:
        limits:
          cpus: '0.5'
          memory: 1G
    ports:
      - "3000-3003:3000"  # Map host ports 3000-3003 to container port 3000
    environment:
      - INSTANCE_ID=${TASK_SLOT}
```

**Run multiple instances:**
```bash
docker-compose up -d --scale microservice-1=4
```

### Method 3: Kubernetes

**Deployment YAML:**
```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: microservice-1
spec:
  replicas: 4  # 4 instances (pods)
  selector:
    matchLabels:
      app: microservice-1
  template:
    metadata:
      labels:
        app: microservice-1
    spec:
      containers:
      - name: microservice-1
        image: microservice-1:latest
        ports:
        - containerPort: 3000
        env:
        - name: INSTANCE_ID
          valueFrom:
            fieldRef:
              fieldPath: metadata.name
```

**Service YAML (Load Balancer):**
```yaml
apiVersion: v1
kind: Service
metadata:
  name: microservice-1-service
spec:
  selector:
    app: microservice-1
  ports:
  - protocol: TCP
    port: 80
    targetPort: 3000
  type: LoadBalancer
```

---

## Load Balancing Between Instances

### Option 1: Nginx Load Balancer

```
                    ┌─────────────┐
                    │   Client    │
                    └──────┬──────┘
                           │
                    ┌──────▼──────┐
                    │   Nginx     │
                    │  Load       │
                    │  Balancer   │
                    │  Port 80    │
                    └──────┬──────┘
                           │
        ┌──────────────────┼──────────────────┐
        │                  │                  │
┌───────▼────────┐ ┌───────▼────────┐ ┌───────▼────────┐
│  Instance 1     │ │  Instance 2     │ │  Instance 3     │
│  Port 3000      │ │  Port 3001      │ │  Port 3002      │
└─────────────────┘ └─────────────────┘ └─────────────────┘
```

**Nginx Configuration:**
```nginx
upstream microservice_1 {
    least_conn;  # Load balancing algorithm
    
    server localhost:3000 weight=1;
    server localhost:3001 weight=1;
    server localhost:3002 weight=1;
    server localhost:3003 weight=1;
}

server {
    listen 80;
    
    location / {
        proxy_pass http://microservice_1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

### Option 2: Node.js Load Balancer

```javascript
// load-balancer.js
const http = require('http');
const instances = [
    { port: 3000, connections: 0 },
    { port: 3001, connections: 0 },
    { port: 3002, connections: 0 },
    { port: 3003, connections: 0 }
];

function getInstance() {
    // Round-robin or least-connections
    const instance = instances.reduce((min, current) => 
        current.connections < min.connections ? current : min
    );
    instance.connections++;
    return instance;
}

const server = http.createServer((req, res) => {
    const instance = getInstance();
    
    // Forward request to instance
    const proxyReq = http.request({
        hostname: 'localhost',
        port: instance.port,
        path: req.url,
        method: req.method,
        headers: req.headers
    }, (proxyRes) => {
        instance.connections--;
        res.writeHead(proxyRes.statusCode, proxyRes.headers);
        proxyRes.pipe(res);
    });

    req.pipe(proxyReq);
});

server.listen(80);
console.log('Load balancer running on port 80');
```

---

## Practical Example: Scaling Your Microservice

### Step 1: Update server.js to Support Dynamic Ports

```javascript
// microservice_1/server.js
class Server {
  constructor() {
    // Support INSTANCE_ID from environment
    const instanceId = parseInt(process.env.INSTANCE_ID || '0');
    const basePort = parseInt(process.env.BASE_PORT || '3000');
    this.port = basePort + instanceId;
    
    console.log(`Starting instance ${instanceId} on port ${this.port}`);
    
    this.server = http.createServer(this.handleServerCreation.bind(this));
    this.request = new Request();
  }
  
  // ... rest of the code
}
```

### Step 2: Create Startup Script

```bash
#!/bin/bash
# start-instances.sh

INSTANCE_COUNT=4
BASE_PORT=3000

for i in $(seq 0 $(($INSTANCE_COUNT - 1))); do
  INSTANCE_ID=$i PORT=$(($BASE_PORT + $i)) node server.js &
  echo "Started instance $i on port $(($BASE_PORT + $i))"
done

wait
```

### Step 3: Run Multiple Instances

```bash
# Make script executable
chmod +x start-instances.sh

# Start 4 instances
./start-instances.sh

# Output:
# Starting instance 0 on port 3000
# Starting instance 1 on port 3001
# Starting instance 2 on port 3002
# Starting instance 3 on port 3003
```

### Step 4: Test Load Balancing

```bash
# Make requests (should distribute across instances)
for i in {1..10}; do
  curl http://localhost:3000/users
done
```

---

## Resource Management

### Monitoring Instance Health

```javascript
// health-check.js
const instances = [
  { port: 3000, healthy: true },
  { port: 3001, healthy: true },
  { port: 3002, healthy: true },
  { port: 3003, healthy: true }
];

async function healthCheck(instance) {
  try {
    const response = await fetch(`http://localhost:${instance.port}/health`);
    instance.healthy = response.ok;
  } catch (error) {
    instance.healthy = false;
  }
}

// Check all instances every 10 seconds
setInterval(() => {
  instances.forEach(healthCheck);
}, 10000);
```

### Resource Limits (Docker)

```yaml
version: '3.8'
services:
  microservice-1:
    image: microservice-1:latest
    deploy:
      replicas: 4
      resources:
        limits:
          cpus: '0.5'      # Max 50% of 1 CPU core
          memory: 1G       # Max 1GB RAM per instance
        reservations:
          cpus: '0.25'     # Min 25% of 1 CPU core
          memory: 512M     # Min 512MB RAM per instance
```

---

## Scaling Levels Summary

```
Level 1: Process-Level Scaling (Single Server)
├─ Multiple Node.js processes
├─ Same codebase
├─ Different ports
├─ Managed by PM2
└─ Good for: Utilizing multi-core CPUs

Level 2: Container-Level Scaling (Single Server)
├─ Multiple Docker containers
├─ Isolated environments
├─ Resource limits
├─ Managed by Docker
└─ Good for: Better isolation, easier deployment

Level 3: VM-Level Scaling (Single Physical Machine)
├─ Multiple virtual machines
├─ Complete OS isolation
├─ Managed by Hypervisor
└─ Good for: Maximum isolation, different OS needs

Level 4: Multi-Server Scaling (Multiple Physical Machines)
├─ Physical servers in data center
├─ Maximum scalability
├─ Managed by cloud providers
└─ Good for: Enterprise scale, high availability
```

---

## Real-World Example: E-commerce During Sale

```
Normal Load (100 requests/sec):
┌─────────────┐
│ 1 Instance  │
│ Port 3000   │
│ 20% CPU     │
│ 512MB RAM   │
└─────────────┘

Peak Load (10,000 requests/sec during Black Friday):
┌──────────┬──────────┬──────────┬──────────┐
│Instance 1│Instance 2│Instance 3│Instance 4│
│Port 3000 │Port 3001 │Port 3002 │Port 3003 │
│  80% CPU │  80% CPU │  80% CPU │  80% CPU │
│  2GB RAM │  2GB RAM │  2GB RAM │  2GB RAM │
└──────────┴──────────┴──────────┴──────────┘
        │
        ▼
┌──────────────┐
│ Load Balancer│
│  Nginx/K8s   │
└──────────────┘
```

**Auto-scaling:**
```bash
# Monitor CPU usage
if average_cpu > 70%:
    scale_up_instances()  # Add more instances
elif average_cpu < 30%:
    scale_down_instances()  # Remove instances
```

---

## Summary

### "Single Server with Multiple Instances" Means:

1. **Single Physical Machine**
   - Running multiple processes/containers
   - Sharing CPU, RAM, Storage
   - Managed by process manager or Docker

2. **Benefits:**
   - Utilize multi-core CPUs
   - Better resource utilization
   - Improved reliability (if one crashes, others continue)
   - Cost-effective (one machine, multiple instances)

3. **When to Use:**
   - High traffic on single machine
   - Multi-core CPU available
   - Need better resource utilization
   - Before scaling to multiple physical machines

### The Evolution Path:

```
1. Single Process → 2. Multiple Instances → 3. Multiple Servers
(1 core)        (Multi-core)           (Cloud scaling)
```

The current CQRS implementation with multiple instances on a single server is the perfect stepping stone to true microservices architecture!