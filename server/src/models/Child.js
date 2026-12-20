import mongoose from 'mongoose';

// Lamayage "Visual Profile" eka — activities okkoma me anuwa render wenawa
const childSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    ageYears: { type: Number, min: 0, max: 18 },
    cviPhase: { type: Number, enum: [1, 2, 3], default: 1 },
    preferredColor: { type: String, enum: ['red', 'yellow', 'green', 'blue', 'pink', 'orange'], default: 'red' },
    preferredField: { type: String, enum: ['left', 'center', 'right'], default: 'center' },
    language: { type: String, enum: ['si', 'ta', 'en'], default: 'si' },
    familiarImageUrl: { type: String, default: '' }, // amma ge photo / kamathi sellam baduwa
    notes: { type: String, default: '' },
    therapist: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    parentEmails: [{ type: String, lowercase: true, trim: true }],
  },
  { timestamps: true }
);

export default mongoose.model('Child', childSchema);
