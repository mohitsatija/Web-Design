const mongoose = require('mongoose');

const studentSchema = new mongoose.Schema(
  {
    rollNumber: {
      type: String,
      required: [true, 'Roll number is required'],
      unique: true,
      trim: true,
      uppercase: true,
    },
    name: {
      type: String,
      required: [true, 'Student name is required'],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Invalid email format'],
    },
    department: {
      type: String,
      required: true,
      enum: ['Computer Science', 'AI & Data Science', 'Information Technology', 'Electronics', 'Business Tech'],
    },
    semester: {
      type: Number,
      required: true,
      min: 1,
      max: 8,
    },
    gpa: {
      type: Number,
      required: true,
      min: 0,
      max: 10,
    },
    attendance: {
      type: Number,
      default: 85,
      min: 0,
      max: 100,
    },
    status: {
      type: String,
      enum: ['Active', 'Honors', 'Probation', 'Graduated'],
      default: 'Active',
    },
    skills: {
      type: [String],
      default: [],
    },
  },
  { timestamps: true }
);

studentSchema.index({ name: 'text', rollNumber: 'text', department: 'text' });

module.exports = mongoose.models.Student || mongoose.model('Student', studentSchema);
