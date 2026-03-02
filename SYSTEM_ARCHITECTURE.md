# System Architecture - AI Question Paper Generation

## 🏗️ High-Level Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                           PRESENTATION LAYER                        │
├─────────────────────────────────────────────────────────────────────┤
│  ┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐       │
│  │  Faculty UI     │ │   Admin UI      │ │ Super Admin UI  │       │
│  │  (React.js)     │ │  (React.js)     │ │   (React.js)    │       │
│  │                 │ │                 │ │                 │       │
│  │ • Question Gen  │ │ • Approval      │ │ • Analytics     │       │
│  │ • Drag & Drop   │ │ • Review        │ │ • User Mgmt     │       │
│  │ • Live Preview  │ │ • Feedback      │ │ • Reports       │       │
│  └─────────────────┘ └─────────────────┘ └─────────────────┘       │
└─────────────────────────────────────────────────────────────────────┘
                                    │
                              ┌─────▼─────┐
                              │   CDN     │
                              │(CloudFront)│
                              └─────┬─────┘
                                    │
┌─────────────────────────────────────────────────────────────────────┐
│                           API GATEWAY LAYER                         │
├─────────────────────────────────────────────────────────────────────┤
│  ┌─────────────────────────────────────────────────────────────────┐│
│  │           Load Balancer (AWS ALB)                               ││
│  │  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐              ││
│  │  │ Rate Limit  │ │    Auth     │ │   Request   │              ││
│  │  │   Service   │ │  Middleware │ │  Validator  │              ││
│  │  └─────────────┘ └─────────────┘ └─────────────┘              ││
│  └─────────────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────────────┘
                                    │
┌─────────────────────────────────────────────────────────────────────┐
│                        MICROSERVICES LAYER                          │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│ ┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐        │
│ │  User Service   │ │ Question Paper  │ │  Auth Service   │        │
│ │  (Node.js)      │ │    Service      │ │  (Node.js)      │        │
│ │                 │ │   (Node.js)     │ │                 │        │
│ │ • Profile Mgmt  │ │ • CRUD Ops      │ │ • JWT Tokens    │        │
│ │ • Permissions   │ │ • Workflow      │ │ • OAuth         │        │
│ │ • Analytics     │ │ • Export        │ │ • Sessions      │        │
│ └─────────────────┘ └─────────────────┘ └─────────────────┘        │
│                                                                     │
│ ┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐        │
│ │ Notification    │ │   File Upload   │ │  Reporting      │        │
│ │   Service       │ │    Service      │ │   Service       │        │
│ │  (Node.js)      │ │   (Node.js)     │ │  (Node.js)      │        │
│ │                 │ │                 │ │                 │        │
│ │ • Email/SMS     │ │ • S3 Upload     │ │ • Analytics     │        │
│ │ • Real-time     │ │ • Validation    │ │ • Dashboards    │        │
│ │ • Templates     │ │ • Processing    │ │ • Exports       │        │
│ └─────────────────┘ └─────────────────┘ └─────────────────┘        │
└─────────────────────────────────────────────────────────────────────┘
                                    │
┌─────────────────────────────────────────────────────────────────────┐
│                        AI SERVICES LAYER                            │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│ ┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐        │
│ │   OCR Service   │ │  NLP Service    │ │Question Gen     │        │
│ │   (Python)      │ │   (Python)      │ │   Service       │        │
│ │                 │ │                 │ │  (Python)       │        │
│ │ • Tesseract     │ │ • spaCy         │ │ • OpenAI GPT-4  │        │
│ │ • Google Vision │ │ • Topic Extract │ │ • Claude API    │        │
│ │ • PDF Extract   │ │ • Embeddings    │ │ • Prompt Eng    │        │
│ └─────────────────┘ └─────────────────┘ └─────────────────┘        │
│                                                                     │
│ ┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐        │
│ │  Quality Check  │ │Export Service   │ │ Model Training  │        │
│ │    Service      │ │   (Python)      │ │   Service       │        │
│ │   (Python)      │ │                 │ │  (Python)       │        │
│ │                 │ │ • PDF Gen       │ │                 │        │
│ │ • Validation    │ │ • LaTeX         │ │ • Fine-tuning   │        │
│ │ • Scoring       │ │ • Templates     │ │ • Evaluation    │        │
│ └─────────────────┘ └─────────────────┘ └─────────────────┘        │
└─────────────────────────────────────────────────────────────────────┘
                                    │
