import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, BookOpen } from "lucide-react";
import type { BrowseActivity } from "./types";
export function ActivityCard({ activity }: { activity: BrowseActivity }) {
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const image = activity.preview_image_url;
  const showImage = !!image && image !== failedImage;
  return (
    <Link className="activity-card card" to={`/activities/${activity.id}`}>
      <div className="card-top">
        <span className="tag">{activity.genre}</span>
        <span className={`status ${activity.status}`}>{activity.status}</span>
      </div>
      <div
        className={`activity-illustration${showImage ? " has-image" : ""}`}
        aria-hidden={showImage ? undefined : true}
      >
        {showImage ? (
          <img
            src={image}
            alt={`Writing prompt illustration for ${activity.title}`}
            loading="lazy"
            decoding="async"
            onError={() => setFailedImage(image)}
          />
        ) : (
          <>
            <BookOpen size={42} />
            <i />
            <i />
          </>
        )}
      </div>
      <h3>{activity.title}</h3>
      <p>
        {activity.description ||
          "A new world is waiting for your classroom’s imagination."}
      </p>
      {activity.engagement_count !== undefined && (
        <p className="engagement-count">
          {activity.engagement_count} writing contributions
        </p>
      )}
      <div className="card-bottom">
        <span>
          {activity.min_words}–{activity.max_words} words per turn
        </span>
        <ArrowUpRight size={20} />
      </div>
    </Link>
  );
}
