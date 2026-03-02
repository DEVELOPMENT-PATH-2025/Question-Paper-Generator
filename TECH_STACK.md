# AI Question Paper Generation System - Tech Stack

## 🏗️ System Architecture Overview

### Frontend Layer (React.js + Interactive UI)
- **Framework**: React.js 18+ with TypeScript
- **State Management**: Redux Toolkit + RTK Query for API state management
- **UI Framework**: Material-UI (MUI) or Ant Design for consistent, professional components
- **Styling**: Styled-components + CSS-in-JS for dynamic theming
- **Interactive Components**:
  - **Drag & Drop**: react-beautiful-dnd for question reordering
  - **Rich Text Editor**: Draft.js or TinyMCE for question editing
  - **File Upload**: react-dropzone with progress indicators
  - **Real-time Preview**: Live PDF preview using react-pdf
  - **Data Visualization**: Recharts for admin statistics
  - **Form Handling**: React Hook Form with validation

### Backend Layer (Node.js + Express)
- **Runtime**: Node.js 18+ LTS
- **Framework**: Express.js with TypeScript
- **Architecture**: Microservices with API Gateway
- **API Documentation**: Swagger/OpenAPI 3.0
- **Authentication**: JWT with refresh tokens + OAuth 2.0
- **Rate Limiting**: Redis-based rate limiting
- **Validation**: Joi or Yup for request validation
- **File Processing**: Multer for uploads + Sharp for image processing

### Database Layer (MongoDB + Caching)
- **Primary Database**: MongoDB Atlas (Cloud) or MongoDB Community
- **ODM**: Mongoose with TypeScript support
- **Caching**: Redis for session management and frequently accessed data
- **Search**: MongoDB Atlas Search for full-text search capabilities
- **Backup**: Automated backup with point-in-time recovery

### AI/ML Layer (Python + Cloud Services)
- **Primary Language**: Python 3.9+
- **Framework**: FastAPI for ML API services
- **LLM Integration**:
  - OpenAI GPT-4 API for question generation
  - Anthropic Claude API as backup
  - Cohere API for embeddings and semantic search
- **NLP Processing**:
  - spaCy for text processing and entity recognition
  - Transformers (Hugging Face) for custom models
  - NLTK for text analysis and preprocessing
- **OCR**: 
  - Tesseract OCR for document text extraction
  - Google Vision API for complex document structures
- **Document Processing**:
  - PyPDF2/pdfplumber for PDF handling
  - python-docx for Word document processing

### Cloud Infrastructure (Scalable & Distributed)
- **Cloud Provider**: AWS (primary) with multi-region deployment
- **Containerization**: Docker + Docker Compose for development
- **Orchestration**: Kubernetes (EKS) for production scaling
- **Load Balancer**: AWS Application Load Balancer
- **CDN**: CloudFront for static asset delivery
- **Storage**: 
  - AWS S3 for file storage (documents, generated papers)
  - MongoDB Atlas for database hosting
  - Redis ElastiCache for caching

### DevOps & CI/CD
- **Version Control**: Git with GitFlow workflow
- **CI/CD**: GitHub Actions or GitLab CI
- **Monitoring**: 
  - Application: New Relic or DataDog
  - Infrastructure: AWS CloudWatch
  - Logging: ELK Stack (Elasticsearch, Logstash, Kibana)
- **Testing**:
  - Frontend: Jest + React Testing Library
  - Backend: Jest + Supertest
  - E2E: Cypress or Playwright

## 📊 Database Schema Design (MongoDB)

### Collections Structure:

#### Users Collection
```javascript
{
  _id: ObjectId,
  email: String,
  password: String (hashed),
  role: Enum['super_admin', 'admin', 'faculty'],
  profile: {
    firstName: String,
    lastName: String,
    department: String,
    university: String,
    avatar: String
  },
  permissions: Array,
  createdAt: Date,
  updatedAt: Date,
  lastLogin: Date,
  isActive: Boolean
}
```

#### Question Papers Collection
```javascript
{
  _id: ObjectId,
  title: String,
  subject: String,
  semester: String,
  duration: Number,
  totalMarks: Number,
  createdBy: ObjectId (Faculty),
  status: Enum['draft', 'submitted', 'approved', 'rejected'],
  questions: [{
    questionId: ObjectId,
    order: Number,
    marks: Number,
    difficulty: Enum['easy', 'medium', 'hard']
  }],
  metadata: {
    generationMethod: Enum['curriculum', 'previous_paper', 'prompt'],
    sourceDocument: String,
    prompt: String,
    aiModel: String
  },
  approvalHistory: [{
    reviewedBy: ObjectId,
    action: Enum['approved', 'rejected'],
    comments: String,
    timestamp: Date
  }],
  tags: Array,
  createdAt: Date,
  updatedAt: Date
}
```

