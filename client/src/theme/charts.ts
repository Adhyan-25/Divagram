/**
 * Every chart colour in one place, tuned to the green and lime theme.
 * Categorical sets were checked for colour-blind separation; the lighter colours (lime, amber) are always shown with a
 * labelled table or legend, and stacked segments are separated by white gaps.
 */
export const CHART = {
  grid: "#eef0ee",
  axisReference: "#cfd8cc",
  cursor: "rgba(31,72,66,.06)",
  /** Overview: where the income goes (bar order: essentials, family, debt, savings, discretionary) */
  incomeSplit: { essentials: "#0F8A5F", family: "#8B6FE0", debt: "#E09A2D", savings: "#3D8FD6", discretionary: "#6FBF3F" } as Record<string, string>,
  /** Investment: assumed returns 0/4/7/10%, one green hue from light to dark (an ordered scale) */
  returnRamp: ["#7CC08A", "#4FA176", "#2A8061", "#155E4B"],
  target: "#E09A2D",
  /** Investment: past data */
  past: { nifty50: "#0F8A5F", gold: "#E09A2D", fd: "#3D8FD6", prices: "#8F9691", invested: "#8F9691" },
  /** Decision Center: loans and repayment */
  principal: "#0F8A5F", interest: "#6FBF3F",
  payoff: { minimum: "#0F8A5F", avalanche: "#3D8FD6", snowball: "#E09A2D" },
  /** Spending plan: one series in the brand green */
  single: "#1F4842",
};
