import mongoose from 'mongoose';

// Ekka activity ekak = ekka "trial" ekak
const trialSchema = new mongoose.Schema(
  {
    activityId: String,
    type: { type: String, enum: ['ball', 'choose', 'find'] },
    arm: String,
    params: { type: Object, default: {} },
    metrics: {
      latencyMs: { type: Number, default: null }, // null = lamaya target eka baluwe na
      fixationMs: { type: Number, default: 0 },
      lookAwayCount: { type: Number, default: 0 },
      faceMissingMs: { type: Number, default: 0 },
      durationMs: { type: Number, default: 12000 },
      zoneHeatmap: { type: [Number], default: () => Array(9).fill(0) },
    },
    reward: Number,
    engagement: { type: String, enum: ['engaged', 'distracted', 'tired', 'unknown'], default: 'unknown' },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const sessionSchema = new mongoose.Schema(
  {
    child: { type: mongoose.Schema.Types.ObjectId, ref: 'Child', required: true, index: true },
    startedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    calibrated: { type: Boolean, default: false },
    startedAt: { type: Date, default: Date.now },
    endedAt: Date,
    trials: [trialSchema],
    breaks: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export default mongoose.model('Session', sessionSchema);
