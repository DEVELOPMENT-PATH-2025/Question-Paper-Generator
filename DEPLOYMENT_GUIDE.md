# AI Question Paper Generation System - Deployment Guide

## 🚀 Quick Start Guide

This guide will help you deploy and run the complete AI-powered question paper generation system.

## 📋 Prerequisites

### System Requirements
- **Node.js**: 18+ LTS
- **Python**: 3.9+
- **Docker**: Latest version (optional but recommended)
- **MongoDB**: 6.0+ or MongoDB Atlas account
- **Redis**: 7.0+

### API Keys Required
- **OpenAI API Key** (for GPT-4 question generation)
- **Anthropic API Key** (optional backup)
- **AWS Account** (for S3 storage and deployment)

## 🛠️ Installation Methods

### Method 1: Docker Deployment (Recommended)

1. **Clone the Repository**
   ```bash
   git clone <repository-url>
   cd ai-question-paper-system
   ```

2. **Set Environment Variables**
   ```bash
   cp .env.example .env
   # Edit .env with your API keys and configuration
   ```

3. **Start with Docker Compose**
   ```bash
   cd docker
   docker-compose up --build
   ```

4. **Access the Application**
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:5000
   - AI Services: http://localhost:8000
   - API Documentation: http://localhost:5000/api-docs

### Method 2: Manual Setup

#### Backend Setup
```bash
cd backend
npm install
cp .env.example .env
# Configure your MongoDB URI and other settings
npm run build
npm start
```

#### Frontend Setup
```bash
cd frontend
npm install
npm start
```

#### AI Services Setup
```bash
cd ai-services
pip install -r requirements.txt
python -m uvicorn src.main:app --reload --host 0.0.0.0 --port 8000
```

## 🔧 Configuration

### Environment Variables

#### Backend (.env)
```env
# Database
MONGODB_URI=mongodb://localhost:27017/ai_question_paper
REDIS_URL=redis://localhost:6379

# JWT Security
JWT_SECRET=your-super-secure-jwt-secret
JWT_EXPIRE=24h

# AI Services
AI_SERVICE_URL=http://localhost:8000

# AWS Configuration
AWS_ACCESS_KEY_ID=your-aws-access-key
AWS_SECRET_ACCESS_KEY=your-aws-secret-key
AWS_S3_BUCKET=your-s3-bucket-name
AWS_REGION=us-east-1

# Email Configuration
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-email-password

# Application
NODE_ENV=production
PORT=5000
```

#### AI Services (.env)
```env
# AI API Keys
OPENAI_API_KEY=your-openai-api-key
ANTHROPIC_API_KEY=your-anthropic-api-key
COHERE_API_KEY=your-cohere-api-key

# Database
MONGODB_URI=mongodb://localhost:27017/ai_question_paper
REDIS_URL=redis://localhost:6379

# Application
HOST=0.0.0.0
PORT=8000
DEBUG=false
USE_LOCAL_MODELS=false

# Security
ALLOWED_ORIGINS=["http://localhost:3000", "https://yourdomain.com"]
```

#### Frontend (.env)
```env
REACT_APP_API_URL=http://localhost:5000
REACT_APP_AI_SERVICE_URL=http://localhost:8000
REACT_APP_ENVIRONMENT=production
```

## 📊 Database Setup

### MongoDB Atlas (Recommended)
1. Create a MongoDB Atlas cluster
2. Create a database user
3. Whitelist your IP address
4. Copy the connection string to `MONGODB_URI`

### Local MongoDB
```bash
# Install MongoDB
# Ubuntu/Debian
sudo apt-get install -y mongodb

# macOS
brew install mongodb/brew/mongodb-community

# Start MongoDB service
sudo service mongod start
```

### Redis Setup
```bash
# Ubuntu/Debian
sudo apt-get install redis-server

# macOS  
brew install redis

# Start Redis
redis-server
```

## 🔐 Security Configuration

### SSL/TLS Setup
For production deployment, configure SSL certificates:

```nginx
server {
    listen 443 ssl;
    server_name your-domain.com;
    
    ssl_certificate /path/to/certificate.crt;
    ssl_certificate_key /path/to/private.key;
    
    location / {
        proxy_pass http://localhost:3000;
    }
    
    location /api {
        proxy_pass http://localhost:5000;
    }
}
```

### API Rate Limiting
The system includes built-in rate limiting:
- 100 requests per 15 minutes per IP
- Configurable in backend middleware

## 📈 Scaling Configuration

### Horizontal Scaling

#### Load Balancer (Nginx)
```nginx
upstream backend {
    server backend1:5000;
    server backend2:5000;
    server backend3:5000;
}

upstream ai-services {
    server ai-service1:8000;
    server ai-service2:8000;
}

server {
    listen 80;
    
    location /api {
        proxy_pass http://backend;
    }
    
    location /ai {
        proxy_pass http://ai-services;
    }
}
```

#### Docker Swarm Scaling
```bash
# Scale backend service
docker service scale ai-question-paper_backend=3

# Scale AI services
docker service scale ai-question-paper_ai-services=2
```

#### Kubernetes Scaling
```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: backend-deployment
spec:
  replicas: 3
  selector:
    matchLabels:
      app: backend
  template:
    metadata:
      labels:
        app: backend
    spec:
      containers:
      - name: backend
        image: ai-question-paper/backend:latest
        ports:
        - containerPort: 5000
```

### Database Scaling

#### MongoDB Replica Set
```javascript
// Initialize replica set
rs.initiate({
  _id: "rs0",
  members: [
    { _id: 0, host: "mongodb1:27017" },
    { _id: 1, host: "mongodb2:27017" },
    { _id: 2, host: "mongodb3:27017" }
  ]
})
```

