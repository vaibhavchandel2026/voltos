export type ReplyProfile = {
  id: string;
  type: "beginner" | "intermediate" | "expert";
  style: "short" | "balanced" | "detailed";
};

export const DEFAULT_PROFILE: ReplyProfile = {
  id: "default",
  type: "intermediate",
  style: "balanced"
};