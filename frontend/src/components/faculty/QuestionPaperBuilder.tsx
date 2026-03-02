import React, { useState, useCallback, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  TextField,
  Button,
  Grid,
  Card,
  CardContent,
  CardActions,
  IconButton,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Fab,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Tooltip,
  LinearProgress,
  Alert,
  Divider,
} from '@mui/material';
import {
  DragHandle,
  Add,
  Delete,
  Edit,
  Preview,
  Save,
  Send,
  ExpandMore,
  Upload,
  SmartToy,
  Visibility,
  PictureAsPdf,
} from '@mui/icons-material';
import { DragDropContext, Droppable, Draggable, DropResult } from 'react-beautiful-dnd';
import { styled } from '@mui/material/styles';

// Types
interface Question {
  id: string;
  questionText: string;
  questionType: 'mcq' | 'short_answer' | 'long_answer' | 'numerical';
  options?: string[];
  correctAnswer?: string;
  marks: number;
  difficulty: 'easy' | 'medium' | 'hard';
  topic: string;
  order: number;
  section?: string;
}

interface QuestionPaper {
  title: string;
  subject: string;
  semester: string;
  duration: number;
  totalMarks: number;
  instructions: string[];
  questions: Question[];
}

// Styled Components
const BuilderContainer = styled(Box)(({ theme }) => ({
  minHeight: '100vh',
  backgroundColor: theme.palette.grey[50],
  padding: theme.spacing(3),
}));

const QuestionCard = styled(Card)<{ isDragging: boolean }>(({ theme, isDragging }) => ({
  marginBottom: theme.spacing(2),
  border: `2px solid ${isDragging ? theme.palette.primary.main : 'transparent'}`,
  boxShadow: isDragging ? theme.shadows[8] : theme.shadows[2],
  transition: 'all 0.3s ease',
  '&:hover': {
    boxShadow: theme.shadows[4],
  },
}));

const DropZone = styled(Paper)<{ isDraggingOver: boolean }>(({ theme, isDraggingOver }) => ({
  minHeight: '200px',
  padding: theme.spacing(2),
  border: `2px dashed ${isDraggingOver ? theme.palette.primary.main : theme.palette.grey[300]}`,
  backgroundColor: isDraggingOver ? theme.palette.primary.light + '20' : 'transparent',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  transition: 'all 0.3s ease',
}));

const PreviewPanel = styled(Paper)(({ theme }) => ({
  position: 'fixed',
  top: 0,
  right: 0,
  width: '40%',
  height: '100vh',
  overflow: 'auto',
  padding: theme.spacing(3),
  zIndex: 1000,
  borderLeft: `1px solid ${theme.palette.divider}`,
}));

