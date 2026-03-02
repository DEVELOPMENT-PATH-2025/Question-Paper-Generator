import mongoose, { Document, Schema } from 'mongoose';
import bcrypt from 'bcryptjs';

export interface IUser extends Document {
  email: string;
  password: string;
  role: 'super_admin' | 'admin' | 'faculty';
  profile: {
    firstName: string;
    lastName: string;
    department?: string;
    university?: string;
    avatar?: string;
    phone?: string;
  };
  permissions: string[];
  isActive: boolean;
  isEmailVerified: boolean;
  emailVerificationToken?: string;
  resetPasswordToken?: string;
  resetPasswordExpires?: Date;
  lastLogin?: Date;
  loginAttempts: number;
  lockUntil?: Date;
  createdAt: Date;
  updatedAt: Date;
  comparePassword(password: string): Promise<boolean>;
  isLocked: boolean;
  incLoginAttempts(): Promise<this>;
  resetLoginAttempts(): Promise<this>;
}

const UserSchema: Schema = new Schema({
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please enter a valid email'],
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [8, 'Password must be at least 8 characters'],
    select: false, // Don't include password in queries by default
  },
  role: {
    type: String,
    enum: ['super_admin', 'admin', 'faculty'],
    required: [true, 'Role is required'],
    default: 'faculty',
  },
  profile: {
    firstName: {
      type: String,
      required: [true, 'First name is required'],
      trim: true,
      maxlength: [50, 'First name cannot exceed 50 characters'],
    },
    lastName: {
      type: String,
      required: [true, 'Last name is required'],
      trim: true,
      maxlength: [50, 'Last name cannot exceed 50 characters'],
    },
    department: {
      type: String,
      trim: true,
      maxlength: [100, 'Department name cannot exceed 100 characters'],
    },
    university: {
      type: String,
      trim: true,
      maxlength: [100, 'University name cannot exceed 100 characters'],
    },
    avatar: {
      type: String,
      default: null,
    },
    phone: {
      type: String,
      match: [/^\+?[\d\s-()]+$/, 'Please enter a valid phone number'],
    },
  },
  permissions: [{
    type: String,
    enum: [
      'create_question_paper',
      'edit_question_paper',
      'delete_question_paper',
      'approve_question_paper',
      'reject_question_paper',
      'view_all_papers',
      'manage_users',
      'view_analytics',
      'system_settings',
    ],
  }],
  isActive: {
    type: Boolean,
    default: true,
  },
  isEmailVerified: {
    type: Boolean,
    default: false,
  },
  emailVerificationToken: {
    type: String,
    select: false,
  },
  resetPasswordToken: {
    type: String,
    select: false,
  },
  resetPasswordExpires: {
    type: Date,
    select: false,
  },
  lastLogin: {
    type: Date,
    default: null,
  },
  loginAttempts: {
    type: Number,
    default: 0,
  },
  lockUntil: {
    type: Date,
    select: false,
  },
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true },
});

// Indexes for performance
UserSchema.index({ email: 1 });
UserSchema.index({ role: 1 });
UserSchema.index({ 'profile.department': 1 });
UserSchema.index({ 'profile.university': 1 });
UserSchema.index({ isActive: 1 });
UserSchema.index({ createdAt: -1 });

// Virtual for full name
UserSchema.virtual('profile.fullName').get(function(this: IUser) {
  return `${this.profile.firstName} ${this.profile.lastName}`;
});

// Virtual for checking if account is locked
UserSchema.virtual('isLocked').get(function(this: IUser) {
  return !!(this.lockUntil && this.lockUntil > new Date());
});

// Constants for account locking
const MAX_LOGIN_ATTEMPTS = 5;
const LOCK_TIME = 2 * 60 * 60 * 1000; // 2 hours

// Pre-save middleware to hash password
UserSchema.pre<IUser>('save', async function(next) {
  // Only hash password if it's been modified or is new
  if (!this.isModified('password')) return next();

  try {
    // Hash password with cost of 12
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error as Error);
  }
});

// Pre-save middleware to set default permissions based on role
UserSchema.pre<IUser>('save', function(next) {
  if (this.isNew || this.isModified('role')) {
    switch (this.role) {
      case 'super_admin':
        this.permissions = [
          'create_question_paper',
          'edit_question_paper',
          'delete_question_paper',
          'approve_question_paper',
          'reject_question_paper',
          'view_all_papers',
          'manage_users',
          'view_analytics',
          'system_settings',
        ];
        break;
      case 'admin':
        this.permissions = [
          'approve_question_paper',
          'reject_question_paper',
          'view_all_papers',
          'view_analytics',
        ];
        break;
      case 'faculty':
        this.permissions = [
          'create_question_paper',
          'edit_question_paper',
        ];
        break;
    }
  }
  next();
});

// Instance method to compare passwords
UserSchema.methods.comparePassword = async function(candidatePassword: string): Promise<boolean> {
  return bcrypt.compare(candidatePassword, this.password);
};

// Instance method to increment login attempts
UserSchema.methods.incLoginAttempts = function(): Promise<IUser> {
  // If we have a previous lock that has expired, restart at 1
  if (this.lockUntil && this.lockUntil < Date.now()) {
    return this.updateOne({
      $unset: { lockUntil: 1 },
      $set: { loginAttempts: 1 },
    }).exec();
  }

  const updates: any = { $inc: { loginAttempts: 1 } };

  // Lock account after MAX_LOGIN_ATTEMPTS
  if (this.loginAttempts + 1 >= MAX_LOGIN_ATTEMPTS && !this.isLocked) {
    updates.$set = { lockUntil: Date.now() + LOCK_TIME };
  }

  return this.updateOne(updates).exec();
};

// Instance method to reset login attempts
UserSchema.methods.resetLoginAttempts = function(): Promise<IUser> {
  return this.updateOne({
    $unset: { loginAttempts: 1, lockUntil: 1 },
  }).exec();
};

// Static method to find user by email and include password
UserSchema.statics.findByCredentials = function(email: string) {
  return this.findOne({ email }).select('+password +loginAttempts +lockUntil');
};

// Pre-find middleware to exclude inactive users by default
UserSchema.pre(/^find/, function(this: mongoose.Query<any, any>) {
  // Don't apply filter if explicitly looking for inactive users
  if (!this.getQuery().isActive) {
    this.find({ isActive: { $ne: false } });
  }
});

export default mongoose.model<IUser>('User', UserSchema);