#### MongoDB Sharding
```javascript
// Enable sharding for database
sh.enableSharding("ai_question_paper")

// Shard collection by university
sh.shardCollection("ai_question_paper.users", {"profile.university": 1})
sh.shardCollection("ai_question_paper.questionPapers", {"createdBy": 1})
```

## 🔍 Monitoring Setup

### Application Monitoring
```yaml
# docker-compose.monitoring.yml
version: '3.8'
services:
  prometheus:
    image: prom/prometheus
    ports:
      - "9090:9090"
    volumes:
      - ./prometheus.yml:/etc/prometheus/prometheus.yml

  grafana:
    image: grafana/grafana
    ports:
      - "3001:3000"
    environment:
      - GF_SECURITY_ADMIN_PASSWORD=admin123
```

### Log Management
```yaml
# ELK Stack for centralized logging
version: '3.8'
services:
  elasticsearch:
    image: docker.elastic.co/elasticsearch/elasticsearch:7.15.0
    environment:
      - discovery.type=single-node
    ports:
      - "9200:9200"

  logstash:
    image: docker.elastic.co/logstash/logstash:7.15.0
    volumes:
      - ./logstash.conf:/usr/share/logstash/pipeline/logstash.conf

  kibana:
    image: docker.elastic.co/kibana/kibana:7.15.0
    ports:
      - "5601:5601"
    depends_on:
      - elasticsearch
```

## 🚀 Cloud Deployment

### AWS Deployment

#### Using AWS ECS
```bash
# Create ECS cluster
aws ecs create-cluster --cluster-name ai-question-paper

# Deploy services
aws ecs create-service --cluster ai-question-paper \
  --service-name backend \
  --task-definition backend-task \
  --desired-count 3
```

#### Using AWS Lambda (Serverless)
```yaml
# serverless.yml
service: ai-question-paper

provider:
  name: aws
  runtime: nodejs18.x
  region: us-east-1

functions:
  api:
    handler: dist/lambda.handler
    events:
      - http:
          path: /{proxy+}
          method: ANY
```

### Google Cloud Deployment
```yaml
# app.yaml for Google App Engine
runtime: nodejs18
env: standard

automatic_scaling:
  min_instances: 1
  max_instances: 10

env_variables:
  MONGODB_URI: "your-mongodb-uri"
  JWT_SECRET: "your-jwt-secret"
```

## 🧪 Testing

### Running Tests
```bash
# Backend tests
cd backend
npm test
npm run test:coverage

# Frontend tests  
cd frontend
npm test
npm run test:coverage

# AI Services tests
cd ai-services
pytest
pytest --cov=src
```

### Load Testing
```bash
# Install Artillery
npm install -g artillery

# Run load tests
artillery run load-test.yml
```

## 📱 Mobile App Setup (Optional)

### React Native Setup
```bash
npx react-native init AIQuestionPaperMobile
cd AIQuestionPaperMobile
npm install @react-navigation/native
npm install react-native-vector-icons
```

## 🔄 CI/CD Pipeline

### GitHub Actions
```yaml
# .github/workflows/deploy.yml
name: Deploy to Production

on:
  push:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - name: Run tests
        run: |
          npm test
          python -m pytest

  deploy:
    needs: test
    runs-on: ubuntu-latest
    steps:
      - name: Deploy to AWS
        run: |
          aws ecs update-service --cluster production \
            --service backend --force-new-deployment
```

## 🐛 Troubleshooting

### Common Issues

#### MongoDB Connection Issues
```bash
# Check MongoDB status
sudo service mongod status

# Check connection string
mongo "mongodb://localhost:27017/ai_question_paper"
```

#### Redis Connection Issues
```bash
# Check Redis status
redis-cli ping

# Should return PONG
```

#### AI API Rate Limits
- Monitor API usage in dashboards
- Implement request queuing
- Use multiple API keys for load balancing

#### Memory Issues
```bash
# Check system resources
free -h
df -h

# Check container resources
docker stats
```

## 📞 Support

### Documentation
- API Documentation: `/api-docs`
- System Architecture: `SYSTEM_ARCHITECTURE.md`
- Tech Stack Details: `TECH_STACK.md`

### Monitoring Dashboards
- Application Health: http://localhost:3001 (Grafana)
- System Metrics: http://localhost:9090 (Prometheus)
- Logs: http://localhost:5601 (Kibana)

### Performance Optimization
1. Enable Redis caching
2. Implement CDN for static assets
3. Use MongoDB indexes effectively
4. Monitor and optimize AI API usage
5. Implement request rate limiting

## 🔒 Security Checklist

- [ ] Enable HTTPS in production
- [ ] Set up proper CORS policies
- [ ] Implement rate limiting
- [ ] Use environment variables for secrets
- [ ] Enable database authentication
- [ ] Set up firewall rules
- [ ] Implement audit logging
- [ ] Regular security updates

## 📊 Performance Benchmarks

### Expected Performance
- **Question Generation**: 5-15 seconds for 10 questions
- **Document Processing**: 10-30 seconds for PDF analysis
- **User Registration**: < 1 second
- **Question Paper Export**: 3-8 seconds
- **Concurrent Users**: 100+ simultaneous users

### Optimization Tips
1. Use Redis for session management
2. Implement database connection pooling
3. Cache frequently accessed data
4. Optimize AI API calls with batching
5. Use CDN for static assets

This deployment guide provides comprehensive instructions for setting up and scaling the AI Question Paper Generation System. Follow the appropriate method based on your infrastructure requirements and technical expertise.