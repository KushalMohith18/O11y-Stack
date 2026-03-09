# Kubernetes Observability Stack with ELK, APM, and Metricbeat

## Overview

This project demonstrates how to build a **complete observability stack on Kubernetes using plain YAML manifests** (no Helm) with the Elastic Stack:

* **Elasticsearch 8.12.0** → Central data store for metrics and traces
* **Kibana 8.12.0** → Visualization and analytics interface
* **APM Server 7.17.20** → Application Performance Monitoring for distributed tracing
* **Metricbeat 8.12.0** → System and container metrics collection (DaemonSet)
* **Node.js Application** → Sample Express app instrumented with Elastic APM

This stack enables full-stack observability:

* **Application traces** → Request flows, latency, and errors
* **Application metrics** → Throughput, response times, and error rates
* **Infrastructure metrics** → CPU, memory, and container health

Perfect for learning **DevOps observability**, Kubernetes monitoring patterns, and APM-driven performance analysis.

---

## Architecture

```
┌──────────────────────────┐
│   Node.js Express App    │
│  Port: 3000 (NodePort)   │
│  + elastic-apm-node      │
└─────────┬────────────────┘
          │ APM traces
          ▼
┌──────────────────────────┐
│      APM Server          │
│  Port: 8200 (ClusterIP)  │
│  Version: 7.17.20        │
└─────────┬────────────────┘
          │
          ▼
┌──────────────────────────┐      ┌──────────────────────────┐
│     Elasticsearch        │◄─────│      Metricbeat          │
│  Port: 9200 (ClusterIP)  │      │    (DaemonSet)           │
│  Version: 8.12.0         │      │  Version: 8.12.0         │
│  Single-node cluster     │      │  Collects node metrics   │
└─────────┬────────────────┘      └──────────────────────────┘
          │
          ▼
┌──────────────────────────┐
│        Kibana            │
│  Port: 5602 (NodePort)   │
│  Version: 8.12.0         │
└──────────────────────────┘
```

**Data Flow:**
1. Node.js app sends APM traces → APM Server → Elasticsearch
2. Metricbeat collects metrics → Elasticsearch
3. Kibana visualizes all data from Elasticsearch

---

## Project Structure

```
O11y-Stack/
├── ElasticSearch/
│   └── elasticsearch.yaml      # Elasticsearch Deployment + Service
├── Node-logger/
│   ├── Dockerfile              # Node.js app container build
│   ├── node-app.yaml           # Node.js Deployment + NodePort Service
│   ├── package.json            # NPM dependencies
│   └── server.js               # Express app with APM instrumentation
├── apm-server.yaml             # APM Server Deployment + Service
├── kibana.yaml                 # Kibana Deployment + NodePort Service
├── metricbeat.yaml             # Metricbeat DaemonSet
└── README.md                   # This file
```

---

## Prerequisites

Ensure you have the following installed:

* **Kubernetes cluster** (Minikube, Kind, K3s, or cloud-managed)
* **kubectl** (configured to access your cluster)
* **Docker** (for building the Node.js image)
* **Docker Hub account** (or other container registry)

### Start Minikube (if using locally)

```bash
minikube start --memory=4096 --cpus=2
```

---

## Deployment Guide

### Step 1 — Deploy Elasticsearch

Elasticsearch is the central data store for all metrics and traces.

```bash
kubectl apply -f ElasticSearch/elasticsearch.yaml
```

**What this deploys:**
- Single-node Elasticsearch 8.12.0 cluster
- Security disabled (`xpack.security.enabled=false`) for simplicity
- ClusterIP service on port 9200

**Verify deployment:**

```bash
kubectl get pods -l app=elasticsearch
kubectl get svc elasticsearch
```

Wait for the pod to be `Running`:

```bash
kubectl wait --for=condition=ready pod -l app=elasticsearch --timeout=300s
```

**Test Elasticsearch:**

```bash
kubectl port-forward svc/elasticsearch 9200:9200
# In another terminal:
curl http://localhost:9200
```

---

### Step 2 — Deploy Kibana

Kibana provides the web UI for visualizing observability data.

```bash
kubectl apply -f kibana.yaml
```

**What this deploys:**
- Kibana 8.12.0 connected to Elasticsearch
- NodePort service on port 5602

