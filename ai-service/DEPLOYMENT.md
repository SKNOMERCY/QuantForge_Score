# QuantForge Score AI Service - Deployment Guide

## Configuration

### Environment Variables

```bash
# Backend URL (for CORS whitelist)
BACKEND_URL=http://localhost:4000

# Model artifact path
MODEL_ARTIFACT_PATH=artifacts/xgb_trust_score_model.json

# Training data size (for fallback training if model missing)
TRAINING_ROWS=10000

# Logging
LOG_LEVEL=INFO
```

### Docker Build

```dockerfile
FROM python:3.11-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Create artifacts directory for model persistence
RUN mkdir -p artifacts

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

### Docker Run

```bash
# Development
docker run -it \
  -e BACKEND_URL=http://host.docker.internal:4000 \
  -p 8000:8000 \
  quantforge-score-ai:latest

# Production
docker run -d \
  -e BACKEND_URL=https://api.quantforge.com \
  -e LOG_LEVEL=INFO \
  -v /persistent/artifacts:/app/artifacts \
  -p 8000:8000 \
  --health-cmd="curl -f http://localhost:8000/health || exit 1" \
  --health-interval=30s \
  --health-timeout=10s \
  --health-retries=3 \
  quantforge-score-ai:latest
```

## Kubernetes Deployment

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: quantforge-ai-service
  namespace: quantforge
spec:
  replicas: 2
  selector:
    matchLabels:
      app: quantforge-ai
  template:
    metadata:
      labels:
        app: quantforge-ai
    spec:
      containers:
      - name: ai-service
        image: quantforge-score-ai:latest
        imagePullPolicy: Always
        ports:
        - containerPort: 8000
          name: http
        env:
        - name: BACKEND_URL
          value: "http://backend-service:4000"
        - name: LOG_LEVEL
          value: "INFO"
        resources:
          requests:
            memory: "512Mi"
            cpu: "500m"
          limits:
            memory: "1Gi"
            cpu: "1000m"
        livenessProbe:
          httpGet:
            path: /health
            port: 8000
          initialDelaySeconds: 30
          periodSeconds: 10
          timeoutSeconds: 5
          failureThreshold: 3
        readinessProbe:
          httpGet:
            path: /readiness
            port: 8000
          initialDelaySeconds: 10
          periodSeconds: 5
          timeoutSeconds: 3
          failureThreshold: 2
        volumeMounts:
        - name: model-artifacts
          mountPath: /app/artifacts
      volumes:
      - name: model-artifacts
        persistentVolumeClaim:
          claimName: quantforge-model-artifacts

---
apiVersion: v1
kind: Service
metadata:
  name: ai-service
  namespace: quantforge
spec:
  selector:
    app: quantforge-ai
  ports:
  - port: 8000
    targetPort: 8000
    name: http
  type: ClusterIP
```

## Health Checks

### Liveness (Service is running)
```bash
curl http://localhost:8000/health
# Returns: 200 OK
```

### Readiness (Service can handle requests)
```bash
curl http://localhost:8000/readiness
# Returns: 200 OK if model loaded, 503 if not
```

### Model Status
```bash
curl http://localhost:8000/model/metrics
# Returns: Model accuracy, AUC, feature importance, request stats
```

## Testing

### Local Testing

```bash
# Install dependencies
pip install -r requirements.txt

# Run tests
pytest tests/

# Train model
python train_model.py --rows 5000 --seed 42

# Start service
uvicorn app.main:app --reload --port 8000

# Test prediction
curl -X POST http://localhost:8000/predict \
  -H "Content-Type: application/json" \
  -d '{
    "income": 45000,
    "expenses": 28000,
    "savings": 25000,
    "upi_transactions": 87,
    "business_age": 3.5,
    "weather_score": 72
  }'
```

### Load Testing (Demo Readiness)

```bash
# Install locust
pip install locust

# Run locust
locust -f tests/locustfile.py --host http://localhost:8000

# Then visit http://localhost:8089
# Set users=10, spawn rate=2, run for 60s
```

## Monitoring

### Prometheus Metrics

Metrics are exposed at `/metrics` (if prometheus-client added):

