import type { PaginateFunction } from 'astro';
import { getCollection, render } from 'astro:content';
import type { CollectionEntry } from 'astro:content';
import type { Post } from '~/types';
import { cleanSlug } from './permalinks';

export const interviewsPerPage = 10;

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
