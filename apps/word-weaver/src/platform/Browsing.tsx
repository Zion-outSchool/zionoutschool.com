import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Link } from "react-router-dom";
import { useInfiniteQuery } from "@tanstack/react-query";
import { ArrowRight, Feather } from "lucide-react";
import { api } from "./api";
import { useSession } from "./session";
import {
  ACTIVITY_GENRES,
  type BrowseCursor,
  type BrowseSort,
} from "./categories";
import { ActivityCard } from "./ActivityCard";
import { Busy, Empty, ErrorBox } from "./ui";

export function useBrowseFilters() {
  const [params, setParams] = useSearchParams();
  const [categories, setCategories] = useState<string[]>([]);
  const onCategories = useCallback(
    (values: string[]) =>
      setCategories((previous) => {
        const next = [...new Set([...previous, ...values])].sort();
        return next.join("\n") === previous.join("\n") ? previous : next;
      }),
    [],
  );
  const genre = params.get("category") || "";
  const sort: BrowseSort =
    params.get("sort") === "engaged" ? "engaged" : "newest";
  const change = (key: string, value: string) =>
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    });
  return {
    genre,
    sort,
    categories,
    onCategories,
    onGenre: (value: string) => change("category", value),
    onSort: (value: BrowseSort) =>
      change("sort", value === "newest" ? "" : value),
  };
}
export function BrowseFilters({
  genre,
  sort,
  onGenre,
  onSort,
  categories = [],
}: {
  categories?: string[];
  genre: string;
  sort: BrowseSort;
  onGenre: (value: string) => void;
  onSort: (value: BrowseSort) => void;
}) {
  return (
    <div className="browse-controls">
      <label>
        Category
        <select value={genre} onChange={(event) => onGenre(event.target.value)}>
          <option value="">All categories</option>
          {[
            ...new Set([
              ...ACTIVITY_GENRES,
              ...categories,
              ...(genre ? [genre] : []),
            ]),
          ].map((category) => (
            <option key={category}>{category}</option>
          ))}
        </select>
      </label>
      <label>
        Sort by
        <select
          value={sort}
          onChange={(event) => onSort(event.target.value as BrowseSort)}
        >
          <option value="newest">Newest first</option>
          <option value="engaged">Most engaged</option>
        </select>
      </label>
      <p className="muted">
        Most engaged counts writing contributions. Hidden writing is excluded;
        public results count published stories only.
      </p>
    </div>
  );
}
type Props = {
  genre: string;
  sort: BrowseSort;
  onCategories?: (values: string[]) => void;
};
export function ActivityBrowser({
  scope,
  classId,
  genre,
  sort,
  onCategories,
}: Props & { scope: "desk" | "shelf"; classId?: string }) {
  const { profile } = useSession();
  const query = useInfiniteQuery({
    queryKey: [
      scope === "desk" ? "home" : "library",
      "browse",
      "activities",
      profile?.id,
      classId,
      genre,
      sort,
    ],
    initialPageParam: null as BrowseCursor | null,
    queryFn: ({ pageParam }) =>
      api.browseActivities({
        scope,
        kind: "activities",
        classId,
        genre,
        sort,
        cursor: pageParam,
      }),
    getNextPageParam: (page) => page.next_cursor ?? undefined,
    refetchInterval: 50 * 60 * 1000,
  });
  useEffect(() => {
    if (query.data) onCategories?.(query.data.pages[0].categories);
  }, [query.data, onCategories]);
  if (query.isPending) return <Busy />;
  if (query.error && !query.data)
    return <ErrorBox error={query.error} retry={() => query.refetch()} />;
  const items = [
    ...new Map(
      query
        .data!.pages.flatMap((page) => page.items)
        .map((item) => [item.id, item]),
    ).values(),
  ];
  return (
    <>
      <div className="activity-grid">
        {items.map((activity) => (
          <ActivityCard key={activity.id} activity={activity} />
        ))}
      </div>
      {!items.length && (
        <Empty
          title={
            genre
              ? `No ${genre.toLowerCase()} activities yet`
              : "A blank page, full of possibility"
          }
        >
          {genre
            ? "Choose All categories to explore more writing."
            : "Writing activities will appear here when they’re available."}
        </Empty>
      )}
      {query.error && (
        <ErrorBox error={query.error} retry={() => query.fetchNextPage()} />
      )}
      {query.hasNextPage && (
        <button
          className="button secondary"
          disabled={query.isFetchingNextPage}
          onClick={() => query.fetchNextPage()}
        >
          {query.isFetchingNextPage ? "Loading…" : "More activities"}
        </button>
      )}
    </>
  );
}
export function StoryBrowser({ genre, sort, onCategories }: Props) {
  const query = useInfiniteQuery({
    queryKey: ["library", "browse", "stories", genre, sort],
    initialPageParam: null as BrowseCursor | null,
    queryFn: ({ pageParam }) =>
      api.browseStories({
        scope: "shelf",
        kind: "stories",
        genre,
        sort,
        cursor: pageParam,
      }),
    getNextPageParam: (page) => page.next_cursor ?? undefined,
  });
  useEffect(() => {
    if (query.data) onCategories?.(query.data.pages[0].categories);
  }, [query.data, onCategories]);
  if (query.isPending) return <Busy />;
  if (query.error && !query.data)
    return <ErrorBox error={query.error} retry={() => query.refetch()} />;
  const items = [
    ...new Map(
      query
        .data!.pages.flatMap((page) => page.items)
        .map((item) => [item.id, item]),
    ).values(),
  ];
  return (
    <>
      <div className="activity-grid">
        {items.map((story) => (
          <Link
            className="card shelf-story"
            to={`/stories/${story.id}`}
            key={story.id}
          >
            <span className="tag">{story.genre}</span>
            <Feather size={30} />
            <h3>{story.title}</h3>
            <p>
              {story.engagement_count} writing contributions ·{" "}
              {story.total_words} words
            </p>
            <span className="text-button">
              Read the story <ArrowRight size={16} />
            </span>
          </Link>
        ))}
      </div>
      {!items.length && (
        <Empty
          title={
            genre
              ? `No published ${genre.toLowerCase()} stories yet`
              : "A shelf waiting to be filled"
          }
        >
          {genre
            ? "Choose All categories to explore more stories."
            : "Stories appear here when their teachers choose to publish them."}
        </Empty>
      )}
      {query.error && (
        <ErrorBox error={query.error} retry={() => query.fetchNextPage()} />
      )}
      {query.hasNextPage && (
        <button
          className="button secondary"
          disabled={query.isFetchingNextPage}
          onClick={() => query.fetchNextPage()}
        >
          {query.isFetchingNextPage ? "Loading…" : "More stories"}
        </button>
      )}
    </>
  );
}