```bash
# Install
pip install prometheus-client

# Then metrics exported automatically:
# - requests_total (counter)
# - request_duration_seconds (histogram)
# - prediction_errors_total (counter)
```

### Log Aggregation

All logs include:
- `timestamp` — ISO format UTC
- `request_id` — Correlation ID for tracing
- `method` / `path` — HTTP details
- `status_code` — Response code
- `process_time_ms` — Request latency

Parse logs with:
```bash
# Tail live logs
docker logs -f container_name

# Filter errors
docker logs container_name | grep "ERROR"

# Extract request times
docker logs container_name | grep "process_time_ms"
```

## Scaling

### Single Container

- CPU: 0.5-1 vCPU per pod
- Memory: 512 MB - 1 GB
- Throughput: ~50-100 requests/sec (depends on model size)

### Multi-Pod

- Use Kubernetes HPA (Horizontal Pod Autoscaler)
- Scale based on CPU (target: 70%) or request latency (target: <500ms)

```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: ai-service-hpa
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: quantforge-ai-service
  minReplicas: 2
  maxReplicas: 10
  metrics:
  - type: Resource
    resource:
      name: cpu
      target:
        type: Utilization
        averageUtilization: 70
```

## Troubleshooting

### Model fails to load on startup

```bash
# Check logs
docker logs quantforge-ai-service

# Verify artifacts exist
ls -la artifacts/

# Retrain model
python train_model.py --rows 10000

# Restart container
docker restart quantforge-ai-service
```

### Predictions are slow

```bash
# Check service metrics
curl http://localhost:8000/model/metrics | jq .service_stats

# Check container resources
docker stats quantforge-ai-service

# If CPU-bound: increase CPU allocation
# If Memory-bound: increase memory, consider reducing batch size
```

### CORS errors

```bash
# Check CORS config in app/main.py
# Ensure BACKEND_URL environment variable is set correctly

export BACKEND_URL=http://your-backend-domain:4000
docker restart quantforge-ai-service
```

### Out-of-memory errors

```bash
# Reduce model size
python train_model.py --rows 5000

# Or increase container memory limit (Kubernetes)
# Increase memory requests/limits in deployment YAML
```

## Rollback

```bash
# View deployment history
kubectl rollout history deployment/quantforge-ai-service

# Rollback to previous version
kubectl rollout undo deployment/quantforge-ai-service

# Rollback to specific revision
kubectl rollout undo deployment/quantforge-ai-service --to-revision=2
```

## Performance Benchmarks

Expected latencies (on 1 vCPU, 1 GB RAM):

| Operation | Latency | Notes |
|-----------|---------|-------|
| Model load | 2-5s | Once at startup |
| Prediction | 100-200ms | Per request |
| SHAP explanation | 50-100ms | Included in prediction |
| Health check | <10ms | No model inference |

## Security

### Input Validation

- All inputs validated against Pydantic schemas
- Ranges validated (income, expenses, etc.)
- NaN/Inf values rejected
- Out-of-range values logged as warnings but accepted (model can extrapolate)

### CORS

- Whitelist backend domain only
- No wildcard origins
- POST and GET methods only

### Rate Limiting

- Implement via reverse proxy (nginx, Caddy)
- Recommended: 100 requests/min per client

```nginx
# Nginx rate limiting
limit_req_zone $binary_remote_addr zone=ai_api:10m rate=100r/m;
location /predict {
    limit_req zone=ai_api burst=10;
    proxy_pass http://localhost:8000;
}
```

## Maintenance

### Daily Checks

```bash
# Monitor error rate
curl http://localhost:8000/model/metrics | jq '.service_stats.errors'

# Check average latency
curl http://localhost:8000/model/metrics | jq '.service_stats.avg_prediction_time_ms'
```

### Weekly Tasks

- Review logs for patterns
- Check model performance metrics
- Verify CORS whitelist up-to-date

### Monthly Tasks

- Retrain model with new data (if available)
- Performance profiling
- Update dependencies (security patches)

## Support

- **Logs:** `docker logs <container_id>`
- **Metrics:** `curl http://localhost:8000/model/metrics`
- **Docs:** `http://localhost:8000/docs` (Swagger UI)
- **API Reference:** `http://localhost:8000/redoc` (ReDoc)
