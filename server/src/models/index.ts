import mongoose, { Schema } from "mongoose";

const num = { type: Number, default: 0 };
const keyedNums = (keys: string[]) => Object.fromEntries(keys.map((k) => [k, num]));
const ESS = ["housing", "utilities", "groceries", "transport", "insurance", "healthcare", "education", "other"];
const DISC = ["eatingOut", "entertainment", "clothing", "personalCare", "shopping", "hobbies", "other"];

const debt = new Schema({ id: String, name: String, kind: String, balance: num, annualRatePct: num, emi: num }, { _id: false });
const goal = new Schema({ id: String, name: String, category: String, targetAmount: num, currentAmount: num, deadline: String, priority: String, monthlyContribution: Number, inflationPct: Number, expectedReturnPct: Number, deadlineFlexible: Boolean }, { _id: false });
const upcoming = new Schema({ id: String, name: String, amount: num, dueDate: String }, { _id: false });

export const profileSchema = new Schema({
  name: { type: String, required: true }, currentCity: String,
  income: { takeHome: num, additional: num, variableAvg: num },
  incomeStability: { type: String, enum: ["stable", "moderate", "variable"], default: "stable" },
  dependants: num, essentials: keyedNums(ESS), familySupport: num, debts: [debt],
  discretionaryCurrent: keyedNums(DISC), savings: { liquid: num, emergencyFund: num, investments: num },
  monthlySavingsTarget: num, upcomingExpenses: [upcoming], goals: [goal],
  riskTolerance: { type: String, enum: ["low", "medium", "high"], default: "medium" },
  spendingPlan: { weights: keyedNums(DISC), fixedTargets: { type: Schema.Types.Mixed, default: {} }, history: { type: Schema.Types.Mixed }, historyInfluence: num },
  planningConfig: { type: Schema.Types.Mixed }, plannedMove: { type: Schema.Types.Mixed },
}, { timestamps: true, minimize: false });

/** Locations are reference data seeded from JSON. Nested ranges are stored as-is. */
export const locationSchema = new Schema({ id: { type: String, unique: true, index: true }, city: { type: String, index: true }, name: String }, { strict: false });

export const ProfileModel = mongoose.models.Profile ?? mongoose.model("Profile", profileSchema);
export const LocationModel = mongoose.models.Location ?? mongoose.model("Location", locationSchema);
