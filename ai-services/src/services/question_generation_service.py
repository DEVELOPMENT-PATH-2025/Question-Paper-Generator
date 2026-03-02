"""
Question Generation Service
Handles AI-powered question generation using various LLMs like OpenAI GPT-4, Anthropic Claude, etc.
"""

import asyncio
import json
import uuid
from typing import Dict, List, Optional, Any
from datetime import datetime, timedelta
import time

import openai
import anthropic
import cohere
from transformers import pipeline
from loguru import logger

from utils.config import settings
from utils.exceptions import AIServiceException
from models.schemas import Question, QuestionGenerationRequest


class QuestionGenerationService:
    def __init__(self):
        self.openai_client = None
        self.anthropic_client = None
        self.cohere_client = None
        self.local_model = None
        self.batch_jobs = {}  # Store batch processing jobs
        self.is_initialized = False
        
    async def initialize(self):
        """Initialize AI service clients and models"""
        try:
            # Initialize OpenAI client
            if settings.OPENAI_API_KEY:
                self.openai_client = openai.AsyncOpenAI(
                    api_key=settings.OPENAI_API_KEY
                )
                logger.info("OpenAI client initialized")
            
            # Initialize Anthropic client
            if settings.ANTHROPIC_API_KEY:
                self.anthropic_client = anthropic.AsyncAnthropic(
                    api_key=settings.ANTHROPIC_API_KEY
                )
                logger.info("Anthropic client initialized")
            
            # Initialize Cohere client
            if settings.COHERE_API_KEY:
                self.cohere_client = cohere.AsyncClient(
                    api_key=settings.COHERE_API_KEY
                )
                logger.info("Cohere client initialized")
            
            # Initialize local models if needed
            if settings.USE_LOCAL_MODELS:
                await self._load_local_models()
            
            self.is_initialized = True
            logger.info("Question Generation Service initialized successfully")
            
        except Exception as e:
            logger.error(f"Failed to initialize Question Generation Service: {e}")
            raise AIServiceException(f"Service initialization failed: {e}")
    
    def is_ready(self) -> bool:
        """Check if the service is ready to process requests"""
        return self.is_initialized and (
            self.openai_client or 
            self.anthropic_client or 
            self.cohere_client or 
            self.local_model
        )
    
    async def _load_local_models(self):
        """Load local transformer models for offline generation"""
        try:
            # Load a smaller model for question generation
            self.local_model = pipeline(
                "text-generation",
                model="microsoft/DialoGPT-medium",
                tokenizer="microsoft/DialoGPT-medium"
            )
            logger.info("Local models loaded successfully")
        except Exception as e:
            logger.warning(f"Failed to load local models: {e}")
    
    async def generate_questions(
        self,
        prompt: Optional[str] = None,
        topics: Optional[List[str]] = None,
        difficulty_distribution: Optional[Dict[str, int]] = None,
        question_types: Optional[List[str]] = None,
        count: int = 10,
        subject: str = "General",
        bloom_levels: Optional[List[str]] = None,
        context: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Generate questions using AI based on various input parameters
        """
        if not self.is_ready():
            raise AIServiceException("Question generation service is not ready")
        
        request_id = str(uuid.uuid4())
        start_time = time.time()
        
        try:
            # Build the generation prompt
            generation_prompt = await self._build_generation_prompt(
                prompt=prompt,
                topics=topics,
                difficulty_distribution=difficulty_distribution,
                question_types=question_types,
                count=count,
                subject=subject,
                bloom_levels=bloom_levels,
                context=context
            )
            
            # Select the best available AI model
            model_choice = self._select_best_model()
            
            # Generate questions using selected model
            if model_choice == "openai":
                questions, metadata = await self._generate_with_openai(generation_prompt, count)
            elif model_choice == "anthropic":
                questions, metadata = await self._generate_with_anthropic(generation_prompt, count)
            elif model_choice == "cohere":
                questions, metadata = await self._generate_with_cohere(generation_prompt, count)
            else:
                questions, metadata = await self._generate_with_local_model(generation_prompt, count)
            
            # Post-process and validate questions
            processed_questions = await self._process_generated_questions(
                questions,
                difficulty_distribution,
                question_types
            )
            
            generation_time = time.time() - start_time
            
            # Calculate confidence scores for each question
            confidence_scores = await self._calculate_confidence_scores(processed_questions)
            
            return {
                "questions": processed_questions,
                "request_id": request_id,
                "generation_time": generation_time,
                "tokens_used": metadata.get("tokens_used", 0),
                "confidence_scores": confidence_scores,
                "ai_model": model_choice,
                "metadata": {
                    "prompt_length": len(generation_prompt),
                    "requested_count": count,
                    "actual_count": len(processed_questions),
                    "subject": subject,
                    "topics": topics or [],
                    "generation_timestamp": datetime.utcnow().isoformat()
                }
            }
            
        except Exception as e:
            logger.error(f"Question generation failed for request {request_id}: {e}")
            raise AIServiceException(f"Question generation failed: {e}")
    
    async def _build_generation_prompt(
        self,
        prompt: Optional[str],
        topics: Optional[List[str]],
        difficulty_distribution: Optional[Dict[str, int]],
        question_types: Optional[List[str]],
        count: int,
        subject: str,
        bloom_levels: Optional[List[str]],
        context: Optional[str]
    ) -> str:
        """Build a comprehensive prompt for AI question generation"""
        
        # Base prompt structure
        base_prompt = f"""You are an expert educator specializing in {subject}. Generate {count} high-quality academic questions based on the following requirements:

SUBJECT: {subject}

"""
        
        # Add custom prompt if provided
        if prompt:
            base_prompt += f"SPECIFIC REQUIREMENTS: {prompt}\n\n"
        
        # Add topics if provided
        if topics:
            base_prompt += f"TOPICS TO COVER: {', '.join(topics)}\n\n"
        
        # Add difficulty distribution
        if difficulty_distribution:
            total_percentage = sum(difficulty_distribution.values())
            if total_percentage == 100:
                base_prompt += "DIFFICULTY DISTRIBUTION:\n"
                for level, percentage in difficulty_distribution.items():
                    questions_for_level = int((percentage / 100) * count)
                    base_prompt += f"- {level.capitalize()}: {questions_for_level} questions ({percentage}%)\n"
                base_prompt += "\n"
        
        # Add question types
        if question_types:
            base_prompt += f"QUESTION TYPES: {', '.join(question_types)}\n\n"
        
        # Add Bloom's taxonomy levels
        if bloom_levels:
            base_prompt += f"BLOOM'S TAXONOMY LEVELS: {', '.join(bloom_levels)}\n\n"
        
        # Add context if provided
        if context:
            base_prompt += f"CURRICULUM CONTEXT:\n{context[:1500]}...\n\n"
        
        # Add formatting instructions
        base_prompt += """
FORMATTING REQUIREMENTS:
- Return the response as a valid JSON array
- Each question must include: questionText, questionType, difficulty, topic, marks, estimatedTime
- For MCQ questions, include 'options' array and 'correctAnswer'
- For numerical questions, include 'correctAnswer' and 'unit' if applicable
- Ensure questions are clear, unambiguous, and academically sound
- Vary question difficulty and cognitive levels appropriately

EXAMPLE FORMAT:
[
  {
    "questionText": "Explain the concept of...",
    "questionType": "long_answer",
    "difficulty": "medium",
    "topic": "Data Structures",
    "marks": 10,
    "estimatedTime": 15,
    "bloomLevel": "understand"
  },
  {
    "questionText": "What is the time complexity of binary search?",
    "questionType": "mcq",
    "options": ["O(1)", "O(log n)", "O(n)", "O(n²)"],
    "correctAnswer": "O(log n)",
    "difficulty": "easy",
    "topic": "Algorithms",
    "marks": 5,
    "estimatedTime": 3,
    "bloomLevel": "remember"
  }
]

Generate exactly {count} questions following this format:
"""
        
        return base_prompt
    
    def _select_best_model(self) -> str:
        """Select the best available AI model based on availability and performance"""
        # Priority order: OpenAI GPT-4 > Anthropic Claude > Cohere > Local model
        if self.openai_client and settings.OPENAI_API_KEY:
            return "openai"
        elif self.anthropic_client and settings.ANTHROPIC_API_KEY:
            return "anthropic"
        elif self.cohere_client and settings.COHERE_API_KEY:
            return "cohere"
        elif self.local_model:
            return "local"
        else:
            raise AIServiceException("No AI models available for question generation")
    
    async def _generate_with_openai(self, prompt: str, count: int) -> tuple:
        """Generate questions using OpenAI GPT-4"""
        try:
            response = await self.openai_client.chat.completions.create(
                model="gpt-4-1106-preview",  # Use latest GPT-4 model
                messages=[
                    {
                        "role": "system",
                        "content": "You are an expert educator and question paper creator. Generate high-quality academic questions in valid JSON format."
                    },
                    {
                        "role": "user",
                        "content": prompt
                    }
                ],
                max_tokens=4000,
                temperature=0.7,
                response_format={"type": "json_object"}
            )
            
            content = response.choices[0].message.content
            questions_data = json.loads(content)
            
            # Handle both direct array and object with questions array
            if isinstance(questions_data, list):
                questions = questions_data
            elif isinstance(questions_data, dict) and "questions" in questions_data:
                questions = questions_data["questions"]
            else:
                raise ValueError("Invalid response format from OpenAI")
            
            metadata = {
                "tokens_used": response.usage.total_tokens,
                "model": response.model,
                "finish_reason": response.choices[0].finish_reason
            }
            
            return questions, metadata
            
        except json.JSONDecodeError as e:
            logger.error(f"Failed to parse OpenAI response as JSON: {e}")
            raise AIServiceException("Invalid JSON response from OpenAI")
        except Exception as e:
            logger.error(f"OpenAI generation failed: {e}")
            raise AIServiceException(f"OpenAI generation failed: {e}")
    
    async def _generate_with_anthropic(self, prompt: str, count: int) -> tuple:
        """Generate questions using Anthropic Claude"""
        try:
            response = await self.anthropic_client.messages.create(
                model="claude-3-sonnet-20240229",
                max_tokens=4000,
                temperature=0.7,
                system="You are an expert educator. Generate academic questions in valid JSON format only.",
                messages=[
                    {
                        "role": "user",
                        "content": prompt
                    }
                ]
            )
            
            content = response.content[0].text
            # Extract JSON from response (Claude might include additional text)
            json_start = content.find('[')
            json_end = content.rfind(']') + 1
            
            if json_start == -1 or json_end == 0:
                raise ValueError("No valid JSON found in Claude response")
            
            json_content = content[json_start:json_end]
            questions = json.loads(json_content)
            
            metadata = {
                "tokens_used": response.usage.input_tokens + response.usage.output_tokens,
                "model": response.model,
                "stop_reason": response.stop_reason
            }
            
            return questions, metadata
            
        except json.JSONDecodeError as e:
            logger.error(f"Failed to parse Claude response as JSON: {e}")
            raise AIServiceException("Invalid JSON response from Claude")
        except Exception as e:
            logger.error(f"Claude generation failed: {e}")
            raise AIServiceException(f"Claude generation failed: {e}")
    
    async def _generate_with_cohere(self, prompt: str, count: int) -> tuple:
        """Generate questions using Cohere"""
        try:
            response = await self.cohere_client.generate(
                model="command-xlarge",
                prompt=prompt,
                max_tokens=3000,
                temperature=0.7,
                stop_sequences=["\n\n---"]
            )
            
            content = response.generations[0].text
            
            # Extract JSON from response
            json_start = content.find('[')
            json_end = content.rfind(']') + 1
            
            if json_start == -1 or json_end == 0:
                raise ValueError("No valid JSON found in Cohere response")
            
            json_content = content[json_start:json_end]
            questions = json.loads(json_content)
            
            metadata = {
                "tokens_used": response.meta.billed_units.input_tokens + response.meta.billed_units.output_tokens,
                "model": "command-xlarge",
                "finish_reason": "complete"
            }
            
            return questions, metadata
            
        except json.JSONDecodeError as e:
            logger.error(f"Failed to parse Cohere response as JSON: {e}")
            raise AIServiceException("Invalid JSON response from Cohere")
        except Exception as e:
            logger.error(f"Cohere generation failed: {e}")
            raise AIServiceException(f"Cohere generation failed: {e}")
    
    async def _generate_with_local_model(self, prompt: str, count: int) -> tuple:
        """Generate questions using local transformer model"""
        try:
            # This is a simplified implementation - in practice, you'd need
            # a more sophisticated approach for local question generation
            response = self.local_model(
                prompt,
                max_length=2000,
                num_return_sequences=1,
                temperature=0.7,
                pad_token_id=50256
            )
            
            # Parse and structure the response
            # This would need significant post-processing for local models
            generated_text = response[0]['generated_text']
            
            # For demonstration, return a mock structure
            questions = []
            for i in range(min(count, 5)):  # Limit for local generation
                questions.append({
                    "questionText": f"Sample question {i+1} generated locally based on: {prompt[:100]}...",
                    "questionType": "short_answer",
                    "difficulty": "medium",
                    "topic": "Generated Topic",
                    "marks": 5,
                    "estimatedTime": 10,
                    "bloomLevel": "understand"
                })
            
            metadata = {
                "tokens_used": len(generated_text.split()),
                "model": "local-transformer",
                "finish_reason": "complete"
            }
            
            return questions, metadata
            
        except Exception as e:
            logger.error(f"Local model generation failed: {e}")
            raise AIServiceException(f"Local model generation failed: {e}")
    
    async def _process_generated_questions(
        self,
        raw_questions: List[Dict],
        difficulty_distribution: Optional[Dict[str, int]],
        question_types: Optional[List[str]]
    ) -> List[Dict]:
        """Process and validate generated questions"""
        processed_questions = []
        
        for i, question_data in enumerate(raw_questions):
            try:
                # Ensure required fields
                processed_question = {
                    "id": str(uuid.uuid4()),
                    "questionText": question_data.get("questionText", "").strip(),
                    "questionType": question_data.get("questionType", "short_answer"),
                    "difficulty": question_data.get("difficulty", "medium"),
                    "topic": question_data.get("topic", "General"),
                    "marks": question_data.get("marks", 5),
                    "estimatedTime": question_data.get("estimatedTime", 10),
                    "bloomLevel": question_data.get("bloomLevel", "understand"),
                    "order": i + 1
                }
                
                # Add question-type specific fields
                if processed_question["questionType"] == "mcq":
                    processed_question["options"] = question_data.get("options", [])
                    processed_question["correctAnswer"] = question_data.get("correctAnswer", "")
                elif processed_question["questionType"] == "numerical":
                    processed_question["correctAnswer"] = question_data.get("correctAnswer", "")
                    processed_question["unit"] = question_data.get("unit", "")
                
                # Validate question text is not empty
                if not processed_question["questionText"]:
                    continue
                
                # Validate MCQ questions have options and correct answer
                if (processed_question["questionType"] == "mcq" and 
                    (not processed_question.get("options") or 
                     not processed_question.get("correctAnswer"))):
                    continue
                
                processed_questions.append(processed_question)
                
            except Exception as e:
                logger.warning(f"Failed to process question {i}: {e}")
                continue
        
        return processed_questions
    
    async def _calculate_confidence_scores(self, questions: List[Dict]) -> List[float]:
        """Calculate confidence scores for generated questions"""
        confidence_scores = []
        
        for question in questions:
            score = 0.8  # Base confidence score
            
            # Adjust based on question quality indicators
            if len(question["questionText"]) > 50:  # Good question length
                score += 0.1
            
            if question["questionType"] == "mcq":
                if len(question.get("options", [])) == 4:  # Standard MCQ format
                    score += 0.05
                if question.get("correctAnswer") in question.get("options", []):
                    score += 0.05
            
            if question.get("bloomLevel") in ["analyze", "evaluate", "create"]:  # Higher-order thinking
                score += 0.1
            
            # Cap at 1.0
            confidence_scores.append(min(score, 1.0))
        
        return confidence_scores
    
    async def assess_question_quality(self, questions: List[Dict], request_id: str):
        """Background task to assess question quality and store results"""
        try:
            # Implement quality assessment logic
            # This could include grammar checking, difficulty validation, etc.
            quality_scores = []
            
            for question in questions:
                # Simple quality assessment based on various factors
                quality_score = 0.8  # Base score
                
                # Check question length (not too short or too long)
                text_length = len(question["questionText"])
                if 20 <= text_length <= 500:
                    quality_score += 0.1
                
                # Check for question marks in questions
                if question["questionText"].strip().endswith('?'):
                    quality_score += 0.05
                
                # Check MCQ quality
                if question["questionType"] == "mcq":
                    options = question.get("options", [])
                    if 3 <= len(options) <= 5:
                        quality_score += 0.05
                
                quality_scores.append(min(quality_score, 1.0))
            
            # Store quality assessment results (implement database storage)
            logger.info(f"Quality assessment completed for request {request_id}")
            
        except Exception as e:
            logger.error(f"Quality assessment failed for request {request_id}: {e}")
    
    async def start_batch_generation(self, requests: List[QuestionGenerationRequest]) -> str:
        """Start batch processing of multiple question generation requests"""
        batch_id = str(uuid.uuid4())
        
        self.batch_jobs[batch_id] = {
            "id": batch_id,
            "status": "pending",
            "total_requests": len(requests),
            "completed_requests": 0,
            "failed_requests": 0,
            "results": [],
            "created_at": datetime.utcnow(),
            "estimated_completion": datetime.utcnow() + timedelta(minutes=10),
            "error_messages": []
        }
        
        return batch_id
    
    async def process_batch(self, batch_id: str, requests: List[QuestionGenerationRequest]):
        """Process batch of question generation requests"""
        try:
            batch_job = self.batch_jobs.get(batch_id)
            if not batch_job:
                return
            
            batch_job["status"] = "processing"
            
            for i, request in enumerate(requests):
                try:
                    result = await self.generate_questions(
                        prompt=request.prompt,
                        topics=request.topics,
                        difficulty_distribution=request.difficulty_distribution,
                        question_types=request.question_types,
                        count=request.count,
                        subject=request.subject,
                        bloom_levels=request.bloom_levels,
                        context=request.context
                    )
                    
                    batch_job["results"].append({
                        "request_index": i,
                        "success": True,
                        "result": result
                    })
                    batch_job["completed_requests"] += 1
                    
                except Exception as e:
                    batch_job["results"].append({
                        "request_index": i,
                        "success": False,
                        "error": str(e)
                    })
                    batch_job["failed_requests"] += 1
                    batch_job["error_messages"].append(f"Request {i}: {str(e)}")
                
                # Update progress
                progress = (batch_job["completed_requests"] + batch_job["failed_requests"]) / batch_job["total_requests"]
                batch_job["progress"] = progress
            
            batch_job["status"] = "completed"
            batch_job["completed_at"] = datetime.utcnow()
            
        except Exception as e:
            batch_job["status"] = "failed"
            batch_job["error"] = str(e)
            logger.error(f"Batch processing failed for {batch_id}: {e}")
    
    async def get_batch_status(self, batch_id: str) -> Dict[str, Any]:
        """Get status of a batch processing job"""
        batch_job = self.batch_jobs.get(batch_id)
        if not batch_job:
            raise AIServiceException(f"Batch job {batch_id} not found")
        
        return batch_job
    
    async def get_usage_analytics(self) -> Dict[str, Any]:
        """Get usage analytics for the question generation service"""
        # This would typically fetch data from a database
        return {
            "total_questions_generated": 1000,  # Mock data
            "total_requests": 150,
            "average_questions_per_request": 6.67,
            "most_popular_subjects": ["Computer Science", "Mathematics", "Physics"],
            "difficulty_distribution": {
                "easy": 30,
                "medium": 50,
                "hard": 20
            },
            "question_type_distribution": {
                "mcq": 40,
                "short_answer": 35,
                "long_answer": 25
            },
            "average_generation_time": 15.5,  # seconds
            "success_rate": 0.95
        }