const QuestionPaperBuilder: React.FC = () => {
  const [questionPaper, setQuestionPaper] = useState<QuestionPaper>({
    title: '',
    subject: '',
    semester: '1',
    duration: 180,
    totalMarks: 100,
    instructions: ['Answer all questions.', 'All questions carry equal marks.'],
    questions: [],
  });

  const [availableQuestions, setAvailableQuestions] = useState<Question[]>([]);
  const [selectedQuestions, setSelectedQuestions] = useState<Question[]>([]);
  const [showPreview, setShowPreview] = useState(false);
  const [aiGenerationDialog, setAiGenerationDialog] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationProgress, setGenerationProgress] = useState(0);

  // AI Generation states
  const [aiPrompt, setAiPrompt] = useState('');
  const [selectedTopics, setSelectedTopics] = useState<string[]>([]);
  const [difficultyDistribution, setDifficultyDistribution] = useState({
    easy: 30,
    medium: 50,
    hard: 20,
  });

  // Calculate total marks automatically
  useEffect(() => {
    const total = selectedQuestions.reduce((sum, q) => sum + q.marks, 0);
    setQuestionPaper(prev => ({ ...prev, totalMarks: total }));
  }, [selectedQuestions]);

  // Drag and Drop Handlers
  const handleDragEnd = useCallback((result: DropResult) => {
    if (!result.destination) return;

    const { source, destination, draggableId } = result;

    if (source.droppableId === destination.droppableId && source.index === destination.index) {
      return;
    }

    // Moving from question bank to selected questions
    if (source.droppableId === 'question-bank' && destination.droppableId === 'selected-questions') {
      const question = availableQuestions.find(q => q.id === draggableId);
      if (question && !selectedQuestions.find(q => q.id === question.id)) {
        const newQuestion = { ...question, order: destination.index + 1 };
        const newSelected = [...selectedQuestions];
        newSelected.splice(destination.index, 0, newQuestion);
        
        // Update order for all questions
        const reorderedQuestions = newSelected.map((q, index) => ({ ...q, order: index + 1 }));
        setSelectedQuestions(reorderedQuestions);
      }
    }

    // Reordering within selected questions
    if (source.droppableId === 'selected-questions' && destination.droppableId === 'selected-questions') {
      const newSelected = [...selectedQuestions];
      const [removed] = newSelected.splice(source.index, 1);
      newSelected.splice(destination.index, 0, removed);
      
      // Update order
      const reorderedQuestions = newSelected.map((q, index) => ({ ...q, order: index + 1 }));
      setSelectedQuestions(reorderedQuestions);
    }

    // Moving from selected back to bank (remove)
    if (source.droppableId === 'selected-questions' && destination.droppableId === 'question-bank') {
      const newSelected = [...selectedQuestions];
      newSelected.splice(source.index, 1);
      const reorderedQuestions = newSelected.map((q, index) => ({ ...q, order: index + 1 }));
      setSelectedQuestions(reorderedQuestions);
    }
  }, [availableQuestions, selectedQuestions]);

  // AI Question Generation
  const handleAIGeneration = async () => {
    setIsGenerating(true);
    setGenerationProgress(0);
    
    try {
      // Simulate AI generation process
      const intervals = [20, 40, 60, 80, 100];
      for (const progress of intervals) {
        await new Promise(resolve => setTimeout(resolve, 1000));
        setGenerationProgress(progress);
      }

      // Mock generated questions
      const generatedQuestions: Question[] = [
        {
          id: `ai-${Date.now()}-1`,
          questionText: 'Explain the concept of data structures and their importance in programming.',
          questionType: 'long_answer',
          marks: 10,
          difficulty: 'medium',
          topic: aiPrompt || 'Data Structures',
          order: 0,
        },
        {
          id: `ai-${Date.now()}-2`,
          questionText: 'What is the time complexity of binary search algorithm?',
          questionType: 'mcq',
          options: ['O(n)', 'O(log n)', 'O(n²)', 'O(1)'],
          correctAnswer: 'O(log n)',
          marks: 5,
          difficulty: 'medium',
          topic: aiPrompt || 'Algorithms',
          order: 0,
        },
        {
          id: `ai-${Date.now()}-3`,
          questionText: 'Implement a function to reverse a linked list.',
          questionType: 'long_answer',
          marks: 15,
          difficulty: 'hard',
          topic: aiPrompt || 'Linked Lists',
          order: 0,
        },
      ];

      setAvailableQuestions(prev => [...prev, ...generatedQuestions]);
      setAiGenerationDialog(false);
      setAiPrompt('');
    } catch (error) {
      console.error('AI generation failed:', error);
    } finally {
      setIsGenerating(false);
      setGenerationProgress(0);
    }
  };

  // Question Management
  const removeQuestion = (questionId: string) => {
    setSelectedQuestions(prev => 
      prev.filter(q => q.id !== questionId).map((q, index) => ({ ...q, order: index + 1 }))
    );
  };

  const editQuestionMarks = (questionId: string, marks: number) => {
    setSelectedQuestions(prev =>
      prev.map(q => q.id === questionId ? { ...q, marks } : q)
    );
  };

  return (
    <BuilderContainer>
      <Grid container spacing={3}>
        {/* Header Section */}
        <Grid item xs={12}>
          <Paper sx={{ p: 3, mb: 3 }}>
            <Typography variant="h4" gutterBottom>
              Question Paper Builder
            </Typography>
            
            <Grid container spacing={2}>
              <Grid item xs={12} md={4}>
                <TextField
                  fullWidth
                  label="Paper Title"
                  value={questionPaper.title}
                  onChange={(e) => setQuestionPaper(prev => ({ ...prev, title: e.target.value }))}
                />
              </Grid>
              <Grid item xs={12} md={3}>
                <TextField
                  fullWidth
                  label="Subject"
                  value={questionPaper.subject}
                  onChange={(e) => setQuestionPaper(prev => ({ ...prev, subject: e.target.value }))}
                />
              </Grid>
              <Grid item xs={12} md={2}>
                <FormControl fullWidth>
                  <InputLabel>Semester</InputLabel>
                  <Select
                    value={questionPaper.semester}
                    onChange={(e) => setQuestionPaper(prev => ({ ...prev, semester: e.target.value }))}
                  >
                    {[1,2,3,4,5,6,7,8].map(sem => (
                      <MenuItem key={sem} value={sem.toString()}>{sem}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} md={3}>
                <TextField
                  fullWidth
                  label="Duration (minutes)"
                  type="number"
                  value={questionPaper.duration}
                  onChange={(e) => setQuestionPaper(prev => ({ ...prev, duration: Number(e.target.value) }))}
                />
              </Grid>
            </Grid>
          </Paper>
        </Grid>

        {/* AI Generation Panel */}
        <Grid item xs={12}>
          <Paper sx={{ p: 2, mb: 2 }}>
            <Typography variant="h6" gutterBottom>
              AI Question Generation
            </Typography>
            <Grid container spacing={2} alignItems="center">
              <Grid item xs={12} md={6}>
                <TextField
                  fullWidth
                  label="Enter topic or prompt for AI generation"
                  placeholder="e.g., Generate questions on Machine Learning algorithms"
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                />
              </Grid>
              <Grid item xs={12} md={3}>
                <Button
                  variant="contained"
                  startIcon={<SmartToy />}
                  onClick={() => setAiGenerationDialog(true)}
                  disabled={!aiPrompt.trim()}
                >
                  Generate Questions
                </Button>
              </Grid>
              <Grid item xs={12} md={3}>
                <Button
                  variant="outlined"
                  startIcon={<Upload />}
                  component="label"
                >
                  Upload Document
                  <input type="file" hidden accept=".pdf,.doc,.docx" />
                </Button>
              </Grid>
            </Grid>
          </Paper>
        </Grid>

        {/* Main Builder Area */}
        <DragDropContext onDragEnd={handleDragEnd}>
          <Grid item xs={showPreview ? 7 : 12}>
            <Grid container spacing={3}>
              {/* Question Bank */}
              <Grid item xs={12} md={6}>
                <Paper sx={{ p: 2, height: '70vh', overflow: 'auto' }}>
                  <Typography variant="h6" gutterBottom>
                    Available Questions ({availableQuestions.length})
                  </Typography>
                  
                  <Droppable droppableId="question-bank">
                    {(provided, snapshot) => (
                      <Box
                        ref={provided.innerRef}
                        {...provided.droppableProps}
                      >
                        {availableQuestions.length === 0 ? (
                          <DropZone isDraggingOver={snapshot.isDraggingOver}>
                            <Box textAlign="center">
                              <SmartToy sx={{ fontSize: 48, color: 'grey.400', mb: 2 }} />
                              <Typography variant="body1" color="textSecondary">
                                Generate questions using AI or upload a document to get started
                              </Typography>
                            </Box>
                          </DropZone>
                        ) : (
                          availableQuestions.map((question, index) => (
                            <Draggable
                              key={question.id}
                              draggableId={question.id}
                              index={index}
                            >
                              {(provided, snapshot) => (
                                <QuestionCard
                                  ref={provided.innerRef}
                                  {...provided.draggableProps}
                                  isDragging={snapshot.isDragging}
                                >
                                  <CardContent>
                                    <Box display="flex" alignItems="flex-start">
                                      <Box {...provided.dragHandleProps} sx={{ mr: 2, mt: 1 }}>
                                        <DragHandle color="action" />
                                      </Box>
                                      <Box flex={1}>
                                        <Typography variant="body2" paragraph>
                                          {question.questionText}
                                        </Typography>
                                        <Box display="flex" gap={1} flexWrap="wrap">
                                          <Chip
                                            size="small"
                                            label={`${question.marks} marks`}
                                            color="primary"
                                          />
                                          <Chip
                                            size="small"
                                            label={question.difficulty}
                                            color={
                                              question.difficulty === 'easy' ? 'success' :
                                              question.difficulty === 'medium' ? 'warning' : 'error'
                                            }
                                          />
                                          <Chip
                                            size="small"
                                            label={question.questionType.replace('_', ' ')}
                                            variant="outlined"
                                          />
                                        </Box>
                                      </Box>
                                    </Box>
                                  </CardContent>
                                </QuestionCard>
                              )}
                            </Draggable>
                          ))
                        )}
                        {provided.placeholder}
                      </Box>
                    )}
                  </Droppable>
                </Paper>
              </Grid>

              {/* Selected Questions */}
              <Grid item xs={12} md={6}>
                <Paper sx={{ p: 2, height: '70vh', overflow: 'auto' }}>
                  <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                    <Typography variant="h6">
                      Selected Questions ({selectedQuestions.length})
                    </Typography>
                    <Typography variant="subtitle1" color="primary">
                      Total: {questionPaper.totalMarks} marks
                    </Typography>
                  </Box>
                  
                  <Droppable droppableId="selected-questions">
                    {(provided, snapshot) => (
                      <Box
                        ref={provided.innerRef}
                        {...provided.droppableProps}
                      >
                        {selectedQuestions.length === 0 ? (
                          <DropZone isDraggingOver={snapshot.isDraggingOver}>
                            <Typography variant="body1" color="textSecondary">
                              Drag questions here to build your question paper
                            </Typography>
                          </DropZone>
                        ) : (
                          selectedQuestions.map((question, index) => (
                            <Draggable
                              key={question.id}
                              draggableId={question.id}
                              index={index}
                            >
                              {(provided, snapshot) => (
                                <QuestionCard
                                  ref={provided.innerRef}
                                  {...provided.draggableProps}
                                  isDragging={snapshot.isDragging}
                                >
                                  <CardContent>
                                    <Box display="flex" alignItems="flex-start">
                                      <Box {...provided.dragHandleProps} sx={{ mr: 2, mt: 1 }}>
                                        <DragHandle color="action" />
                                      </Box>
                                      <Typography variant="h6" sx={{ mr: 2, mt: 1, minWidth: 30 }}>
                                        {question.order}.
                                      </Typography>
                                      <Box flex={1}>
                                        <Typography variant="body2" paragraph>
                                          {question.questionText}
                                        </Typography>
                                        <Box display="flex" gap={1} alignItems="center">
                                          <TextField
                                            size="small"
                                            type="number"
                                            label="Marks"
                                            value={question.marks}
                                            onChange={(e) => editQuestionMarks(question.id, Number(e.target.value))}
                                            sx={{ width: 80 }}
                                          />
                                          <IconButton
                                            size="small"
                                            color="error"
                                            onClick={() => removeQuestion(question.id)}
                                          >
                                            <Delete />
                                          </IconButton>
                                        </Box>
                                      </Box>
                                    </Box>
                                  </CardContent>
                                </QuestionCard>
                              )}
                            </Draggable>
                          ))
                        )}
                        {provided.placeholder}
                      </Box>
                    )}
                  </Droppable>
                </Paper>
              </Grid>
            </Grid>
          </Grid>
        </DragDropContext>

        {/* Preview Panel */}
        {showPreview && (
          <Grid item xs={5}>
            <Paper sx={{ p: 3, height: '80vh', overflow: 'auto' }}>
              <Typography variant="h6" gutterBottom>
                Live Preview
              </Typography>
              <Divider sx={{ mb: 3 }} />
              
              <Box sx={{ border: 1, borderColor: 'grey.300', p: 3, bgcolor: 'white' }}>
                <Typography variant="h5" align="center" gutterBottom>
                  {questionPaper.title || 'Question Paper Title'}
                </Typography>
                <Typography variant="subtitle1" align="center" gutterBottom>
                  Subject: {questionPaper.subject || 'Subject Name'}
                </Typography>
                <Typography variant="subtitle2" align="center" gutterBottom>
                  Time: {questionPaper.duration} minutes | Total Marks: {questionPaper.totalMarks}
                </Typography>
                
                <Box mt={3}>
                  <Typography variant="h6" gutterBottom>Instructions:</Typography>
                  {questionPaper.instructions.map((instruction, index) => (
                    <Typography key={index} variant="body2" paragraph>
                      {index + 1}. {instruction}
                    </Typography>
                  ))}
                </Box>
                
                <Box mt={3}>
                  {selectedQuestions.map((question, index) => (
                    <Box key={question.id} mb={3}>
                      <Typography variant="body1" fontWeight="medium">
                        {index + 1}. {question.questionText}
                      </Typography>
                      <Typography variant="caption" color="textSecondary">
                        [{question.marks} marks]
                      </Typography>
                      {question.options && (
                        <Box mt={1} ml={2}>
                          {question.options.map((option, optIndex) => (
                            <Typography key={optIndex} variant="body2">
                              {String.fromCharCode(97 + optIndex)}) {option}
                            </Typography>
                          ))}
                        </Box>
                      )}
                    </Box>
                  ))}
                </Box>
              </Box>
            </Paper>
          </Grid>
        )}
      </Grid>

      {/* Floating Action Buttons */}
      <Box sx={{ position: 'fixed', bottom: 24, right: 24, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Tooltip title="Toggle Preview">
          <Fab color="secondary" onClick={() => setShowPreview(!showPreview)}>
            <Visibility />
          </Fab>
        </Tooltip>
        <Tooltip title="Export PDF">
          <Fab color="primary">
            <PictureAsPdf />
          </Fab>
        </Tooltip>
        <Tooltip title="Save Draft">
          <Fab color="default">
            <Save />
          </Fab>
        </Tooltip>
        <Tooltip title="Submit for Approval">
          <Fab color="success" disabled={selectedQuestions.length === 0}>
            <Send />
          </Fab>
        </Tooltip>
      </Box>

      {/* AI Generation Dialog */}
      <Dialog open={aiGenerationDialog} onClose={() => setAiGenerationDialog(false)} maxWidth="md" fullWidth>
        <DialogTitle>AI Question Generation</DialogTitle>
        <DialogContent>
          <Grid container spacing={3} sx={{ mt: 1 }}>
            <Grid item xs={12}>
              <TextField
                fullWidth
                multiline
                rows={3}
                label="Detailed Prompt"
                placeholder="Generate 5 questions on React.js hooks with emphasis on useState and useEffect..."
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
              />
            </Grid>
            
            <Grid item xs={12}>
              <Typography variant="subtitle2" gutterBottom>
                Difficulty Distribution
              </Typography>
              <Grid container spacing={2}>
                <Grid item xs={4}>
                  <TextField
                    fullWidth
                    label="Easy (%)"
                    type="number"
                    value={difficultyDistribution.easy}
                    onChange={(e) => setDifficultyDistribution(prev => ({ 
                      ...prev, 
                      easy: Number(e.target.value) 
                    }))}
                  />
                </Grid>
                <Grid item xs={4}>
                  <TextField
                    fullWidth
                    label="Medium (%)"
                    type="number"
                    value={difficultyDistribution.medium}
                    onChange={(e) => setDifficultyDistribution(prev => ({ 
                      ...prev, 
                      medium: Number(e.target.value) 
                    }))}
                  />
                </Grid>
                <Grid item xs={4}>
                  <TextField
                    fullWidth
                    label="Hard (%)"
                    type="number"
                    value={difficultyDistribution.hard}
                    onChange={(e) => setDifficultyDistribution(prev => ({ 
                      ...prev, 
                      hard: Number(e.target.value) 
                    }))}
                  />
                </Grid>
              </Grid>
            </Grid>

            {isGenerating && (
              <Grid item xs={12}>
                <Typography variant="body2" gutterBottom>
                  Generating questions... {generationProgress}%
                </Typography>
                <LinearProgress variant="determinate" value={generationProgress} />
              </Grid>
            )}
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAiGenerationDialog(false)} disabled={isGenerating}>
            Cancel
          </Button>
          <Button 
            onClick={handleAIGeneration} 
            variant="contained" 
            disabled={!aiPrompt.trim() || isGenerating}
          >
            {isGenerating ? 'Generating...' : 'Generate Questions'}
          </Button>
        </DialogActions>
      </Dialog>
    </BuilderContainer>
  );
};

export default QuestionPaperBuilder;