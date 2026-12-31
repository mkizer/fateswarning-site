import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob, file } from 'astro/loaders';

const metadataDefinition = () =>
  z
    .object({
      title: z.string().optional(),
      ignoreTitleTemplate: z.boolean().optional(),

      canonical: z.url().optional(),

      robots: z
        .object({
          index: z.boolean().optional(),
          follow: z.boolean().optional(),
        })
        .optional(),

      description: z.string().optional(),

      openGraph: z
        .object({
          url: z.string().optional(),
          siteName: z.string().optional(),
          images: z
            .array(
              z.object({
                url: z.string(),
                width: z.number().optional(),
                height: z.number().optional(),
              })
            )
            .optional(),
          locale: z.string().optional(),
          type: z.string().optional(),
        })
        .optional(),

      twitter: z
        .object({
          handle: z.string().optional(),
          site: z.string().optional(),
          cardType: z.string().optional(),
        })
        .optional(),
    })
    .optional();

const postSchema = z.object({
  publishDate: z.date().optional(),
  updateDate: z.date().optional(),
  draft: z.boolean().optional(),

  title: z.string(),
  excerpt: z.string().optional(),
  image: z.string().optional(),

  category: z.string().optional(),
  tags: z.array(z.string()).optional(),
  author: z.string().optional(),

  metadata: metadataDefinition(),
});

const postCollection = defineCollection({
  loader: glob({ pattern: ['*.md', '*.mdx'], base: 'src/data/post' }),
  schema: postSchema,
});

const interviewCollection = defineCollection({
  loader: glob({ pattern: ['*.md', '*.mdx'], base: 'src/data/interviews' }),
  schema: postSchema,
});

const reviewCollection = defineCollection({
  loader: glob({ pattern: ['*.md', '*.mdx'], base: 'src/data/reviews' }),
  schema: postSchema,
});

const tourUpcomingCollection = defineCollection({
  loader: file('src/data/tour/upcoming.json'),
  schema: z.object({
    id: z.string(),
    date: z.string(), // ISO YYYY-MM-DD
    city: z.string(),
    region: z.string().optional(),
    country: z.string(),
    venue: z.string(),
    tourOrFestival: z.string().optional(),
    ticketUrl: z.string().optional(),
    vipUrl: z.string().optional(),
    status: z.enum(['scheduled', 'sold-out', 'postponed', 'cancelled']).default('scheduled'),
    supportActs: z.array(z.string()).optional(),
    notes: z.string().optional(),
    isSample: z.boolean().optional(),
  }),
});

const tourHistoryCollection = defineCollection({
  loader: file('src/data/tour/history.json'),
  schema: z.object({
    id: z.string(),
    date: z.string(), // ISO YYYY-MM-DD (or YYYY-MM / YYYY for partial archival records)
    year: z.number().int(),
    era: z.string(),
    city: z.string(),
    region: z.string().optional(),
    country: z.string(),
    venue: z.string(),
    tourName: z.string().optional(),
    supportActs: z.array(z.string()).optional(),
    notes: z.string().optional(),
    isSample: z.boolean().optional(),
  }),
});

export const collections = {
  post: postCollection,
  interviews: interviewCollection,
  reviews: reviewCollection,
  tourUpcoming: tourUpcomingCollection,
  tourHistory: tourHistoryCollection,
};
