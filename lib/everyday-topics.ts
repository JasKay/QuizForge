export const everydayTopics = [
  { subject: "Film & Television", label: "Movies & TV", icon: "film", tone: "peach" },
  { subject: "Music", label: "Music", icon: "music", tone: "lilac" },
  { subject: "Sports", label: "Sports", icon: "sports", tone: "lime" },
  { subject: "Games & Computing", label: "Gaming", icon: "gaming", tone: "blue" },
  { subject: "Animals & Nature", label: "Animals", icon: "animals", tone: "mint" },
  { subject: "Geography", label: "World", icon: "world", tone: "pink" },
  { subject: "Science", label: "Science", icon: "science", tone: "blue" },
  { subject: "History", label: "History", icon: "history", tone: "peach" },
  { subject: "General Knowledge", label: "General Knowledge", icon: "general", tone: "lilac" },
] as const;
export function everydayRound(subject: string, from: "home" | "play" | "badges") {
  return "/practice?mode=category&from=" + from + "&subject=" + encodeURIComponent(subject);
}