#### Questions Collection
```javascript
{
  _id: ObjectId,
  questionText: String,
  questionType: Enum['mcq', 'short_answer', 'long_answer', 'numerical'],
  options: Array (for MCQ),
  correctAnswer: String,
  explanation: String,
  difficulty: Enum['easy', 'medium', 'hard'],
  subject: String,
  topic: String,
  bloomsTaxonomy: Enum['remember', 'understand', 'apply', 'analyze', 'evaluate', 'create'],
  marks: Number,
  estimatedTime: Number,
  createdBy: ObjectId,
  aiGenerated: Boolean,
  aiModel: String,
  embedding: Array (for semantic search),
  tags: Array,
  usageCount: Number,
  createdAt: Date,
  updatedAt: Date
}
```

## 🔄 API Architecture (RESTful + GraphQL)

### Core API Endpoints:

#### Authentication & Authorization
- `POST /api/auth/login` - User login
- `POST /api/auth/refresh` - Token refresh
- `POST /api/auth/logout` - User logout
- `GET /api/auth/profile` - Get user profile

#### Faculty APIs
- `POST /api/papers/generate` - AI question generation
- `POST /api/papers/upload` - Upload previous papers/curriculum
- `GET /api/papers/my-papers` - Get faculty's papers
- `PUT /api/papers/:id` - Update question paper
- `POST /api/papers/:id/submit` - Submit for approval

#### Admin APIs
- `GET /api/admin/pending-papers` - Get papers for review
- `PUT /api/admin/papers/:id/approve` - Approve paper
- `PUT /api/admin/papers/:id/reject` - Reject with feedback

#### Super Admin APIs
- `GET /api/super-admin/analytics` - System analytics
- `GET /api/super-admin/users` - User management
- `POST /api/super-admin/users` - Create new user

## 🤖 AI Integration Architecture

### Question Generation Pipeline:

#### 1. Document Processing Service (Python/FastAPI)
```python
# OCR Processing
async def extract_text_from_pdf(file_path: str) -> str:
    # Tesseract OCR integration
    
# NLP Analysis  
async def analyze_curriculum(text: str) -> Dict:
    # spaCy + transformers for topic extraction
    
# Question Generation
async def generate_questions(topics: List, difficulty: str) -> List[Dict]:
    # OpenAI GPT-4 integration
```

#### 2. Microservices Architecture:
- **Document Processing Service**: Handles OCR, file parsing
- **NLP Analysis Service**: Topic extraction, difficulty assessment
- **Question Generation Service**: LLM integration for question creation
- **Quality Assessment Service**: Validates generated questions
- **Export Service**: PDF/DOC generation

## 🎨 Interactive UI Components for Faculty

### Question Paper Builder Interface:
1. **Drag & Drop Question Bank**: 
   - Sortable question list with visual feedback
   - Real-time mark calculation
   - Question preview on hover

2. **AI Generation Panel**:
   - Upload interface with progress bars
   - Topic selection with difficulty sliders
   - Real-time generation status

3. **Question Editor**:
   - Rich text editor with LaTeX support
   - Image upload for diagrams
   - Answer key management

4. **Live Preview**:
   - Split-screen paper preview
   - Export format selection
   - Print layout optimization

## 📈 Scalability Features

### Database Scaling:
- **Horizontal Scaling**: MongoDB sharding by university/department
- **Read Replicas**: Multiple read replicas for query optimization
- **Indexing Strategy**: Compound indexes on frequently queried fields

### Application Scaling:
- **Microservices**: Independent scaling of services
- **Load Balancing**: Round-robin distribution with health checks
- **Caching Layers**: Redis for session data, MongoDB for query results
- **CDN**: Static asset optimization and global distribution

### AI Service Scaling:
- **Queue Management**: Bull/Agenda for background job processing
- **Rate Limiting**: Token bucket algorithm for API calls
- **Model Caching**: Cache frequently generated questions
- **Parallel Processing**: Multiple AI workers for concurrent requests

## 🔒 Security Implementation

### Authentication & Authorization:
- JWT with short-lived access tokens
- Refresh token rotation
- Role-based access control (RBAC)
- API key management for AI services

### Data Protection:
- Encryption at rest and in transit
- Input sanitization and validation
- OWASP security compliance
- Regular security audits

## 📊 Monitoring & Analytics

### Real-time Metrics:
- User activity tracking
- Question generation success rates
- System performance metrics
- Cost optimization for AI API usage

### Business Analytics:
- Faculty productivity metrics
- Question difficulty distribution
- Subject-wise usage patterns
- Approval workflow efficiency

This tech stack provides a robust, scalable, and maintainable foundation for the AI question paper generation system, with particular emphasis on interactive user experience and MongoDB as the primary database solution.