import {
  announcementCategoryLabel,
  type AnnouncementCategory,
} from '../../lib/types';

// An announcement's category, as the canvas draws it on every card (#728).
// The one place a category becomes a badge.
export default function CategoryBadge({
  category,
}: {
  category: AnnouncementCategory;
}) {
  return (
    <span className="badge category-badge">
      {announcementCategoryLabel(category)}
    </span>
  );
}
