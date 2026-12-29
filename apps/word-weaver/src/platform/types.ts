export type Profile = {
  id: string;
  display_name: string;
  role: "teacher" | "student";
  disabled: boolean;
};
export type Classroom = {
  id: string;
  owner_id: string;
  name: string;
  join_code: string;
  archived: boolean;
  created_at: string;
};
export type Activity = {
  version: number;
  id: string;
  owner_id: string;
  class_id: string | null;
  title: string;
  description: string;
  genre: string;
  status: "draft" | "active" | "closed";
  audience: "class" | "selected" | "public";
  min_words: number;
  max_words: number;
  deadline: string | null;
  created_at: string;
  preview_image_path?: string | null;
  preview_image_url?: string | null;
};
export type WritingActivity = Pick<
  Activity,
  | "id"
  | "title"
  | "description"
  | "genre"
  | "status"
  | "audience"
  | "class_id"
  | "min_words"
  | "max_words"
  | "deadline"
>;
export type Prompt = {
  version: number;
  id: string;
  activity_id: string;
  body: string;
  image_path: string | null;
  word_bank: string[];
};
export type Thread = {
  id: string;
  activity_id: string;
  prompt_id: string;
  title: string;
  version: number;
  segment_count: number;
  total_words: number;
  locked: boolean;
  published: boolean;
  created_at: string;
  updated_at: string;
};
export type Review = {
  segment_id: string;
  reviewed_version: number;
  decision: "reviewed" | "revise";
  feedback: string;
  rubric: Record<string, number>;
};
export type Segment = {
  id: string;
  thread_id?: string;
  sequence: number;
  content: string;
  word_count: number;
  version: number;
  hidden: boolean;
  author_id: string | null;
  author_name: string;
  is_own: boolean;
  review: Review | null;
  created_at: string;
};
export type Standard = {
  id: string;
  code: string;
  label: string;
  jurisdiction: string;
  grade: string;
};
export type Home = {
  profile: Profile;
  classes: Classroom[];
  activities: Activity[];
};
export type ActivityDetail = {
  activity: Activity;
  prompts: Prompt[];
  threads: Thread[];
  standards: Standard[];
};
export type StoryDetail = {
  can_write: boolean;
  can_moderate: boolean;
  subscribed: boolean;
  thread: Thread;
  activity: WritingActivity;
  prompt: Prompt;
  segments: Segment[];
};
export type Draft = {
  user_id: string;
  kind: "start" | "continue";
  scope_id: string;
  title: string;
  content: string;
  prompt_id: string | null;
  revision: number;
  updated_at: string;
};
export type Student = {
  id: string;
  display_name: string;
  active: boolean;
  username: string | null;
};
export type Invitation = {
  id: string;
  display_name: string;
  expires_at: string;
  claimed_at: string | null;
  revoked: boolean;
  token?: string;
};
export type ClassroomDetail = {
  classroom: Classroom;
  students: Student[];
  invitations: Invitation[];
};
export type ReviewItem = Segment & {
  evidence: string[];
  thread_id: string;
  thread_title: string;
  activity_id: string;
  activity_title: string;
  context: string | null;
  standards: Standard[];
};
export type Report = {
  id: string;
  segment_id: string;
  thread_id: string;
  reason: string;
  content: string;
  title: string;
  hidden: boolean;
};
export type StudentMetric = {
  id: string;
  display_name: string;
  active: boolean;
  contributions: number;
  words: number;
  stories_started: number;
  reviewed: number;
  revisions: number;
};
export type Metrics = {
  students: StudentMetric[];
  standards: (Standard & { evidence_count: number; students: number })[];
};
export type Feedback = {
  strengths: string[];
  improvements: string[];
  overall_feedback: string;
  safety: "clear" | "review";
  rubric: Record<string, number>;
};
export type Library = {
  activities: Pick<
    Activity,
    "id" | "title" | "description" | "genre" | "status" | "created_at"
  >[];
  stories: Pick<
    Thread,
    "id" | "title" | "total_words" | "segment_count" | "updated_at"
  >[];
};

export type BrowseActivity = Pick<
  Activity,
  | "id"
  | "title"
  | "description"
  | "genre"
  | "status"
  | "created_at"
  | "min_words"
  | "max_words"
  | "preview_image_path"
  | "preview_image_url"
> & { engagement_count?: number };
export type BrowseStory = Pick<
  Thread,
  "id" | "title" | "total_words" | "updated_at"
> & { genre: string; engagement_count: number };
export type BrowsePage<T> = {
  items: T[];
  categories: string[];
  next_cursor: import("./categories").BrowseCursor | null;
};
