const mongoose = require('mongoose');

const inquirySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, trim: true, default: '' },
    topic: {
      type: String,
      enum: ['Admissions', 'Startup Demo', 'API & Enterprise', 'Support'],
      default: 'Admissions',
    },
    message: { type: String, required: true, trim: true, maxlength: 2000 },
  },
  { timestamps: true }
);

module.exports = mongoose.models.Inquiry || mongoose.model('Inquiry', inquirySchema);