**Verify deployment:**

```bash
kubectl get pods -l app=kibana
kubectl get svc kibana
```

**Access Kibana:**

Option 1 - Port forward:
```bash
kubectl port-forward svc/kibana 5602:5602
# Open browser: http://localhost:5602
```

Option 2 - NodePort (Minikube):
```bash
minikube service kibana --url
```

---

### Step 3 — Deploy APM Server

APM Server receives traces from instrumented applications.

```bash
kubectl apply -f apm-server.yaml
```

**What this deploys:**
- APM Server 7.17.20
- Anonymous authentication enabled
- Data streams disabled for compatibility
- ClusterIP service on port 8200

**Verify deployment:**

```bash
kubectl get pods -l app=apm-server
kubectl logs -l app=apm-server
```

---

### Step 4 — Deploy Metricbeat

Metricbeat collects system and container metrics.

```bash
kubectl apply -f metricbeat.yaml
```

**What this deploys:**
- DaemonSet (one pod per node)
- Metricbeat 8.12.0
- Runs as root to access host metrics

**Verify deployment:**

```bash
kubectl get daemonset metricbeat
kubectl get pods -l app=metricbeat
```

---

### Step 5 — Build and Deploy Node.js Application

#### 5.1 Review Application Code

The Node.js app includes APM instrumentation:

**server.js** highlights:
```javascript
require('elastic-apm-node').start({
  serviceName: 'nodejs-demo',
  serverUrl: 'http://apm-server:8200'
})
```

**Endpoints:**
- `GET /` → Returns "Hello from NodeJS with APM!"
- `GET /slow` → Simulates slow request (2s delay)
- `GET /error` → Throws error for testing error tracking

**Dependencies (package.json):**
```json
{
  "name": "node-apm-app",
  "version": "1.0.0",
  "main": "server.js",
  "dependencies": {
    "express": "^4.18.2",
    "elastic-apm-node": "^4.0.0"
  }
}
```

#### 5.2 Build Docker Image

Navigate to the Node-logger directory:

```bash
cd Node-logger
```

Build the image (replace `<your-dockerhub-username>`):

```bash
docker build -t <your-dockerhub-username>/node-runner:latest .
```

Push to Docker Hub:

```bash
docker push <your-dockerhub-username>/node-runner:latest
```

**Note:** Update `node-app.yaml` with your image name if different from `theyounglord18/node-runner:latest`.

#### 5.3 Deploy to Kubernetes

```bash
kubectl apply -f node-app.yaml
```

**Verify deployment:**

```bash
kubectl get pods -l app=nodejs
kubectl get svc nodejs-service
kubectl logs -l app=nodejs
```

---

### Step 6 — Generate Application Traffic

To see traces in Kibana, generate requests to the Node.js app.

**Option 1 - Port forward:**

```bash
kubectl port-forward svc/nodejs-service 3000:3000
```

Then in another terminal:

```bash
# Normal request
curl http://localhost:3000

# Slow request (2s delay)
curl http://localhost:3000/slow

# Error request
curl http://localhost:3000/error
```

**Option 2 - NodePort (Minikube):**

```bash
# Get service URL
minikube service nodejs-service --url

# Use the returned URL
curl http://<minikube-ip>:<nodeport>/
curl http://<minikube-ip>:<nodeport>/slow
curl http://<minikube-ip>:<nodeport>/error
```

**Generate load for testing:**

```bash
for i in {1..50}; do curl http://localhost:3000; done
for i in {1..20}; do curl http://localhost:3000/slow; done
for i in {1..10}; do curl http://localhost:3000/error; done
```

---

## Viewing Observability Data in Kibana

### Access Kibana

1. Port forward: `kubectl port-forward svc/kibana 5602:5602`
2. Open browser: `http://localhost:5602`
3. Click the menu icon (☰) → **Observability**

### APM Traces and Metrics

1. Navigate to: **Observability → APM → Services**
2. You should see: **nodejs-demo**
3. Click on the service to view:
   - **Latency distribution** (p50, p95, p99)
   - **Throughput** (requests per minute)
   - **Error rate**
   - **Transaction timeline**
   - **Service map** (shows dependencies)

### Explore Transactions

