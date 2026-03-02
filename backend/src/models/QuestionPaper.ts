import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IQuestionPaper extends Document {
  title: string;
  subject: string;
  semester: string;
  academicYear: string;
  duration: number; // in minutes
  totalMarks: number;
  instructions: string[];
  createdBy: Types.ObjectId;
  status: 'draft' | 'submitted' | 'under_review' | 'approved' | 'rejected' | 'published';
  questions: {
    questionId: Types.ObjectId;
    order: number;
    marks: number;
    difficulty: 'easy' | 'medium' | 'hard';
    section?: string;
  }[];
  metadata: {
    generationMethod: 'curriculum' | 'previous_paper' | 'prompt' | 'manual';
    sourceDocument?: string;
    prompt?: string;
    aiModel?: string;
    generationTime?: Date;
    tokensUsed?: number;
    confidenceScore?: number;
  };
  approvalHistory: {
    reviewedBy: Types.ObjectId;
    action: 'submitted' | 'approved' | 'rejected' | 'revision_requested';
    comments?: string;
    timestamp: Date;
    reviewTime?: number; // in minutes
  }[];
  template: {
    headerImage?: string;
    footerText?: string;
    layout: 'standard' | 'two_column' | 'sections';
    fontFamily: string;
    fontSize: number;
    margins: {
      top: number;
      bottom: number;
      left: number;
      right: number;
    };
  };
  tags: string[];
  difficulty: 'easy' | 'medium' | 'hard' | 'mixed';
  estimatedDuration: number; // calculated field in minutes
  versions: {
    version: number;
    changes: string;
    createdAt: Date;
    createdBy: Types.ObjectId;
  }[];
  isPublished: boolean;
  publishedAt?: Date;
  downloadCount: number;
  averageRating?: number;
  ratings: {
    userId: Types.ObjectId;
    rating: number;
    feedback?: string;
    createdAt: Date;
  }[];
  createdAt: Date;
  updatedAt: Date;
}

const QuestionPaperSchema: Schema = new Schema({
  title: {
    type: String,
    required: [true, 'Title is required'],
    trim: true,
    maxlength: [200, 'Title cannot exceed 200 characters'],
  },
  subject: {
    type: String,
    required: [true, 'Subject is required'],
    trim: true,
    maxlength: [100, 'Subject cannot exceed 100 characters'],
  },
  semester: {
    type: String,
    required: [true, 'Semester is required'],
    enum: ['1', '2', '3', '4', '5', '6', '7', '8', 'Summer'],
  },
  academicYear: {
    type: String,
    required: [true, 'Academic year is required'],
    match: [/^\d{4}-\d{4}$/, 'Academic year must be in format YYYY-YYYY'],
  },
  duration: {
    type: Number,
    required: [true, 'Duration is required'],
    min: [30, 'Minimum duration is 30 minutes'],
    max: [300, 'Maximum duration is 5 hours'],
  },
  totalMarks: {
    type: Number,
    required: [true, 'Total marks is required'],
    min: [1, 'Total marks must be at least 1'],
    max: [1000, 'Total marks cannot exceed 1000'],
  },
  instructions: [{
    type: String,
    trim: true,
    maxlength: [500, 'Each instruction cannot exceed 500 characters'],
  }],
  createdBy: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Creator is required'],
  },
  status: {
    type: String,
    enum: ['draft', 'submitted', 'under_review', 'approved', 'rejected', 'published'],
    default: 'draft',
  },
  questions: [{
    questionId: {
      type: Schema.Types.ObjectId,
      ref: 'Question',
      required: true,
    },
    order: {
      type: Number,
      required: true,
      min: 1,
    },
    marks: {
      type: Number,
      required: true,
      min: 0.5,
      max: 100,
    },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard'],
      required: true,
    },
    section: {
      type: String,
      trim: true,
      maxlength: [50, 'Section name cannot exceed 50 characters'],
    },
  }],
  metadata: {
    generationMethod: {
      type: String,
      enum: ['curriculum', 'previous_paper', 'prompt', 'manual'],
      required: true,
    },
    sourceDocument: {
      type: String,
      trim: true,
    },
    prompt: {
      type: String,
      trim: true,
      maxlength: [2000, 'Prompt cannot exceed 2000 characters'],
    },
    aiModel: {
      type: String,
      trim: true,
    },
    generationTime: {
      type: Date,
    },
    tokensUsed: {
      type: Number,
      min: 0,
    },
    confidenceScore: {
      type: Number,
      min: 0,
      max: 1,
    },
  },
  approvalHistory: [{
    reviewedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    action: {
      type: String,
      enum: ['submitted', 'approved', 'rejected', 'revision_requested'],
      required: true,
    },
    comments: {
      type: String,
      trim: true,
      maxlength: [1000, 'Comments cannot exceed 1000 characters'],
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
    reviewTime: {
      type: Number, // in minutes
      min: 0,
    },
  }],
  template: {
    headerImage: {
      type: String,
      trim: true,
    },
    footerText: {
      type: String,
      trim: true,
      maxlength: [200, 'Footer text cannot exceed 200 characters'],
      default: 'End of Question Paper',
    },
    layout: {
      type: String,
      enum: ['standard', 'two_column', 'sections'],
      default: 'standard',
    },
    fontFamily: {
      type: String,
      default: 'Times New Roman',
    },
    fontSize: {
      type: Number,
      default: 12,
      min: 8,
      max: 18,
    },
    margins: {
      top: {
        type: Number,
        default: 25, // in mm
        min: 10,
        max: 50,
      },
      bottom: {
        type: Number,
        default: 25,
        min: 10,
        max: 50,
      },
      left: {
        type: Number,
        default: 20,
        min: 10,
        max: 50,
      },
      right: {
        type: Number,
        default: 20,
        min: 10,
        max: 50,
      },
    },
  },
  tags: [{
    type: String,
    trim: true,
    lowercase: true,
    maxlength: [30, 'Each tag cannot exceed 30 characters'],
  }],
  difficulty: {
    type: String,
    enum: ['easy', 'medium', 'hard', 'mixed'],
    default: 'mixed',
  },
  estimatedDuration: {
    type: Number,
    default: 0, // Will be calculated
  },
  versions: [{
    version: {
      type: Number,
      required: true,
      min: 1,
    },
    changes: {
      type: String,
      required: true,
      trim: true,
      maxlength: [500, 'Changes description cannot exceed 500 characters'],
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  }],
  isPublished: {
    type: Boolean,
    default: false,
  },
  publishedAt: {
    type: Date,
    default: null,
  },
  downloadCount: {
    type: Number,
    default: 0,
    min: 0,
  },
  averageRating: {
    type: Number,
    min: 1,
    max: 5,
    default: null,
  },
  ratings: [{
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    feedback: {
      type: String,
      trim: true,
      maxlength: [500, 'Feedback cannot exceed 500 characters'],
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  }],
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true },
});

