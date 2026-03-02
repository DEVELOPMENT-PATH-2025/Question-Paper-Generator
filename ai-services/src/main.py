"""
AI Services Main Application
Handles OCR processing, NLP analysis, and question generation using various AI models.
"""

import os
import logging
from contextlib import asynccontextmanager
from typing import List

from fastapi import FastAPI, HTTPException, UploadFile, File, Form, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.openapi.utils import get_openapi
from pydantic import BaseModel, Field
from loguru import logger
import uvicorn

# Import services
from services.ocr_service import OCRService
from services.nlp_service import NLPService
from services.question_generation_service import QuestionGenerationService
from services.document_processing_service import DocumentProcessingService
from services.export_service import ExportService
from models.schemas import (
    QuestionGenerationRequest,
    QuestionGenerationResponse,
    DocumentProcessingRequest,
    DocumentProcessingResponse,
    OCRRequest,
    OCRResponse,
    NLPAnalysisRequest,
    NLPAnalysisResponse,
    QuestionPaperExportRequest,
    QuestionPaperExportResponse,
)
from utils.config import settings
from utils.database import init_db, close_db
from utils.exceptions import AIServiceException


# Initialize services
ocr_service = OCRService()
nlp_service = NLPService()
question_service = QuestionGenerationService()
document_service = DocumentProcessingService()
export_service = ExportService()


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan management"""
    # Startup
    logger.info("Starting AI Services...")
    await init_db()
    
    # Load AI models
    await nlp_service.initialize()
    await question_service.initialize()
    
    logger.info("AI Services started successfully")
    
    yield
    
    # Shutdown
    logger.info("Shutting down AI Services...")
    await close_db()
    logger.info("AI Services shut down complete")


# Create FastAPI app
app = FastAPI(
    title="AI Question Paper Generation Services",
    description="Microservice for AI-powered question paper generation, OCR processing, and NLP analysis",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Custom OpenAPI schema
def custom_openapi():
    if app.openapi_schema:
        return app.openapi_schema
    
    openapi_schema = get_openapi(
        title="AI Services API",
        version="1.0.0",
        description="AI-powered question paper generation services",
        routes=app.routes,
    )
    
    # Add authentication security scheme
    openapi_schema["components"]["securitySchemes"] = {
        "BearerAuth": {
            "type": "http",
            "scheme": "bearer",
            "bearerFormat": "JWT",
        }
    }
    
    app.openapi_schema = openapi_schema
    return app.openapi_schema


app.openapi = custom_openapi


# Health check endpoint
@app.get("/health", tags=["Health"])
async def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "message": "AI Services are running",
        "version": "1.0.0",
        "services": {
            "ocr": ocr_service.is_ready(),
            "nlp": nlp_service.is_ready(),
            "question_generation": question_service.is_ready(),
            "document_processing": document_service.is_ready(),
            "export": export_service.is_ready(),
        }
    }


# OCR Endpoints
@app.post("/api/ocr/extract-text", response_model=OCRResponse, tags=["OCR"])
async def extract_text_from_document(
    file: UploadFile = File(..., description="Document file (PDF, DOC, DOCX, or image)"),
    language: str = Form("eng", description="OCR language code"),
    confidence_threshold: float = Form(0.6, description="Minimum confidence threshold")
):
    """
    Extract text from uploaded documents using OCR
    """
    try:
        # Validate file type
        allowed_types = ['application/pdf', 'application/msword', 
                        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                        'image/jpeg', 'image/png', 'image/tiff']
        
        if file.content_type not in allowed_types:
            raise HTTPException(
                status_code=400, 
                detail=f"Unsupported file type: {file.content_type}"
            )
        
        # Read file content
        file_content = await file.read()
        
        # Process with OCR
        result = await ocr_service.extract_text(
            file_content=file_content,
            file_type=file.content_type,
            filename=file.filename,
            language=language,
            confidence_threshold=confidence_threshold
        )
        
        return OCRResponse(
            text=result["text"],
            confidence=result["confidence"],
            pages=result.get("pages", 1),
            processing_time=result["processing_time"],
            metadata={
                "filename": file.filename,
                "file_type": file.content_type,
                "language": language
            }
        )
        
    except AIServiceException as e:
        logger.error(f"OCR processing failed: {e}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Unexpected OCR error: {e}")
        raise HTTPException(status_code=500, detail="OCR processing failed")


# NLP Analysis Endpoints
@app.post("/api/nlp/analyze-curriculum", response_model=NLPAnalysisResponse, tags=["NLP"])
async def analyze_curriculum_document(request: NLPAnalysisRequest):
    """
    Analyze curriculum text to extract topics, learning objectives, and difficulty levels
    """
    try:
        result = await nlp_service.analyze_curriculum(
            text=request.text,
            subject=request.subject,
            level=request.level
        )
        
        return NLPAnalysisResponse(
            topics=result["topics"],
            learning_objectives=result["learning_objectives"],
            difficulty_distribution=result["difficulty_distribution"],
            key_concepts=result["key_concepts"],
            suggested_question_types=result["suggested_question_types"],
            processing_time=result["processing_time"],
            confidence_score=result["confidence_score"]
        )
        
    except AIServiceException as e:
        logger.error(f"NLP analysis failed: {e}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Unexpected NLP error: {e}")
        raise HTTPException(status_code=500, detail="NLP analysis failed")


@app.post("/api/nlp/extract-questions", response_model=List[dict], tags=["NLP"])
async def extract_questions_from_text(
    text: str = Form(..., description="Text containing questions"),
    question_types: List[str] = Form(["mcq", "short_answer", "long_answer"], description="Types of questions to extract")
):
    """
    Extract and classify questions from uploaded previous question papers
    """
    try:
        result = await nlp_service.extract_questions(
            text=text,
            question_types=question_types
        )
        
        return result["questions"]
        
    except AIServiceException as e:
        logger.error(f"Question extraction failed: {e}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Unexpected question extraction error: {e}")
        raise HTTPException(status_code=500, detail="Question extraction failed")


# Question Generation Endpoints
@app.post("/api/questions/generate", response_model=QuestionGenerationResponse, tags=["Question Generation"])
async def generate_questions(request: QuestionGenerationRequest, background_tasks: BackgroundTasks):
    """
    Generate questions using AI based on curriculum, topics, or custom prompts
    """
    try:
        # Start generation process
        result = await question_service.generate_questions(
            prompt=request.prompt,
            topics=request.topics,
            difficulty_distribution=request.difficulty_distribution,
            question_types=request.question_types,
            count=request.count,
            subject=request.subject,
            bloom_levels=request.bloom_levels,
            context=request.context
        )
        
        # Add background task for quality assessment
        background_tasks.add_task(
            question_service.assess_question_quality,
            questions=result["questions"],
            request_id=result["request_id"]
        )
        
        return QuestionGenerationResponse(
            questions=result["questions"],
            request_id=result["request_id"],
            generation_time=result["generation_time"],
            tokens_used=result["tokens_used"],
            confidence_scores=result["confidence_scores"],
            ai_model=result["ai_model"],
            metadata=result["metadata"]
        )
        
    except AIServiceException as e:
        logger.error(f"Question generation failed: {e}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Unexpected question generation error: {e}")
        raise HTTPException(status_code=500, detail="Question generation failed")


@app.post("/api/questions/generate-from-curriculum", response_model=QuestionGenerationResponse, tags=["Question Generation"])
async def generate_questions_from_curriculum(
    file: UploadFile = File(..., description="Curriculum document"),
    count: int = Form(10, description="Number of questions to generate"),
    difficulty_easy: int = Form(30, description="Percentage of easy questions"),
    difficulty_medium: int = Form(50, description="Percentage of medium questions"),
    difficulty_hard: int = Form(20, description="Percentage of hard questions"),
    subject: str = Form(..., description="Subject name"),
    question_types: List[str] = Form(["mcq", "short_answer", "long_answer"], description="Question types to generate")
):
    """
    Generate questions directly from uploaded curriculum document
    """
    try:
        # First extract text using OCR
        file_content = await file.read()
        ocr_result = await ocr_service.extract_text(
            file_content=file_content,
            file_type=file.content_type,
            filename=file.filename
        )
        
        # Analyze curriculum with NLP
        nlp_result = await nlp_service.analyze_curriculum(
            text=ocr_result["text"],
            subject=subject,
            level="undergraduate"  # Default level
        )
        
        # Generate questions based on analysis
        generation_result = await question_service.generate_questions(
            topics=nlp_result["topics"],
            difficulty_distribution={
                "easy": difficulty_easy,
                "medium": difficulty_medium,
                "hard": difficulty_hard
            },
            question_types=question_types,
            count=count,
            subject=subject,
            context=ocr_result["text"][:2000]  # First 2000 chars as context
        )
        
        return QuestionGenerationResponse(
            questions=generation_result["questions"],
            request_id=generation_result["request_id"],
            generation_time=generation_result["generation_time"],
            tokens_used=generation_result["tokens_used"],
            confidence_scores=generation_result["confidence_scores"],
            ai_model=generation_result["ai_model"],
            metadata={
                **generation_result["metadata"],
                "source_document": file.filename,
                "curriculum_analysis": {
                    "topics_found": len(nlp_result["topics"]),
                    "confidence": nlp_result["confidence_score"]
                }
            }
        )
        
    except AIServiceException as e:
        logger.error(f"Curriculum-based generation failed: {e}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Unexpected curriculum generation error: {e}")
        raise HTTPException(status_code=500, detail="Curriculum-based generation failed")


# Document Processing Endpoints
@app.post("/api/documents/process", response_model=DocumentProcessingResponse, tags=["Document Processing"])
async def process_document(
    file: UploadFile = File(..., description="Document to process"),
    processing_type: str = Form("full", description="Processing type: 'ocr_only', 'nlp_only', or 'full'"),
    extract_questions: bool = Form(True, description="Whether to extract existing questions")
):
    """
    Comprehensive document processing combining OCR and NLP analysis
    """
    try:
        result = await document_service.process_document(
            file_content=await file.read(),
            file_type=file.content_type,
            filename=file.filename,
            processing_type=processing_type,
            extract_questions=extract_questions
        )
        
        return DocumentProcessingResponse(**result)
        
    except AIServiceException as e:
        logger.error(f"Document processing failed: {e}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Unexpected document processing error: {e}")
        raise HTTPException(status_code=500, detail="Document processing failed")


# Export Endpoints
@app.post("/api/export/question-paper", response_model=QuestionPaperExportResponse, tags=["Export"])
async def export_question_paper(request: QuestionPaperExportRequest):
    """
    Export question paper to PDF or DOC format with custom formatting
    """
    try:
        result = await export_service.export_question_paper(
            title=request.title,
            questions=request.questions,
            metadata=request.metadata,
            template=request.template,
            format=request.format,
            include_answer_key=request.include_answer_key
        )
        
        return QuestionPaperExportResponse(
            file_url=result["file_url"],
            filename=result["filename"],
            format=result["format"],
            file_size=result["file_size"],
            download_url=result["download_url"],
            expires_at=result["expires_at"]
        )
        
    except AIServiceException as e:
        logger.error(f"Export failed: {e}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Unexpected export error: {e}")
        raise HTTPException(status_code=500, detail="Export failed")


# Batch Processing Endpoints
@app.post("/api/batch/generate-questions", tags=["Batch Processing"])
async def batch_generate_questions(
    requests: List[QuestionGenerationRequest],
    background_tasks: BackgroundTasks
):
    """
    Process multiple question generation requests in batch
    """
    try:
        batch_id = await question_service.start_batch_generation(requests)
        
        # Add background task for batch processing
        background_tasks.add_task(
            question_service.process_batch,
            batch_id=batch_id,
            requests=requests
        )
        
        return {
            "batch_id": batch_id,
            "status": "started",
            "message": f"Batch processing started for {len(requests)} requests",
            "estimated_completion": "5-10 minutes"
        }
        
    except Exception as e:
        logger.error(f"Batch processing failed: {e}")
        raise HTTPException(status_code=500, detail="Batch processing failed")


@app.get("/api/batch/status/{batch_id}", tags=["Batch Processing"])
async def get_batch_status(batch_id: str):
    """
    Get status of batch processing job
    """
    try:
        status = await question_service.get_batch_status(batch_id)
        return status
        
    except AIServiceException as e:
        logger.error(f"Batch status check failed: {e}")
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"Unexpected batch status error: {e}")
        raise HTTPException(status_code=500, detail="Batch status check failed")


# Analytics Endpoints
@app.get("/api/analytics/usage", tags=["Analytics"])
async def get_usage_analytics():
    """
    Get AI service usage analytics
    """
    try:
        analytics = await question_service.get_usage_analytics()
        return analytics
        
    except Exception as e:
        logger.error(f"Analytics retrieval failed: {e}")
        raise HTTPException(status_code=500, detail="Analytics retrieval failed")


# Error handlers
@app.exception_handler(AIServiceException)
async def ai_service_exception_handler(request, exc: AIServiceException):
    return JSONResponse(
        status_code=400,
        content={"detail": str(exc), "type": "ai_service_error"}
    )


@app.exception_handler(HTTPException)
async def http_exception_handler(request, exc: HTTPException):
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.detail, "type": "http_error"}
    )


if __name__ == "__main__":
    # Configure logging
    logging.basicConfig(level=logging.INFO)
    logger.add(
        "logs/ai_services.log",
        rotation="500 MB",
        retention="10 days",
        level="INFO"
    )
    
    # Run the application
    uvicorn.run(
        "main:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=settings.DEBUG,
        workers=1 if settings.DEBUG else 4,
        log_level="info"
    )