- Click **Transactions** tab
- See breakdown by endpoint (`GET /`, `GET /slow`, `GET /error`)
- Click individual transactions to see:
  - Flame graphs
  - Span timings
  - Metadata

### Infrastructure Metrics (Metricbeat)

1. Navigate to: **Observability → Infrastructure → Inventory**
2. View Kubernetes nodes and containers
3. See CPU, memory, and network metrics

### Create Dashboards

1. Navigate to: **Observability → Dashboards**
2. Explore pre-built dashboards or create custom ones

---

## Validation and Troubleshooting

### Check All Pods

```bash
kubectl get pods
```

All pods should be `Running` or `Completed`.

### Verify Elasticsearch Indices

```bash
kubectl exec -it $(kubectl get pod -l app=elasticsearch -o jsonpath='{.items[0].metadata.name}') -- curl -X GET "localhost:9200/_cat/indices?v"
```

Expected indices:
- `metricbeat-*` → Metricbeat data
- `apm-*` → APM traces and metrics

### Check Logs

**Elasticsearch:**
```bash
kubectl logs -l app=elasticsearch
```

**Kibana:**
```bash
kubectl logs -l app=kibana
```

**APM Server:**
```bash
kubectl logs -l app=apm-server
```

**Node.js App:**
```bash
kubectl logs -l app=nodejs
```

**Metricbeat:**
```bash
kubectl logs -l app=metricbeat
```

### Test Connectivity

**From Node.js pod to APM Server:**
```bash
kubectl exec -it $(kubectl get pod -l app=nodejs -o jsonpath='{.items[0].metadata.name}') -- wget -O- http://apm-server:8200
```

**From APM Server to Elasticsearch:**
```bash
kubectl exec -it $(kubectl get pod -l app=apm-server -o jsonpath='{.items[0].metadata.name}') -- curl http://elasticsearch:9200
```

---

## Features Implemented

✅ **Elasticsearch single-node cluster** with security disabled  
✅ **Kibana web UI** accessible via NodePort  
✅ **APM Server** for distributed tracing  
✅ **Metricbeat DaemonSet** for infrastructure metrics  
✅ **Node.js Express app** with elastic-apm-node instrumentation  
✅ **Three test endpoints:** normal, slow (2s), and error  
✅ **Full observability pipeline** from app → APM → Elasticsearch → Kibana  

---

## Technology Stack

| Component      | Version   | Purpose                              |
|----------------|-----------|--------------------------------------|
| Elasticsearch  | 8.12.0    | Data store for metrics and traces    |
| Kibana         | 8.12.0    | Visualization and analytics UI       |
| APM Server     | 7.17.20   | Collects and processes APM data      |
| Metricbeat     | 8.12.0    | System and container metrics         |
| Node.js        | 18-alpine | Runtime for Express application      |
| Express        | 4.18.2    | Web application framework            |
| elastic-apm-node | 4.0.0   | APM agent for Node.js                |

---

## Cleanup

Remove all deployed resources:

```bash
kubectl delete -f Node-logger/node-app.yaml
kubectl delete -f metricbeat.yaml
kubectl delete -f apm-server.yaml
kubectl delete -f kibana.yaml
kubectl delete -f ElasticSearch/elasticsearch.yaml
```

Or delete by labels:

```bash
kubectl delete all -l app=nodejs
kubectl delete all -l app=metricbeat
kubectl delete all -l app=apm-server
kubectl delete all -l app=kibana
kubectl delete all -l app=elasticsearch
```

---

## Future Enhancements

- [ ] Add **Filebeat** for log aggregation
- [ ] Implement **persistent volumes** for Elasticsearch data
- [ ] Add **Elastic Agent** for unified telemetry
- [ ] Configure **TLS/SSL** for production security
- [ ] Set up **alerting rules** for error rates and latency
- [ ] Add **Service Level Objectives (SLOs)**
- [ ] Implement **OpenTelemetry** support
- [ ] Create **Helm charts** for easier deployment
- [ ] Add horizontal pod autoscaling
- [ ] Implement **real user monitoring (RUM)**

---

## Author

**Kushal Mohith**  
DevOps Engineer | Observability & Kubernetes Monitoring

---

## License

This project is open source and available for educational purposes.