// Indexes for performance
QuestionPaperSchema.index({ createdBy: 1, status: 1 });
QuestionPaperSchema.index({ subject: 1, semester: 1 });
QuestionPaperSchema.index({ status: 1, createdAt: -1 });
QuestionPaperSchema.index({ tags: 1 });
QuestionPaperSchema.index({ difficulty: 1 });
QuestionPaperSchema.index({ isPublished: 1, publishedAt: -1 });
QuestionPaperSchema.index({ 'approvalHistory.reviewedBy': 1 });

// Virtual for current version number
QuestionPaperSchema.virtual('currentVersion').get(function(this: IQuestionPaper) {
  return this.versions.length > 0 ? Math.max(...this.versions.map(v => v.version)) : 1;
});

// Virtual for latest approval status
QuestionPaperSchema.virtual('latestApprovalStatus').get(function(this: IQuestionPaper) {
  if (this.approvalHistory.length === 0) return null;
  return this.approvalHistory[this.approvalHistory.length - 1];
});

// Virtual for question count
QuestionPaperSchema.virtual('questionCount').get(function(this: IQuestionPaper) {
  return this.questions.length;
});

// Pre-save middleware to calculate estimated duration
QuestionPaperSchema.pre<IQuestionPaper>('save', function(next) {
  if (this.questions.length > 0) {
    // Estimate 2 minutes per mark as base time
    const baseTime = this.totalMarks * 2;
    
    // Adjust based on difficulty distribution
    const difficultyMultipliers = { easy: 0.8, medium: 1.0, hard: 1.3 };
    const avgMultiplier = this.questions.reduce((sum, q) => {
      return sum + difficultyMultipliers[q.difficulty];
    }, 0) / this.questions.length;
    
    this.estimatedDuration = Math.round(baseTime * avgMultiplier);
  }
  next();
});

// Pre-save middleware to update average rating
QuestionPaperSchema.pre<IQuestionPaper>('save', function(next) {
  if (this.ratings.length > 0) {
    const sum = this.ratings.reduce((total, rating) => total + rating.rating, 0);
    this.averageRating = Number((sum / this.ratings.length).toFixed(1));
  } else {
    this.averageRating = undefined;
  }
  next();
});

// Pre-save middleware to set publishedAt when status changes to published
QuestionPaperSchema.pre<IQuestionPaper>('save', function(next) {
  if (this.isModified('isPublished') && this.isPublished && !this.publishedAt) {
    this.publishedAt = new Date();
  }
  next();
});

// Static method to get papers pending approval
QuestionPaperSchema.statics.getPendingApproval = function() {
  return this.find({ 
    status: { $in: ['submitted', 'under_review'] } 
  })
  .populate('createdBy', 'profile.firstName profile.lastName email')
  .sort({ createdAt: 1 });
};

// Static method to get published papers
QuestionPaperSchema.statics.getPublished = function(filters = {}) {
  return this.find({ 
    isPublished: true,
    status: 'approved',
    ...filters 
  })
  .populate('createdBy', 'profile.firstName profile.lastName')
  .sort({ publishedAt: -1 });
};

// Instance method to add rating
QuestionPaperSchema.methods.addRating = function(userId: Types.ObjectId, rating: number, feedback?: string) {
  // Remove existing rating from same user
  this.ratings = this.ratings.filter(r => !r.userId.equals(userId));
  
  // Add new rating
  this.ratings.push({
    userId,
    rating,
    feedback,
    createdAt: new Date(),
  });
  
  return this.save();
};

export default mongoose.model<IQuestionPaper>('QuestionPaper', QuestionPaperSchema);