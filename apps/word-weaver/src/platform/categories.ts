export const ACTIVITY_GENRES: readonly string[] = [
  "Adventure",
  "Fantasy",
  "Mystery",
  "Science fiction",
  "Realistic fiction",
  "Historical fiction",
  "Drama",
  "Humor",
  "Poetry",
  "Personal narrative / memoir",
  "Fables, myths, and folktales",
  "Informative / explanatory writing",
  "Opinion / persuasive writing",
  "Biography / autobiography",
  "Other",
];
export type BrowseSort = "newest" | "engaged";
export type BrowseCursor = { score: number; date: string; id: string };
export type BrowseOptions = {
  scope: "desk" | "shelf";
  kind: "activities" | "stories";
  genre?: string;
  sort?: BrowseSort;
  classId?: string;
  cursor?: BrowseCursor | null;
};
