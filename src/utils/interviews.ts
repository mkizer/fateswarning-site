import type { PaginateFunction } from 'astro';
import { getCollection, render } from 'astro:content';
import type { CollectionEntry } from 'astro:content';
import type { Post } from '~/types';
import { cleanSlug, getPermalink } from './permalinks';
import { getFormattedDate } from './utils';

export const interviewsPerPage = 10;

export interface InterviewIndexItem {
  title: string;
  excerpt: string;
  href: string;
  dateFormatted: string;
  dateIso: string;
  year: string;
  author: string;
  category: string;
  members: string[];
}

export interface InterviewFilterOption {
  value: string;
  label: string;
  count: number;
}

const BAND_MEMBER_PATTERNS: Array<{ name: string; titlePatterns: RegExp[]; fallbackPatterns: RegExp[] }> = [
  {
    name: 'Ray Alder',
    titlePatterns: [/\bray\s+alder\b/i, /\balder\b/i, /\bjim\s+and\s+ray\b/i, /\bray\s+and\s+jim\b/i],
    fallbackPatterns: [/\bray\s+alder\b/i],
  },
  {
    name: 'Jim Matheos',
    titlePatterns: [/\bjim\s+matheos\b/i, /\bmatheos\b/i, /\bjim\s+and\s+ray\b/i, /\bray\s+and\s+jim\b/i],
    fallbackPatterns: [/\bjim\s+matheos\b/i],
  },
  {
    name: 'Joey Vera',
    titlePatterns: [/\bjoey\s+vera\b/i, /\bvera\b/i],
    fallbackPatterns: [/\bjoey\s+vera\b/i],
  },
  {
    name: 'Bobby Jarzombek',
    titlePatterns: [/\bbobby\s+jarzombek\b/i, /\bjarzombek\b/i],
    fallbackPatterns: [/\bbobby\s+jarzombek\b/i],
  },
  {
    name: 'Mark Zonder',
    titlePatterns: [/\bmark\s+zonder\b/i, /\bzonder\b/i],
    fallbackPatterns: [/\bmark\s+zonder\b/i],
  },
  {
    name: 'Frank Aresti',
    titlePatterns: [/\bfrank\s+aresti\b/i, /\baresti\b/i],
    fallbackPatterns: [/\bfrank\s+aresti\b/i],
  },
  {
    name: 'John Arch',
    titlePatterns: [/\bjohn\s+arch\b/i, /\barch\s*\/\s*matheos\b/i],
    fallbackPatterns: [/\bjohn\s+arch\b/i],
  },
  {
    name: 'Mike Abdow',
    titlePatterns: [/\bmike\s+abdow\b/i, /\bmichael\s+abdow\b/i, /\babdow\b/i],
    fallbackPatterns: [/\bmike\s+abdow\b/i, /\bmichael\s+abdow\b/i],
  },
  {
    name: 'Joe DiBiase',
    titlePatterns: [/\bjoe\s+dibiase\b/i, /\bdibiase\b/i],
    fallbackPatterns: [/\bjoe\s+dibiase\b/i],
  },
  {
    name: 'Steve Zimmerman',
    titlePatterns: [/\bsteve\s+zimmerman\b/i, /\bzimmerman\b/i],
    fallbackPatterns: [/\bsteve\s+zimmerman\b/i],
  },
  {
    name: 'Victor Arduini',
    titlePatterns: [/\bvictor\s+arduini\b/i, /\barduini\b/i],
    fallbackPatterns: [/\bvictor\s+arduini\b/i],
  },
  {
    name: 'Kevin Moore',
    titlePatterns: [/\bkevin\s+moore\b/i],
    fallbackPatterns: [/\bkevin\s+moore\b/i],
  },
];

export const extractInterviewMembers = (title: string, excerpt = ''): string[] => {
  const fromTitle = BAND_MEMBER_PATTERNS.filter(({ titlePatterns }) => titlePatterns.some((rx) => rx.test(title))).map(
    ({ name }) => name
  );
  if (fromTitle.length > 0) return fromTitle;

  if (excerpt) {
    return BAND_MEMBER_PATTERNS.filter(({ fallbackPatterns }) => fallbackPatterns.some((rx) => rx.test(excerpt))).map(
      ({ name }) => name
    );
  }
  return [];
};

const getNormalizedInterview = async (entry: CollectionEntry<'interviews'>): Promise<Post> => {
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
    permalink: `interviews/${slug}`,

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

let _interviews: Array<Post>;

export const fetchInterviews = async (): Promise<Array<Post>> => {
  if (!_interviews) {
    const entries = await getCollection('interviews');
    const normalized = entries.map(async (entry) => await getNormalizedInterview(entry));
    _interviews = (await Promise.all(normalized))
      .sort((a, b) => b.publishDate.valueOf() - a.publishDate.valueOf())
      .filter((item) => !item.draft);
  }
  return _interviews;
};

export const getInterviewFilterData = async (): Promise<{
  years: InterviewFilterOption[];
  members: InterviewFilterOption[];
  items: InterviewIndexItem[];
}> => {
  const interviews = await fetchInterviews();
  const yearCounts = new Map<string, number>();
  const memberCounts = new Map<string, number>();

  let otherCount = 0;

  const items: InterviewIndexItem[] = interviews.map((interview) => {
    const year = String(interview.publishDate.getUTCFullYear());
    const matchedMembers = extractInterviewMembers(interview.title, interview.excerpt || '');
    const members = matchedMembers.length > 0 ? matchedMembers : ['Other'];

    yearCounts.set(year, (yearCounts.get(year) ?? 0) + 1);
    if (matchedMembers.length > 0) {
      for (const member of matchedMembers) {
        memberCounts.set(member, (memberCounts.get(member) ?? 0) + 1);
      }
    } else {
      otherCount += 1;
    }

    return {
      title: interview.title,
      excerpt: interview.excerpt || '',
      href: getPermalink(interview.permalink, 'post'),
      dateFormatted: getFormattedDate(interview.publishDate),
      dateIso: interview.publishDate.toISOString(),
      year,
      author: interview.author ? interview.author.replaceAll('-', ' ') : '',
      category: interview.category?.title || 'Interview',
      members,
    };
  });

  const years: InterviewFilterOption[] = Array.from(yearCounts.entries())
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([year, count]) => ({ value: year, label: `${year} (${count})`, count }));

  const members: InterviewFilterOption[] = Array.from(memberCounts.entries())
    .sort(([, a], [, b]) => b - a)
    .map(([name, count]) => ({ value: name, label: `${name} (${count})`, count }));

  if (otherCount > 0) {
    members.push({ value: 'Other', label: `Other (${otherCount})`, count: otherCount });
  }

  return { years, members, items };
};

export const getStaticPathsInterviewList = async ({ paginate }: { paginate: PaginateFunction }) => {
  return paginate(await fetchInterviews(), {
    pageSize: interviewsPerPage,
  });
};

export const getStaticPathsInterviewPost = async () => {
  return (await fetchInterviews()).map((interview) => ({
    params: {
      slug: interview.slug,
    },
    props: { interview },
  }));
};