┌─────────────────────────────────────────────────────────────────────┐
│                          DATA LAYER                                 │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│ ┌─────────────────────────────────────────────────────────────────┐ │
│ │                    MongoDB Cluster                              │ │
│ │  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐              │ │
│ │  │   Primary   │ │ Secondary   │ │ Secondary   │              │ │
│ │  │   Replica   │ │  Replica    │ │  Replica    │              │ │
│ │  └─────────────┘ └─────────────┘ └─────────────┘              │ │
│ │                                                               │ │
│ │  Collections: users, questionPapers, questions,               │ │
│ │               analytics, workflows, templates                 │ │
│ └─────────────────────────────────────────────────────────────────┘ │
│                                                                     │
│ ┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐        │
│ │   Redis Cache   │ │   File Storage  │ │   Search Index  │        │
│ │                 │ │     (AWS S3)    │ │ (MongoDB Atlas  │        │
│ │ • Sessions      │ │                 │ │     Search)     │        │
│ │ • Rate Limits   │ │ • Documents     │ │                 │        │
│ │ • Temp Data     │ │ • Generated PDF │ │ • Full-text     │        │
│ │ • Job Queue     │ │ • Images        │ │ • Semantic      │        │
│ └─────────────────┘ └─────────────────┘ └─────────────────┘        │
└─────────────────────────────────────────────────────────────────────┘
```

## 🔄 Data Flow Architecture

### 1. Faculty Question Generation Flow
```
Faculty UI → API Gateway → Auth Service → Question Paper Service
     ↓
File Upload Service → OCR/NLP Services → Question Gen Service
     ↓
MongoDB (Questions Collection) → Response → Faculty UI (Live Preview)
```

### 2. Admin Approval Flow
```
Admin UI → API Gateway → Question Paper Service → MongoDB
     ↓
Notification Service → Faculty (Email/Real-time) → Update Status
```

### 3. AI Processing Pipeline
```
Input (PDF/Curriculum/Prompt) → Document Processing → Feature Extraction
     ↓
Topic Analysis → Question Generation → Quality Assessment
     ↓
MongoDB Storage → Export Service → Final PDF/DOC
```

## 🚀 Scalability Architecture

### Horizontal Scaling Strategy:

#### 1. Database Scaling (MongoDB)
- **Sharding**: Partition data by university/department
- **Read Replicas**: Distribute read operations across multiple instances
- **Indexing**: Optimized compound indexes for query performance

#### 2. Application Scaling
- **Microservices**: Each service scales independently
- **Load Balancing**: Distribute traffic across multiple instances
- **Auto-scaling**: Kubernetes HPA based on CPU/Memory metrics

#### 3. AI Service Scaling
- **Queue System**: Redis-based job queue for AI processing
- **Worker Pools**: Multiple AI workers for parallel processing
- **Model Caching**: Cache frequently used models and results

#### 4. Caching Strategy
```
Level 1: Browser Cache (Static Assets)
Level 2: CDN (Global Content Delivery)
Level 3: Redis Cache (Session, API responses)
Level 4: MongoDB Query Cache
Level 5: Application Memory Cache
```

## 🔒 Security Architecture

### Multi-Layer Security Implementation:

#### 1. Network Security
- **WAF**: Web Application Firewall at CDN level
- **DDoS Protection**: CloudFlare/AWS Shield
- **VPC**: Private network for backend services
- **Security Groups**: Restricted port access

#### 2. Application Security
- **JWT**: Stateless authentication with refresh tokens
- **RBAC**: Role-based access control
- **Input Validation**: Joi/Yup validation at API level
- **Rate Limiting**: Per-user and per-IP rate limits

#### 3. Data Security
- **Encryption**: TLS 1.3 for data in transit
- **At-Rest Encryption**: MongoDB and S3 encryption
- **API Keys**: Secure storage for AI service credentials
- **Audit Logging**: Comprehensive activity tracking

## 📊 Monitoring & Observability

### Monitoring Stack:
```
Application Metrics → New Relic/DataDog → Alerts
Infrastructure → AWS CloudWatch → Auto-scaling
Logs → ELK Stack → Analysis Dashboard
User Analytics → Custom Dashboard → Business Insights
```

### Key Metrics:
- **Performance**: Response times, throughput
- **Business**: Question generation rates, approval times
- **System**: CPU, memory, disk usage
- **User**: Active users, feature usage

This architecture provides a robust, scalable foundation that can handle thousands of concurrent users while maintaining high performance and reliability.