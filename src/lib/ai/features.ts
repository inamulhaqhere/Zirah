// AI feature catalogue shared by settings, the admin API and the (later) provider layer.
// API keys are never stored: each provider reads its key from the environment variable named here.

export const AI_FEATURES = {
  doubt_assistant: { name: "Doubt assistant", description: "Drafts answers to student doubts for mentor review." },
  grading_assistant: { name: "Grading assistant", description: "Drafts grading feedback for mentor review." },
  quiz_generator: { name: "Quiz generator", description: "Proposes quiz questions from course material." },
  performance_analysis: { name: "Performance analysis", description: "Summarises student performance trends for staff." },
  lab_flags: { name: "Lab flags", description: "Flags lab submissions that need mentor attention." },
  plagiarism: { name: "Plagiarism", description: "Flags submissions that may not be original work." },
  learning_path: { name: "Learning path", description: "Recommends next courses based on progress." },
  reports: { name: "Reports", description: "Drafts narrative sections for administrative reports." },
} as const;

export type AiFeatureKey = keyof typeof AI_FEATURES;
export const AI_FEATURE_KEYS = Object.keys(AI_FEATURES) as AiFeatureKey[];

/** Providers the system knows how to read a key for. `none` means no provider configured. */
export const AI_PROVIDERS = ["none", "openai", "anthropic", "google", "ollama", "custom"] as const;
export type AiProviderKey = (typeof AI_PROVIDERS)[number];

/** Every AI output stays PENDING_REVIEW until a human accepts it; this cannot be weakened below the default. */
export const DEFAULT_AI_SETTINGS = {
  isEnabled: false,
  provider: "none",
  model: null,
  requiresHumanReview: true,
  config: {},
} as const;

export function apiKeyEnvVar(provider: string): string {
  return `AI_${provider.toUpperCase().replace(/[^A-Z0-9]/g, "_")}_API_KEY`;
}
