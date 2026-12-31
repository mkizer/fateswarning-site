import type { PaginateFunction } from 'astro';
import { getCollection, render } from 'astro:content';
import type { CollectionEntry } from 'astro:content';
import type { Post } from '~/types';
import { cleanSlug, getPermalink } from './permalinks';
import { getFormattedDate } from './utils';

export const reviewsPerPage = 10;

export interface ReviewIndexItem {
  title: string;
  excerpt: string;
  href: string;
  dateFormatted: string;
  dateIso: string;
  year: string;
  author: string;
  category: string;
  release: string;
}

export interface ReviewFilterOption {
  value: string;
  label: string;
  count: number;
}

// Ordered most-recent / most-specific first so live albums match before studio titles
const RELEASE_PATTERNS: Array<{ label: string; patterns: RegExp[] }> = [
  {
    label: 'Long Day Good Night (2020)',
    patterns: [/long\s*day\s*good\s*night/i, /\bldgn\b/i],
  },
  {
    label: 'Live Over Europe (2018)',
    patterns: [/live\s*over\s*europe/i],
  },
  {
    label: 'Awaken the Guardian Live (2017)',
    patterns: [/awaken\s*the\s*guardian\s*live/i],
  },
  {
    label: 'Theories of Flight (2016)',
    patterns: [/theories\s*of\s*flight/i, /\btheoriesofflight\b/i],
  },
  {
    label: 'Darkness in a Different Light (2013)',
    patterns: [/darkness\s*in\s*a\s*different\s*light/i],
  },
  {
    label: 'FWX (2004)',
    patterns: [/\bfwx\b/i],
  },
  {
    label: 'Disconnected (2000)',
    patterns: [/\bdisconnected\b/i],
  },
  {
    label: 'Still Life (1998)',
    patterns: [/still\s*life/i],
  },
  {
    label: 'A Pleasant Shade of Gray (1997)',
    patterns: [/pleasant\s*shade\s*of\s*gray/i, /\bapsog\b/i],
  },
  {
    label: 'Inside Out (1994)',
    patterns: [/inside\s*out/i],
  },
  {
    label: 'Parallels (1991)',
    patterns: [/\bparallels\b/i],
  },
  {
    label: 'Perfect Symmetry (1989)',
    patterns: [/perfect\s*symmetry/i],
  },
  {
    label: 'No Exit (1988)',
    patterns: [/no\s*exit/i],
  },
  {
    label: 'Awaken the Guardian (1986)',
    patterns: [/awaken\s*the\s*guardian/i],
  },
  {
    label: 'The Spectre Within (1985)',
    patterns: [/spectre\s*within/i],
  },
  {
    label: 'Night on Bröcken (1984)',
    patterns: [/night\s*on\s*br[oö]cken/i, /night\s*on\s*broken/i],
  },
];

export const extractReviewRelease = (title: string, tags: string[] = [], excerpt = ''): string => {
  const titleAndTags = `${title} ${tags.join(' ')}`;
  for (const { label, patterns } of RELEASE_PATTERNS) {
    if (patterns.some((rx) => rx.test(titleAndTags))) {
      return label;
    }
  }
  if (excerpt) {
    for (const { label, patterns } of RELEASE_PATTERNS) {
      if (patterns.some((rx) => rx.test(excerpt))) {
        return label;
      }
    }
  }
  return 'Other';
};

const getNormalizedReview = async (entry: CollectionEntry<'reviews'>): Promise<Post> => {
  const { id, data } = entry;
  const { Content, remarkPluginFrontmatter } = await render(entry);

  const {
    publishDate: rawPublishDate = new Date(),
    updateDate: rawUpdateDate,
    title,
    excerpt,
    image,
    tags: rawTags = [],
    category: rawCategory,
    author,
    draft = false,
    metadata = {},
  } = data;

  const slug = cleanSlug(id);
  const publishDate = new Date(rawPublishDate);
  const updateDate = rawUpdateDate ? new Date(rawUpdateDate) : undefined;

  const category = rawCategory
    ? {
        slug: cleanSlug(rawCategory),
        title: rawCategory,
      }
    : undefined;

  const tags = rawTags.map((tag: string) => ({
    slug: cleanSlug(tag),
    title: tag,
  }));

  return {
    id,
    slug,
    permalink: `reviews/${slug}`,

    publishDate,
    updateDate,

    title,
    excerpt,
    image,

    category,
    tags,
    author,

    draft,
    metadata,

    Content,
    readingTime: remarkPluginFrontmatter?.readingTime,
  };
};

let _reviews: Array<Post>;

export const fetchReviews = async (): Promise<Array<Post>> => {
  if (!_reviews) {
    const entries = await getCollection('reviews');
    const normalized = entries.map(async (entry) => await getNormalizedReview(entry));
    _reviews = (await Promise.all(normalized))
      .sort((a, b) => b.publishDate.valueOf() - a.publishDate.valueOf())
      .filter((item) => !item.draft);
  }
  return _reviews;
};

export const getReviewFilterData = async (): Promise<{
  releases: ReviewFilterOption[];
  years: ReviewFilterOption[];
  items: ReviewIndexItem[];
}> => {
  const reviews = await fetchReviews();
  const yearCounts = new Map<string, number>();
  const releaseCounts = new Map<string, number>();
  let otherCount = 0;

  const items: ReviewIndexItem[] = reviews.map((review) => {
    const year = String(review.publishDate.getUTCFullYear());
    const tagTitles = (review.tags ?? []).map((t) => t.title);
    const release = extractReviewRelease(review.title, tagTitles, review.excerpt || '');

    yearCounts.set(year, (yearCounts.get(year) ?? 0) + 1);
    if (release === 'Other') {
      otherCount += 1;
    } else {
      releaseCounts.set(release, (releaseCounts.get(release) ?? 0) + 1);
    }

    return {
      title: review.title,
      excerpt: review.excerpt || '',
      href: getPermalink(review.permalink, 'post'),
      dateFormatted: getFormattedDate(review.publishDate),
      dateIso: review.publishDate.toISOString(),
      year,
      author: review.author ? review.author.replaceAll('-', ' ') : '',
      category: review.category?.title || 'Reviews',
      release,
    };
  });

  const years: ReviewFilterOption[] = Array.from(yearCounts.entries())
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([year, count]) => ({ value: year, label: `${year} (${count})`, count }));

  // Preserve chronological release order (newest release first) based on RELEASE_PATTERNS
  const releases: ReviewFilterOption[] = RELEASE_PATTERNS.filter(({ label }) => releaseCounts.has(label)).map(
    ({ label }) => {
      const count = releaseCounts.get(label) ?? 0;
      return { value: label, label: `${label} (${count})`, count };
    }
  );

  if (otherCount > 0) {
    releases.push({ value: 'Other', label: `Other (${otherCount})`, count: otherCount });
  }

  return { releases, years, items };
};

export const getStaticPathsReviewList = async ({ paginate }: { paginate: PaginateFunction }) => {
  return paginate(await fetchReviews(), {
    pageSize: reviewsPerPage,
  });
};

export const getStaticPathsReviewPost = async () => {
  return (await fetchReviews()).map((review) => ({
    params: {
      slug: review.slug,
    },
    props: { review },
  }));
};
